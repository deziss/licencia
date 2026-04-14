import {
  Injectable, NotFoundException, BadRequestException, Logger, OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuditService } from '../common/services/audit.service';
import {
  AuditAction, SubscriptionStatus, PlanStatus, InvoiceStatus,
  PaymentGateway, PaymentStatus,
} from '@prisma/client';
import * as crypto from 'crypto';
import {
  UpdateProfileDto, UpgradePlanDto, CancelPlatformSubscriptionDto, SetPaymentMethodDto,
  UpdateDunningConfigDto,
} from './dto/account.dto';

const PLATFORM_TENANT_SLUG = 'licencia-platform';

@Injectable()
export class AccountService implements OnModuleInit {
  private readonly logger = new Logger(AccountService.name);
  private platformTenantId: string | null = null;

  constructor(
    private prisma: PrismaService,
    private subscriptions: SubscriptionsService,
    private audit: AuditService,
  ) {}

  async onModuleInit() {
    // Cache platform tenant id at startup for fast lookups on every request.
    try {
      const pt = await this.prisma.tenant.findUnique({
        where: { slug: PLATFORM_TENANT_SLUG },
        select: { id: true },
      });
      this.platformTenantId = pt?.id ?? null;
      if (!this.platformTenantId) {
        this.logger.warn('Platform tenant not seeded. /account endpoints will return fallbacks until `npm run db:seed` is run.');
      }
    } catch (err: any) {
      this.logger.error(`Failed to cache platform tenant id: ${err.message}`);
    }
  }

  private async getPlatformTenantId(): Promise<string> {
    if (this.platformTenantId) return this.platformTenantId;
    // Re-try lookup in case seed happened after boot
    const pt = await this.prisma.tenant.findUnique({
      where: { slug: PLATFORM_TENANT_SLUG },
      select: { id: true },
    });
    if (!pt) throw new NotFoundException('Platform tenant not configured');
    this.platformTenantId = pt.id;
    return pt.id;
  }

  // ── Profile ───────────────────────────────────────────────────────────────

