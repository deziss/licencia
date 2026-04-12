import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RabbitMqService } from '../queue/rabbitmq.service';
import { PrismaService } from '../prisma/prisma.service';

const USAGE_INGEST_QUEUE = 'usage.aggregate';

@Injectable()
export class UsageProcessor implements OnModuleInit {
  private readonly logger = new Logger(UsageProcessor.name);

  constructor(
    private rabbitmq: RabbitMqService,
    private prisma: PrismaService,
  ) {}

  async onModuleInit() {
    await this.rabbitmq.consume(USAGE_INGEST_QUEUE, async (msg) => {
      const event = msg.data;
      await this.processEvent(event);
    });
  }

  private async processEvent(event: {
    tenantId: string;
    customerId?: string;
    featureId: string;
    quantity: number;
    timestamp: Date;
    idempotencyKey?: string;
    metadata?: Record<string, any>;
  }) {
    // Durable idempotency check (DB-level)
    if (event.idempotencyKey) {
      const existing = await this.prisma.usageEvent.findUnique({
        where: { idempotencyKey: event.idempotencyKey },
      });
      if (existing) return; // already processed
    }

    // Write usage event to DB
    await this.prisma.usageEvent.create({
      data: {
        tenantId: event.tenantId,
        customerId: event.customerId,
        featureId: event.featureId,
        quantity: event.quantity,
        timestamp: new Date(event.timestamp),
        idempotencyKey: event.idempotencyKey,
        metadata: event.metadata,
      },
    });

    // Upsert into usage aggregates (billing-period aligned)
    const feature = await this.prisma.feature.findUnique({
      where: { id: event.featureId },
    });
    if (!feature) return;

    const { periodStart, periodEnd } = this.getPeriodBounds(
      new Date(event.timestamp),
      feature.resetCycle,
    );

    await this.prisma.usageAggregate.upsert({
      where: {
        tenantId_customerId_featureId_periodStart: {
          tenantId: event.tenantId,
          customerId: event.customerId ?? '',
          featureId: event.featureId,
          periodStart,
        },
      },
      create: {
        tenantId: event.tenantId,
        customerId: event.customerId,
        featureId: event.featureId,
        periodStart,
        periodEnd,
        totalQuantity: event.quantity,
        eventCount: 1,
      },
      update: {
        totalQuantity: { increment: event.quantity },
        eventCount: { increment: 1 },
      },
    });
  }

  private getPeriodBounds(timestamp: Date, resetCycle: string): { periodStart: Date; periodEnd: Date } {
    const start = new Date(timestamp);
    const end = new Date(timestamp);

    switch (resetCycle) {
      case 'DAILY':
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        break;
      case 'MONTHLY':
      case 'BILLING_PERIOD':
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(end.getMonth() + 1);
        end.setDate(0);
        end.setHours(23, 59, 59, 999);
        break;
      default:
        // NONE: use year as period
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
        end.setMonth(11, 31);
        end.setHours(23, 59, 59, 999);
    }

    return { periodStart: start, periodEnd: end };
  }
}
