import { Test, TestingModule } from '@nestjs/testing';
import { DunningService } from './dunning.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { WebhooksService } from '../webhooks/webhooks.service';
import { SubscriptionStatus } from '@prisma/client';

describe('DunningService', () => {
  let service: DunningService;
  let prisma: any;
  let webhooks: any;

  beforeEach(async () => {
    prisma = {
      subscription: {
        findMany: jest.fn(),
        update: jest.fn(),
      },
      licenseKey: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((promises) => Promise.all(promises)),
    };
    webhooks = {
      dispatchAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DunningService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
        { provide: WebhooksService, useValue: webhooks },
      ],
    }).compile();

    service = module.get<DunningService>(DunningService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('processDunning', () => {
    it('should send T+1 warning', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 1.1 * 86400000); // 1.1 days ago
      
      const sub = { 
        id: 's1', 
        tenantId: 't1', 
        pastDueAt: yesterday, 
        dunningAttemptCount: 0,
        status: SubscriptionStatus.PAST_DUE
      };
      
      prisma.subscription.findMany.mockResolvedValue([sub]);

      await service.processDunning();

      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 's1' },
        data: { dunningAttemptCount: 1 },
      });
      expect(webhooks.dispatchAll).toHaveBeenCalledWith('t1', 'PAYMENT_FAILED', expect.any(Object));
    });

    it('should cancel after 7 days', async () => {
      const now = new Date();
      const eightDaysAgo = new Date(now.getTime() - 8 * 86400000);
      
      const sub = { 
        id: 's1', 
        tenantId: 't1', 
        pastDueAt: eightDaysAgo, 
        dunningAttemptCount: 2,
        status: SubscriptionStatus.PAST_DUE
      };
      
      prisma.subscription.findMany.mockResolvedValue([sub]);

      await service.processDunning();

      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 's1' },
        data: { status: SubscriptionStatus.CANCELED, canceledAt: expect.any(Date), cancelReason: 'DUNNING_EXPIRED' },
      });
      expect(prisma.licenseKey.updateMany).toHaveBeenCalled();
    });
  });
});
