import { Test, TestingModule } from '@nestjs/testing';
import { UsageService } from 'usage/usage.service';
import { PrismaService } from 'prisma/prisma.service';
import { RabbitMqService } from 'queue/rabbitmq.service';
import { WebhooksService } from 'webhooks/webhooks.service';
import { RedisService } from 'common/services/redis.service';

function makePrisma() {
  return {
    usageRecord: {
      create: jest.fn().mockResolvedValue({ id: 'usage-1' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'usage-1' }]),
      aggregate: jest.fn().mockResolvedValue({ _sum: { quantity: 10 } }),
    },
    usageAggregate: {
      findMany: jest.fn().mockResolvedValue([{ id: 'agg-1' }]),
    },
    entitlement: {
      findFirst: jest.fn().mockResolvedValue({ id: 'ent-1', limit: 100 }),
    },
    feature: {
      findFirst: jest.fn().mockResolvedValue({ id: 'feature-1', type: 'METERED' }),
    },
  };
}

function makeRabbitMq() {
  return { publish: jest.fn() };
}

function makeWebhooks() {
  return { fire: jest.fn() };
}

function makeRedis() {
  return { incr: jest.fn(), expire: jest.fn() };
}

describe('UsageService', () => {
  let service: UsageService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsageService,
        { provide: PrismaService, useValue: prisma },
        { provide: RabbitMqService, useValue: makeRabbitMq() },
        { provide: WebhooksService, useValue: makeWebhooks() },
        { provide: RedisService, useValue: makeRedis() },
      ],
    }).compile();

    service = module.get<UsageService>(UsageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSummary', () => {
    it('returns array of usage records', async () => {
      const result = await service.getSummary('tenant-1', 'feature-key-1');
      expect(prisma.usageAggregate.findMany).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
