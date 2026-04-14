import {
  Injectable, BadRequestException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { UsageEventDto, IngestUsageEventsDto } from './dto/usage.dto';

const USAGE_INGEST_QUEUE = 'usage.aggregate';

@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private rabbitmq: RabbitMqService,
  ) {}

  async ingestBatch(dto: IngestUsageEventsDto, tenantId: string) {
    if (dto.events.length > 1000) {
      throw new BadRequestException('Max 1000 events per batch');
    }

    const results = await Promise.all(
      dto.events.map((event) => this.ingestSingle(event, tenantId)),
    );

    const accepted = results.filter((r) => r.status === 'accepted').length;
    const duplicates = results.filter((r) => r.status === 'duplicate').length;

    return { accepted, duplicates, total: dto.events.length };
  }

  async ingestSingle(event: UsageEventDto, tenantId: string) {
    // Resolve feature by key
    const feature = await this.prisma.feature.findFirst({
      where: { key: event.featureKey, product: { tenantId } },
    });
    if (!feature) {
      return { status: 'error', reason: `Feature '${event.featureKey}' not found` };
    }

    if (feature.type !== 'METERED') {
      return { status: 'error', reason: 'Feature is not metered' };
    }

    // Resolve customer
    let customerId: string | undefined;
    if (event.customerId) {
      customerId = event.customerId;
    } else if (event.externalCustomerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { tenantId_externalId: { tenantId, externalId: event.externalCustomerId } },
      });
      customerId = customer?.id;
    }

    // Fast idempotency check via Redis
    if (event.idempotencyKey) {
      const idempKey = `usage:idemp:${tenantId}:${event.idempotencyKey}`;
      const isNew = await this.redis.setNx(idempKey, '1', 86400 * 7);
      if (!isNew) {
        return { status: 'duplicate', idempotencyKey: event.idempotencyKey };
      }
    }

    const timestamp = event.timestamp ? new Date(event.timestamp) : new Date();
    const quantity = event.quantity ?? 1;

    // Increment real-time Redis counter based on aggregation strategy
    const periodId = this.getCurrentPeriodId(feature.resetCycle);
    const counterKey = `usage:${tenantId}:${customerId ?? 'anon'}:${feature.id}:${periodId}`;
    
    if (feature.aggregationType === 'MAX') {
      const currentStr = await this.redis.get(counterKey);
      const current = currentStr ? parseFloat(currentStr) : 0;
      if (quantity > current) {
        await this.redis.set(counterKey, quantity.toString(), 86400 * 35);
      }
    } else if (feature.aggregationType === 'LAST') {
      await this.redis.set(counterKey, quantity.toString(), 86400 * 35);
    } else {
      // Default array: SUM
      await this.redis.incrByFloat(counterKey, quantity);
      await this.redis.expire(counterKey, 86400 * 35); // 35-day TTL
    }

    // Publish to queue for durable aggregation
    await this.rabbitmq.publish(USAGE_INGEST_QUEUE, {
      pattern: 'usage.event.ingest',
      data: { tenantId, customerId, featureId: feature.id, quantity, timestamp, idempotencyKey: event.idempotencyKey, metadata: event.metadata },
    });

    return { status: 'accepted', idempotencyKey: event.idempotencyKey };
  }

  async getSummary(tenantId: string, featureKey: string, customerId?: string) {
    const feature = await this.prisma.feature.findFirst({
      where: { key: featureKey, product: { tenantId } },
    });
    if (!feature) throw new BadRequestException('Feature not found');

    return this.prisma.usageAggregate.findMany({
      where: { tenantId, featureId: feature.id, ...(customerId ? { customerId } : {}) },
      orderBy: { periodStart: 'desc' },
      take: 12,
    });
  }

  private getCurrentPeriodId(resetCycle: string): string {
    const now = new Date();
    switch (resetCycle) {
      case 'DAILY': return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      case 'MONTHLY': return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      default: return 'all';
    }
  }
}
