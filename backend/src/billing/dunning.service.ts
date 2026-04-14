import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { SubscriptionStatus, AuditAction, LicenseKeyStatus, WebhookEventType } from '@prisma/client';

@Injectable()
export class DunningService {
  private readonly logger = new Logger(DunningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly webhooks: WebhooksService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async processDunning() {
    this.logger.log('Starting daily Dunning processing...');
    const now = new Date();

    const pastDueSubs = await this.prisma.subscription.findMany({
      where: {
        status: SubscriptionStatus.PAST_DUE,
        pastDueAt: { not: null },
      },
      include: { customer: true, tenant: true },
    });

    for (const sub of pastDueSubs) {
      if (!sub.pastDueAt) continue;

      const daysPastDue = Math.floor((now.getTime() - sub.pastDueAt.getTime()) / 86400000);

      try {
        const warningDay = sub.tenant.dunningWarningDays ?? 1;
        const finalDay   = sub.tenant.dunningFinalDays   ?? 3;
        const cancelDay  = sub.tenant.dunningCancelDays  ?? 7;

        if (daysPastDue === warningDay && sub.dunningAttemptCount === 0) {
          await this.processDunningAttempt(sub, 1, `T+${warningDay} Warning Sent`);
        } else if (daysPastDue === finalDay && sub.dunningAttemptCount === 1) {
          await this.processDunningAttempt(sub, 2, `T+${finalDay} Final Warning Sent`);
        } else if (daysPastDue >= cancelDay && sub.dunningAttemptCount >= 2) {
          await this.cancelSubscriptionAndRevokeLicenses(sub.id, sub.tenantId);
        }
      } catch (err) {
        this.logger.error(`Failed to process dunning for sub ${sub.id}: ${err.message}`);
      }
    }
  }

  private async processDunningAttempt(sub: any, nextAttemptCount: number, actionLog: string) {
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { dunningAttemptCount: nextAttemptCount },
    });

    // Fire webhook to tenant so they can email customer, etc.
    await this.webhooks.fire(WebhookEventType.PAYMENT_FAILED, {
      subscriptionId: sub.id,
      customerId: sub.customerId,
      daysPastDue: nextAttemptCount === 1 ? 1 : 3,
      message: actionLog,
    }, sub.tenantId);

    await this.audit.log({
      tenantId: sub.tenantId,
      action: AuditAction.UPDATE,
      resource: 'subscription',
      resourceId: sub.id,
      metadata: { event: 'dunning_escalation', attempt: nextAttemptCount, detail: actionLog },
    });
  }

  private async cancelSubscriptionAndRevokeLicenses(subscriptionId: string, tenantId: string) {
    await this.prisma.$transaction([
      this.prisma.subscription.update({
        where: { id: subscriptionId },
        data: { status: SubscriptionStatus.CANCELED, canceledAt: new Date(), cancelReason: 'DUNNING_EXPIRED' },
      }),
      this.prisma.licenseKey.updateMany({
        where: { subscriptionId },
        data: { status: LicenseKeyStatus.REVOKED, revokedAt: new Date(), revokeReason: 'DUNNING_EXPIRED' },
      }),
    ]);

    await this.webhooks.fire(WebhookEventType.SUBSCRIPTION_CANCELED, {
      subscriptionId,
      reason: 'DUNNING_EXPIRED',
    }, tenantId);

    await this.audit.log({
      tenantId: tenantId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      resource: 'subscription',
      resourceId: subscriptionId,
      metadata: { event: 'dunning_canceled' },
    });
    
    this.logger.log(`Subscription ${subscriptionId} canceled and licenses revoked due to dunning exhaustion.`);
  }
}