  async getProfile(tenantId: string) {
    const t = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true, name: true, slug: true, status: true, logoUrl: true,
        billingEmail: true, billingAddress: true, billingCity: true,
        billingState: true, billingPostcode: true, billingCountry: true, taxId: true,
        createdAt: true, updatedAt: true,
      },
    });
    if (!t) throw new NotFoundException('Tenant not found');
    return t;
  }

  async updateProfile(tenantId: string, dto: UpdateProfileDto, userId: string) {
    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: dto,
      select: {
        id: true, name: true, slug: true, status: true, logoUrl: true,
        billingEmail: true, billingAddress: true, billingCity: true,
        billingState: true, billingPostcode: true, billingCountry: true, taxId: true,
        createdAt: true, updatedAt: true,
      },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.UPDATE,
      resource: 'tenant_profile',
      resourceId: tenantId,
      metadata: { fields: Object.keys(dto) },
    });

    return updated;
  }

  // ── Billing ──────────────────────────────────────────────────────────────

  async getBilling(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        platformSubscriptionId: true,
        paymentMethodBrand: true,
        paymentMethodLast4: true,
      },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const paymentMethod = tenant.paymentMethodBrand && tenant.paymentMethodLast4
      ? { brand: tenant.paymentMethodBrand, last4: tenant.paymentMethodLast4 }
      : null;

    if (!tenant.platformSubscriptionId) {
      return { subscription: null, plan: null, upcomingInvoice: null, paymentMethod };
    }

    const sub = await this.prisma.subscription.findUnique({
      where: { id: tenant.platformSubscriptionId },
      include: {
        plan: {
          include: {
            entitlements: { include: { feature: true } },
            priceComponents: true,
          },
        },
      },
    });

    if (!sub) return { subscription: null, plan: null, upcomingInvoice: null, paymentMethod };

    const upcomingInvoice = sub.status === SubscriptionStatus.CANCELED
      ? null
      : {
          amount: Number(sub.plan.basePrice),
          dueDate: sub.currentPeriodEnd.toISOString(),
        };

    return { subscription: sub, plan: sub.plan, upcomingInvoice, paymentMethod };
  }

  async listPlans() {
    const platformTenantId = await this.getPlatformTenantId();
    return this.prisma.plan.findMany({
      where: { tenantId: platformTenantId, status: PlanStatus.ACTIVE, isPublic: true },
      include: {
        entitlements: { include: { feature: true } },
        priceComponents: true,
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async upgrade(tenantId: string, dto: UpgradePlanDto, userId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        platformSubscriptionId: true,
        paymentMethodLast4: true,
        paymentMethodBrand: true,
      },
    });
    if (!tenant?.platformSubscriptionId) {
      throw new BadRequestException('No active platform subscription — contact support');
    }
    if (!tenant.paymentMethodLast4) {
      throw new BadRequestException('Add a payment method before changing plans');
    }

    const platformTenantId = await this.getPlatformTenantId();

    // Read sub + new plan BEFORE swap so we can compute proration accurately.
    const subBefore = await this.prisma.subscription.findUnique({
      where: { id: tenant.platformSubscriptionId },
      include: { plan: true },
    });
    if (!subBefore) throw new NotFoundException('Subscription not found');

    const newPlan = await this.prisma.plan.findFirst({
      where: { id: dto.planId, tenantId: platformTenantId, status: PlanStatus.ACTIVE },
    });
    if (!newPlan) throw new NotFoundException('Plan not found');

    // Swap plan via existing service (handles SubscriptionItem rebuild + audit).
    await this.subscriptions.changePlan(
      tenant.platformSubscriptionId,
      { newPlanId: dto.planId },
      platformTenantId,
      userId,
    );

    // Compute prorated charge for the remainder of the current period.
    const now = new Date();
    const periodMs = subBefore.currentPeriodEnd.getTime() - subBefore.currentPeriodStart.getTime();
    const remainingMs = Math.max(subBefore.currentPeriodEnd.getTime() - now.getTime(), 0);
    const remainingFraction = periodMs > 0 ? remainingMs / periodMs : 0;
    const oldPrice = Number(subBefore.plan.basePrice);
    const newPrice = Number(newPlan.basePrice);
    // Charge the *delta* on the remaining days. Negative deltas = downgrade
    // → no immediate invoice (credit logic out of scope for this PR).
    const proratedAmount = Math.max((newPrice - oldPrice) * remainingFraction, 0);

    if (proratedAmount <= 0) {
      // Nothing to charge — return without invoice.
      return { invoice: null, prorationAmount: proratedAmount };
    }

    // Resolve the platform-tenant Customer record for THIS tenant.
    const customer = await this.prisma.customer.findFirst({
      where: { tenantId: platformTenantId, externalId: tenantId },
      select: { id: true },
    });
    if (!customer) {
      throw new BadRequestException('Platform customer record missing — contact support');
    }

    const dueDate = new Date(now);
    dueDate.setDate(dueDate.getDate() + 7);

    const invoice = await this.prisma.invoice.create({
      data: {
        invoiceNumber: this.generateInvoiceNumber(),
        tenantId: platformTenantId,
        customerId: customer.id,
        subscriptionId: subBefore.id,
        status: InvoiceStatus.OPEN,
        currency: newPlan.currency || 'USD',
        subtotal: proratedAmount,
        totalAmount: proratedAmount,
        amountDue: proratedAmount,
        amountPaid: 0,
        billingPeriodStart: subBefore.currentPeriodStart,
        billingPeriodEnd: subBefore.currentPeriodEnd,
        dueDate,
        lineItems: {
          create: [{
            description: `${newPlan.name} plan — prorated for remainder of current period`,
            quantity: 1,
            unitPrice: proratedAmount,
            amount: proratedAmount,
            periodStart: now,
            periodEnd: subBefore.currentPeriodEnd,
            proration: true,
            sortOrder: 1,
          }],
        },
      },
      include: { lineItems: true },
    });

    return {
      invoice: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amountDue: Number(invoice.amountDue),
        totalAmount: Number(invoice.totalAmount),
      },
      prorationAmount: proratedAmount,
    };
  }

  async payInvoice(tenantId: string, invoiceId: string, userId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { paymentMethodLast4: true, paymentMethodBrand: true },
    });
    if (!tenant?.paymentMethodLast4) {
      throw new BadRequestException('No payment method on file');
    }

    const platformTenantId = await this.getPlatformTenantId();

    const invoice = await this.prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: platformTenantId,
        customer: { externalId: tenantId },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Invoice is already paid');
    }
    if (invoice.status !== InvoiceStatus.OPEN) {
      throw new BadRequestException(`Invoice cannot be paid (status: ${invoice.status})`);
    }

    const now = new Date();
    const amount = Number(invoice.amountDue);

    // Stub gateway: create a SUCCEEDED Payment row + mark Invoice PAID.
    // In production, this would call Stripe/Razorpay and only persist on confirmation.
    const [payment, updated] = await this.prisma.$transaction([
      this.prisma.payment.create({
        data: {
          tenantId: platformTenantId,
          invoiceId: invoice.id,
          gateway: PaymentGateway.MANUAL,
          status: PaymentStatus.SUCCEEDED,
          amount,
          currency: invoice.currency,
          paidAt: now,
          attemptCount: 1,
          lastAttemptAt: now,
          metadata: {
            stub: true,
            paymentMethodBrand: tenant.paymentMethodBrand,
            paymentMethodLast4: tenant.paymentMethodLast4,
          },
        },
      }),
      this.prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          status: InvoiceStatus.PAID,
          amountPaid: invoice.totalAmount,
          amountDue: 0,
          paidAt: now,
        },
        include: {
          lineItems: { orderBy: { sortOrder: 'asc' } },
          payments: { orderBy: { createdAt: 'desc' } },
        },
      }),
    ]);

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.PAYMENT_ATTEMPT,
      resource: 'invoice',
      resourceId: invoice.id,
      metadata: { paymentId: payment.id, amount, status: 'SUCCEEDED', gateway: 'MANUAL' },
    });

    return updated;
  }

  private generateInvoiceNumber(): string {
    const now = new Date();
    const yyyymm = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const rand = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
    return `INV-${yyyymm}-${rand}`;
  }

  async cancel(tenantId: string, dto: CancelPlatformSubscriptionDto, userId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { platformSubscriptionId: true },
    });
    if (!tenant?.platformSubscriptionId) {
      throw new BadRequestException('No active platform subscription');
    }
    const platformTenantId = await this.getPlatformTenantId();

    // Use non-immediate cancel — keeps access until period end.
    await this.subscriptions.cancel(
      tenant.platformSubscriptionId,
      { immediate: false, reason: dto.reason },
      platformTenantId,
      userId,
    );

    return { message: 'Subscription will be canceled at period end' };
  }

  async resumeCanceled(tenantId: string, userId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { platformSubscriptionId: true },
    });
    if (!tenant?.platformSubscriptionId) {
      throw new BadRequestException('No platform subscription');
    }

    const sub = await this.prisma.subscription.findUnique({
      where: { id: tenant.platformSubscriptionId },
    });
    if (!sub) throw new NotFoundException('Subscription not found');
    if (!sub.cancelAtPeriodEnd) {
      throw new BadRequestException('Subscription is not scheduled for cancellation');
    }

    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { cancelAtPeriodEnd: false, cancelReason: null },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      resource: 'subscription',
      resourceId: sub.id,
      metadata: { event: 'resumed_from_cancel' },
    });

    return { message: 'Subscription resumed' };
  }

  async listInvoices(tenantId: string, page = 1, limit = 20) {
    const platformTenantId = await this.getPlatformTenantId();
    const take = Math.min(Math.max(limit, 1), 100);
    const skip = (Math.max(page, 1) - 1) * take;

    const where = {
      tenantId: platformTenantId,
      customer: { externalId: tenantId },
    };

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { data, total, page, limit: take, hasMore: skip + take < total };
  }

  async getInvoice(tenantId: string, invoiceId: string) {
    const platformTenantId = await this.getPlatformTenantId();
    const invoice = await this.prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: platformTenantId,
        customer: { externalId: tenantId },
      },
      include: {
        lineItems: { orderBy: { sortOrder: 'asc' } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

  // ── Payment method ──────────────────────────────────────────────────────

  async setPaymentMethod(tenantId: string, dto: SetPaymentMethodDto, userId: string) {
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        paymentMethodBrand: dto.brand,
        paymentMethodLast4: dto.last4,
        paymentMethodToken: dto.token,
      },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.UPDATE,
      resource: 'payment_method',
      resourceId: tenantId,
      metadata: { brand: dto.brand, last4: dto.last4 },
    });

    return { brand: dto.brand, last4: dto.last4 };
  }

  async removePaymentMethod(tenantId: string, userId: string) {
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        paymentMethodBrand: null,
        paymentMethodLast4: null,
        paymentMethodToken: null,
      },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.DELETE,
      resource: 'payment_method',
      resourceId: tenantId,
    });

    return { message: 'Payment method removed' };
  }

  // ── Dunning Config ────────────────────────────────────────────────────────

  async getDunningConfig(tenantId: string) {
    const t = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { dunningWarningDays: true, dunningFinalDays: true, dunningCancelDays: true },
    });
    if (!t) throw new NotFoundException('Tenant not found');
    return {
      dunningWarningDays: t.dunningWarningDays ?? 1,
      dunningFinalDays:   t.dunningFinalDays   ?? 3,
      dunningCancelDays:  t.dunningCancelDays  ?? 7,
    };
  }

  async updateDunningConfig(tenantId: string, dto: UpdateDunningConfigDto) {
    const updated = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        ...(dto.warningDays !== undefined ? { dunningWarningDays: dto.warningDays } : {}),
        ...(dto.finalDays   !== undefined ? { dunningFinalDays:   dto.finalDays   } : {}),
        ...(dto.cancelDays  !== undefined ? { dunningCancelDays:  dto.cancelDays  } : {}),
      },
      select: { dunningWarningDays: true, dunningFinalDays: true, dunningCancelDays: true },
    });
    return {
      dunningWarningDays: updated.dunningWarningDays ?? 1,
      dunningFinalDays:   updated.dunningFinalDays   ?? 3,
      dunningCancelDays:  updated.dunningCancelDays  ?? 7,
    };
  }
}
