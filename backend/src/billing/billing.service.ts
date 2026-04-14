import {
  Injectable, NotFoundException, BadRequestException, Logger,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { RabbitMqService } from '../queue/rabbitmq.service';
import {
  AuditAction, InvoiceStatus, SubscriptionStatus,
  PaymentStatus, PaymentGateway,
} from '@prisma/client';
import type { RecordPaymentDto } from './dto/billing.dto';

const PAYMENT_RETRY_QUEUE   = 'payment.retry';
const PAYMENT_COLLECT_QUEUE = 'payment.collect';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private rabbitmq: RabbitMqService,
  ) {}

  // ── Invoice Generation Cron ───────────────────────────────────────────────

  @Cron('0 0 * * * *') // every hour
  async generateDueInvoices() {
    const now = new Date();
    const subs = await this.prisma.subscription.findMany({
      where: {
        currentPeriodEnd: { lte: now },
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE] },
        cancelAtPeriodEnd: false,
      },
      include: {
        plan: { include: { priceComponents: true } },
        items: { include: { priceComponent: true } },
        tenant: true,
      },
    });

    for (const sub of subs) {
      try {
        await this.generateInvoiceForSubscription(sub);
      } catch (err) {
        this.logger.error(`Invoice generation failed for sub ${sub.id}: ${err.message}`);
      }
    }
  }

  private async generateInvoiceForSubscription(sub: any) {
    const baseComponent = sub.items.find((i) => i.priceComponent.priceModel === 'FLAT');
    const baseAmount = baseComponent
      ? Number(sub.plan.basePrice) * sub.quantity
      : Number(sub.plan.basePrice);

    const lineItems: any[] = [
      {
        description: `${sub.plan.name} - ${sub.plan.billingCycle}`,
        quantity: sub.quantity,
        unitPrice: Number(sub.plan.basePrice),
        amount: baseAmount,
        periodStart: sub.currentPeriodStart,
        periodEnd: sub.currentPeriodEnd,
      },
    ];

    let usageTotal = 0;
    for (const item of sub.items) {
      if (item.priceComponent.priceModel === 'FLAT') continue;
      const featureKey = item.priceComponent.featureKey;
      if (!featureKey) continue;

      const feature = await this.prisma.feature.findFirst({
        where: { key: featureKey, product: { tenantId: sub.tenantId } },
      });
      if (!feature) continue;

      const aggregate = await this.prisma.usageAggregate.findFirst({
        where: {
          tenantId: sub.tenantId,
          customerId: sub.customerId,
          featureId: feature.id,
          periodStart: { gte: sub.currentPeriodStart },
          periodEnd: { lte: sub.currentPeriodEnd },
        },
      });
      if (!aggregate) continue;

      const entitlement = await this.prisma.planEntitlement.findUnique({
        where: { planId_featureId: { planId: sub.planId, featureId: feature.id } },
      });
      const freeUnits = entitlement?.meteredFree ?? 0;
      const billableUnits = Math.max(0, Number(aggregate.totalQuantity) - freeUnits);

      if (billableUnits > 0) {
        const charge = billableUnits * Number(item.priceComponent.unitPrice);
        usageTotal += charge;
        lineItems.push({
          description: `${feature.name} usage overage (${billableUnits} ${(feature as any).unitLabel ?? 'units'})`,
          quantity: billableUnits,
          unitPrice: Number(item.priceComponent.unitPrice),
          amount: charge,
          featureKey,
          periodStart: sub.currentPeriodStart,
          periodEnd: sub.currentPeriodEnd,
        });
      }
    }

    const subtotal     = baseAmount + usageTotal;
    const taxRate      = sub.tenant.billingCountry === 'IN' ? 0.18 : 0;
    const taxAmount    = subtotal * taxRate;
    const totalAmount  = subtotal + taxAmount;

    const invoiceNumber = await this.nextInvoiceNumber(sub.tenantId);

    const invoice = await this.prisma.invoice.create({
      data: {
        invoiceNumber,
        tenantId: sub.tenantId,
        customerId: sub.customerId,
        subscriptionId: sub.id,
        status: InvoiceStatus.OPEN,
        currency: sub.plan.currency,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        amountDue: totalAmount,
        billingPeriodStart: sub.currentPeriodStart,
        billingPeriodEnd: sub.currentPeriodEnd,
        dueDate: new Date(Date.now() + 7 * 86400000),
        lineItems: { create: lineItems.map((li, i) => ({ ...li, sortOrder: i })) },
      },
    });

    const newPeriodStart = sub.currentPeriodEnd;
    const newPeriodEnd   = this.computePeriodEnd(newPeriodStart, sub.plan.billingCycle);
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        currentPeriodStart: newPeriodStart,
        currentPeriodEnd:   newPeriodEnd,
        status: SubscriptionStatus.ACTIVE,
      },
    });

    await this.rabbitmq.publish(PAYMENT_COLLECT_QUEUE, {
      pattern: 'payment.collect',
      data: { invoiceId: invoice.id, tenantId: sub.tenantId },
    });

    await this.audit.log({
      tenantId: sub.tenantId,
      action: AuditAction.CREATE,
      resource: 'invoice',
      resourceId: invoice.id,
      metadata: { subscriptionId: sub.id, totalAmount },
    });

    return invoice;
  }

  async generateProrationInvoice(tenantId: string, customerId: string, subscriptionId: string, amount: number, description: string) {
    if (amount <= 0) return null;

    const invoiceNumber = await this.nextInvoiceNumber(tenantId);
    
    // Default config values
    const taxRate = 0; // Or fetch from tenant
    const taxAmount = amount * taxRate;
    const totalAmount = amount + taxAmount;

    const invoice = await this.prisma.invoice.create({
      data: {
        invoiceNumber,
        tenantId,
        customerId,
        subscriptionId,
        status: InvoiceStatus.OPEN,
        currency: 'USD', // Should be fetched from plan
        subtotal: amount,
        taxRate,
        taxAmount,
        totalAmount,
        amountDue: totalAmount,
        dueDate: new Date(Date.now() + 7 * 86400000), // Due in 7 days
        lineItems: {
          create: [{
            description,
            quantity: 1,
            unitPrice: amount,
            amount,
            sortOrder: 0
          }]
        }
      }
    });

    await this.rabbitmq.publish(PAYMENT_COLLECT_QUEUE, {
      pattern: 'payment.collect',
      data: { invoiceId: invoice.id, tenantId },
    });

    return invoice;
  }

  // ── Query Methods ─────────────────────────────────────────────────────────

  async findInvoices(tenantId: string, customerId?: string, status?: string) {
    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        ...(customerId ? { customerId } : {}),
        ...(status ? { status: status as InvoiceStatus } : {}),
      },
      include: { customer: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return invoices.map(this.mapInvoice);
  }

  async findOneInvoice(id: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: {
        lineItems: { orderBy: { sortOrder: 'asc' } },
        payments: { orderBy: { createdAt: 'desc' } },
        customer: true,
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return this.mapInvoice(invoice);
  }

  // ── Finalize ──────────────────────────────────────────────────────────────

  async finalizeInvoice(id: string, tenantId: string, userId: string) {
    const invoice = await this.prisma.invoice.findFirst({ where: { id, tenantId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status !== InvoiceStatus.DRAFT) {
      throw new BadRequestException('Only DRAFT invoices can be finalized');
    }

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: {
        status: InvoiceStatus.OPEN,
        dueDate: invoice.dueDate ?? new Date(Date.now() + 7 * 86400000),
      },
      include: {
        lineItems: { orderBy: { sortOrder: 'asc' } },
        payments: true,
        customer: true,
      },
    });

    await this.audit.log({
      tenantId, userId,
      action: AuditAction.UPDATE,
      resource: 'invoice',
      resourceId: id,
      metadata: { event: 'finalized' },
    });

    return this.mapInvoice(updated);
  }

  // ── Record Manual Payment ─────────────────────────────────────────────────

  async recordPayment(id: string, tenantId: string, dto: RecordPaymentDto, userId: string) {
    const invoice = await this.prisma.invoice.findFirst({ where: { id, tenantId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status !== InvoiceStatus.OPEN) {
      throw new BadRequestException('Can only record payments for OPEN invoices');
    }

    const payment = await this.prisma.payment.create({
      data: {
        tenantId,
        invoiceId: id,
        gateway: PaymentGateway.MANUAL,
        status: PaymentStatus.SUCCEEDED,
        amount: dto.amount,
        currency: invoice.currency,
        paidAt: new Date(),
        metadata: {
          ...(dto.notes     ? { notes: dto.notes }         : {}),
          ...(dto.reference ? { reference: dto.reference } : {}),
        },
      },
    });

    const newAmountPaid = Number(invoice.amountPaid ?? 0) + dto.amount;
    const newAmountDue  = Math.max(0, Number(invoice.amountDue) - dto.amount);
    const fullyPaid     = newAmountDue <= 0;

    await this.prisma.invoice.update({
      where: { id },
      data: {
        amountPaid: newAmountPaid,
        amountDue:  newAmountDue,
        status:     fullyPaid ? InvoiceStatus.PAID : InvoiceStatus.OPEN,
        paidAt:     fullyPaid ? new Date() : undefined,
      },
    });

    await this.audit.log({
      tenantId, userId,
      action: AuditAction.PAYMENT_ATTEMPT,
      resource: 'payment',
      resourceId: payment.id,
      metadata: { invoiceId: id, amount: dto.amount, gateway: 'MANUAL' },
    });

    return payment;
  }

  // ── Void ──────────────────────────────────────────────────────────────────

  async voidInvoice(id: string, tenantId: string, userId: string) {
    const invoice = await this.prisma.invoice.findFirst({ where: { id, tenantId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Cannot void a paid invoice');
    }

    await this.prisma.invoice.update({
      where: { id },
      data: { status: InvoiceStatus.VOID, voidedAt: new Date() },
    });

    await this.audit.log({
      tenantId, userId,
      action: AuditAction.UPDATE,
      resource: 'invoice',
      resourceId: id,
      metadata: { event: 'voided' },
    });
  }

  async findPayments(tenantId: string) {
    return this.prisma.payment.findMany({
      where: { tenantId },
      include: { invoice: { select: { invoiceNumber: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Analytics ─────────────────────────────────────────────────────────────

  async getAnalytics(tenantId: string) {
    const now        = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [activeSubs, thisMonthRev, totalRev, openAgg, overdueAgg] = await Promise.all([
      this.prisma.subscription.findMany({
        where: { tenantId, status: SubscriptionStatus.ACTIVE },
        include: { plan: { select: { basePrice: true, billingCycle: true } } },
      }),
      this.prisma.invoice.aggregate({
        where: { tenantId, status: InvoiceStatus.PAID, paidAt: { gte: monthStart } },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { tenantId, status: InvoiceStatus.PAID },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { tenantId, status: InvoiceStatus.OPEN },
        _count: { _all: true },
        _sum: { amountDue: true },
      }),
      this.prisma.invoice.aggregate({
        where: { tenantId, status: InvoiceStatus.OPEN, dueDate: { lt: now } },
        _count: { _all: true },
        _sum: { amountDue: true },
      }),
    ]);

    // MRR: normalise all active subscriptions to monthly
    let mrr = 0;
    for (const sub of activeSubs) {
      const base = Number(sub.plan.basePrice) * (sub as any).quantity;
      switch (sub.plan.billingCycle) {
        case 'MONTHLY':   mrr += base;        break;
        case 'QUARTERLY': mrr += base / 3;    break;
        case 'YEARLY':    mrr += base / 12;   break;
        default:          mrr += base;
      }
    }

    // Revenue by last 6 months (run sequentially to avoid query explosion)
    const revenueByMonth: { month: string; amount: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end   = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const res   = await this.prisma.invoice.aggregate({
        where: { tenantId, status: InvoiceStatus.PAID, paidAt: { gte: start, lt: end } },
        _sum: { totalAmount: true },
      });
      revenueByMonth.push({
        month:  start.toLocaleString('en-US', { month: 'short', year: 'numeric' }),
        amount: Number(res._sum.totalAmount ?? 0),
      });
    }

    return {
      mrr:                    Math.round(mrr),
      arr:                    Math.round(mrr * 12),
      thisMonthRevenue:       Number(thisMonthRev._sum.totalAmount ?? 0),
      totalRevenue:           Number(totalRev._sum.totalAmount ?? 0),
      openInvoicesCount:      openAgg._count._all,
      openInvoicesTotal:      Number(openAgg._sum.amountDue ?? 0),
      overdueInvoicesCount:   overdueAgg._count._all,
      overdueInvoicesTotal:   Number(overdueAgg._sum.amountDue ?? 0),
      activeSubscriptions:    activeSubs.length,
      revenueByMonth,
    };
  }

  // ── Payment Retry Cron ────────────────────────────────────────────────────

  @Cron('0 */10 * * * *') // every 10 minutes
  async retryFailedPayments() {
    const now = new Date();
    const payments = await this.prisma.payment.findMany({
      where: {
        status: PaymentStatus.FAILED,
        nextRetryAt: { lte: now },
        attemptCount: { lt: 5 },
      },
      take: 50,
    });

    for (const payment of payments) {
      await this.rabbitmq.publish(PAYMENT_RETRY_QUEUE, {
        pattern: 'payment.retry',
        data: { paymentId: payment.id },
      });
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private mapInvoice(invoice: any) {
    return {
      ...invoice,
      // Aliases for frontend compatibility
      tax:   invoice.taxAmount,
      total: invoice.totalAmount,
    };
  }

  private async nextInvoiceNumber(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    });
    const year  = new Date().getFullYear();
    const count = await this.prisma.invoice.count({
      where: { tenantId, createdAt: { gte: new Date(`${year}-01-01`) } },
    });
    const slug = tenant?.slug ?? 'UNKNOWN';
    return `INV-${slug.toUpperCase()}-${year}-${String(count + 1).padStart(4, '0')}`;
  }

  private computePeriodEnd(start: Date, cycle: string): Date {
    const end = new Date(start);
    switch (cycle) {
      case 'MONTHLY':   end.setMonth(end.getMonth() + 1);           break;
      case 'QUARTERLY': end.setMonth(end.getMonth() + 3);           break;
      case 'YEARLY':    end.setFullYear(end.getFullYear() + 1);     break;
      default:          end.setMonth(end.getMonth() + 1);
    }
    return end;
  }
}
