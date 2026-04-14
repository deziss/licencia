import {
  Injectable, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { BillingService } from '../billing/billing.service';
import { AuditAction, SubscriptionStatus } from '@prisma/client';
import {
  CreateSubscriptionDto, ChangePlanDto, CancelSubscriptionDto,
} from './dto/subscription.dto';

@Injectable()
export class SubscriptionsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private billing: BillingService,
  ) {}

  async create(dto: CreateSubscriptionDto, tenantId: string, userId: string) {
    const plan = await this.prisma.plan.findFirst({
      where: { id: dto.planId, tenantId },
      include: { priceComponents: true },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    const customer = await this.prisma.customer.findFirst({
      where: { id: dto.customerId, tenantId },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const now = new Date();
    const trialEnd = plan.trialDays > 0
      ? new Date(now.getTime() + plan.trialDays * 86400000)
      : null;
    const periodEnd = this.computePeriodEnd(now, plan.billingCycle);

    const subscription = await this.prisma.subscription.create({
      data: {
        tenantId,
        customerId: dto.customerId,
        planId: dto.planId,
        status: trialEnd ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        trialEnd,
        quantity: dto.quantity ?? 1,
        metadata: dto.metadata,
        items: {
          create: plan.priceComponents.map((pc) => ({
            priceComponentId: pc.id,
            quantity: dto.quantity ?? 1,
          })),
        },
      },
      include: { plan: true, items: true },
    });

    await this.audit.log({
      userId,
      tenantId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      resource: 'subscription',
      resourceId: subscription.id,
      metadata: { event: 'created', planId: dto.planId },
    });

    return subscription;
  }

  async findAll(tenantId: string, customerId?: string) {
    return this.prisma.subscription.findMany({
      where: { tenantId, ...(customerId ? { customerId } : {}) },
      include: { plan: { select: { id: true, name: true, billingCycle: true } }, customer: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { id, tenantId },
      include: {
        plan: { include: { entitlements: { include: { feature: true } }, priceComponents: true } },
        customer: true,
        items: { include: { priceComponent: true } },
      },
    });
    if (!sub) throw new NotFoundException('Subscription not found');
    return sub;
  }

  async changePlan(id: string, dto: ChangePlanDto, tenantId: string, userId: string) {
    const sub = await this.findOne(id, tenantId);
    if (sub.status === SubscriptionStatus.CANCELED) {
      throw new BadRequestException('Cannot change plan of a canceled subscription');
    }

    const newPlan = await this.prisma.plan.findFirst({
      where: { id: dto.newPlanId, tenantId, status: 'ACTIVE' },
      include: { priceComponents: true },
    });
    if (!newPlan) throw new NotFoundException('New plan not found or not active');

    // Calculate proration credit
    const now = new Date();
    const totalDays = Math.ceil(
      (sub.currentPeriodEnd.getTime() - sub.currentPeriodStart.getTime()) / 86400000,
    );
    const remainingDays = Math.ceil(
      (sub.currentPeriodEnd.getTime() - now.getTime()) / 86400000,
    );

    const oldPlanRecord = await this.prisma.plan.findUnique({ where: { id: sub.planId } });
    const prorationAmount =
      (Number(newPlan.basePrice) - Number(oldPlanRecord?.basePrice ?? 0)) *
      (remainingDays / totalDays);

    // Update subscription and rebuild items
    await this.prisma.subscriptionItem.deleteMany({ where: { subscriptionId: id } });
    await this.prisma.subscription.update({
      where: { id },
      data: {
        planId: dto.newPlanId,
        updatedAt: now,
        items: {
          create: newPlan.priceComponents.map((pc) => ({
            priceComponentId: pc.id,
            quantity: sub.quantity,
          })),
        },
      },
    });

    let extensionDays = 0;

    if (prorationAmount > 0 && sub.customerId) {
      await this.billing.generateProrationInvoice(
        tenantId,
        sub.customerId,
        id,
        prorationAmount,
        `Proration charge for upgrade to ${newPlan.name}`,
      );
    } else if (prorationAmount < 0) {
      // Downgrade: extend billing cycle by the equivalent credit value
      const creditAmount = Math.abs(prorationAmount);
      const newDailyRate = totalDays > 0 ? Number(newPlan.basePrice) / totalDays : 0;
      extensionDays = newDailyRate > 0 ? Math.floor(creditAmount / newDailyRate) : 0;
      if (extensionDays > 0) {
        const extended = new Date(sub.currentPeriodEnd);
        extended.setDate(extended.getDate() + extensionDays);
        await this.prisma.subscription.update({
          where: { id },
          data: { currentPeriodEnd: extended },
        });
      }
    }

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      resource: 'subscription',
      resourceId: id,
      metadata: { event: 'plan_changed', oldPlanId: sub.planId, newPlanId: dto.newPlanId, prorationAmount },
    });

    return { message: 'Plan changed', prorationAmount, extensionDays };
  }

  async cancel(id: string, dto: CancelSubscriptionDto, tenantId: string, userId: string) {
    const sub = await this.findOne(id, tenantId);
    if (sub.status === SubscriptionStatus.CANCELED) {
      throw new BadRequestException('Subscription already canceled');
    }

    await this.prisma.subscription.update({
      where: { id },
      data: dto.immediate
        ? { status: SubscriptionStatus.CANCELED, canceledAt: new Date(), cancelReason: dto.reason }
        : { cancelAtPeriodEnd: true, cancelReason: dto.reason },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      resource: 'subscription',
      resourceId: id,
      metadata: { event: 'canceled', immediate: dto.immediate },
    });
  }

  async pause(id: string, tenantId: string, userId: string) {
    await this.assertSub(id, tenantId);
    await this.prisma.subscription.update({
      where: { id },
      data: { status: SubscriptionStatus.PAUSED },
    });
  }

  async resume(id: string, tenantId: string, userId: string) {
    await this.assertSub(id, tenantId);
    await this.prisma.subscription.update({
      where: { id },
      data: { status: SubscriptionStatus.ACTIVE },
    });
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

  private async assertSub(id: string, tenantId: string) {
    const sub = await this.prisma.subscription.findFirst({ where: { id, tenantId } });
    if (!sub) throw new NotFoundException('Subscription not found');
    return sub;
  }
}
