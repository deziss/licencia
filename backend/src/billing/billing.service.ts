import {
  Injectable, NotFoundException, BadRequestException, Logger,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { AuditAction, InvoiceStatus, SubscriptionStatus, PaymentStatus } from '@prisma/client';

const PAYMENT_RETRY_QUEUE = 'payment.retry';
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
    // Calculate base charge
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

    // Calculate usage overages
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
          description: `${feature.name} usage overage (${billableUnits} ${feature.unitLabel ?? 'units'})`,
          quantity: billableUnits,
          unitPrice: Number(item.priceComponent.unitPrice),
          amount: charge,
          featureKey,
          periodStart: sub.currentPeriodStart,
          periodEnd: sub.currentPeriodEnd,
        });
      }
    }

    const subtotal = baseAmount + usageTotal;
    const taxRate = sub.tenant.billingCountry === 'IN' ? 0.18 : 0;
    const taxAmount = subtotal * taxRate;
    const totalAmount = subtotal + taxAmount;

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

    // Advance subscription period
    const newPeriodStart = sub.currentPeriodEnd;
    const newPeriodEnd = this.computePeriodEnd(newPeriodStart, sub.plan.billingCycle);
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: {
        currentPeriodStart: newPeriodStart,
        currentPeriodEnd: newPeriodEnd,
        status: SubscriptionStatus.ACTIVE,
      },
    });

    // Trigger payment collection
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

  async findInvoices(tenantId: string, customerId?: string) {
    return this.prisma.invoice.findMany({
      where: { tenantId, ...(customerId ? { customerId } : {}) },
      include: { customer: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneInvoice(id: string, tenantId: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: { lineItems: { orderBy: { sortOrder: 'asc' } }, payments: true, customer: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }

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
  }

  async findPayments(tenantId: string) {
    return this.prisma.payment.findMany({
      where: { tenantId },
      include: { invoice: { select: { invoiceNumber: true } } },
      orderBy: { createdAt: 'desc' },
    });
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

  private async nextInvoiceNumber(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true },
    });
    const year = new Date().getFullYear();
    const count = await this.prisma.invoice.count({
      where: { tenantId, createdAt: { gte: new Date(`${year}-01-01`) } },
    });
    const slug = tenant?.slug ?? 'UNKNOWN';
    return `INV-${slug.toUpperCase()}-${year}-${String(count + 1).padStart(4, '0')}`;
  }

  private computePeriodEnd(start: Date, cycle: string): Date {
    const end = new Date(start);
    switch (cycle) {
      case 'MONTHLY': end.setMonth(end.getMonth() + 1); break;
      case 'QUARTERLY': end.setMonth(end.getMonth() + 3); break;
      case 'YEARLY': end.setFullYear(end.getFullYear() + 1); break;
      default: end.setMonth(end.getMonth() + 1);
    }
    return end;
  }
}
