import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { LicensesService } from '../licenses/licenses.service';
import { ChangePlanDto } from '../subscriptions/dto/subscription.dto';

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionsModule: SubscriptionsService,
    private readonly licensesModule: LicensesService,
  ) {}

  async getLicenses(customerId: string, tenantId: string) {
    return this.licensesModule.findAll(tenantId, customerId);
  }

  async getSubscriptions(customerId: string, tenantId: string) {
    return this.subscriptionsModule.findAll(tenantId, customerId);
  }

  async upgradeSubscription(
    subscriptionId: string,
    customerId: string,
    tenantId: string,
    dto: ChangePlanDto,
  ) {
    // Ensure subscription belongs to customer
    const sub = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, customerId, tenantId },
    });
    if (!sub) {
      throw new NotFoundException('Subscription not found');
    }

    return this.subscriptionsModule.changePlan(
      subscriptionId,
      dto,
      tenantId,
      customerId,
    );
  }

  async getUsageSummary(customerId: string, tenantId: string) {
    return this.prisma.usageAggregate.findMany({
      where: { tenantId, customerId },
      include: { feature: { select: { name: true, unitLabel: true } } },
      orderBy: { periodStart: 'desc' },
      take: 20,
    });
  }
}
