import { Test, TestingModule } from '@nestjs/testing';
import { SubscriptionsService } from 'subscriptions/subscriptions.service';
import { PrismaService } from 'prisma/prisma.service';
import { WebhooksService } from 'webhooks/webhooks.service';
import { LicensesService } from 'licenses/licenses.service';
import { BillingService } from 'billing/billing.service';
import { AuditService } from 'common/services/audit.service';

function makePrisma() {
  return {
    subscription: {
      create: jest.fn().mockResolvedValue({ id: 'sub-1', customerId: 'cust-1' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'sub-1', customerId: 'cust-1' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'sub-1', customerId: 'cust-1' }),
      update: jest.fn().mockResolvedValue({ id: 'sub-1', status: 'ACTIVE' }),
    },
    plan: {
      findFirst: jest.fn().mockResolvedValue({ id: 'plan-1', prices: [] }),
    },
    $transaction: jest.fn().mockImplementation((cb) => cb({
      subscription: { create: jest.fn().mockResolvedValue({ id: 'sub-1' }) },
      license: { create: jest.fn().mockResolvedValue({ id: 'lic-1' }) },
      invoice: { create: jest.fn().mockResolvedValue({ id: 'inv-1' }) },
      invoiceLineItem: { createMany: jest.fn().mockResolvedValue({ count: 1 }) }
    })),
  };
}

function makeWebhooks() {
  return { fire: jest.fn() };
}

function makeLicenses() {
  return { create: jest.fn() };
}

function makeBilling() {
  return {
    createInvoice: jest.fn(),
    generateProrationInvoice: jest.fn()
  };
}

function makeAudit() {
  return { log: jest.fn() };
}

describe('SubscriptionsService', () => {
  let service: SubscriptionsService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SubscriptionsService,
        { provide: PrismaService, useValue: prisma },
        { provide: WebhooksService, useValue: makeWebhooks() },
        { provide: LicensesService, useValue: makeLicenses() },
        { provide: BillingService, useValue: makeBilling() },
        { provide: AuditService, useValue: makeAudit() },
      ],
    }).compile();

    service = module.get<SubscriptionsService>(SubscriptionsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('returns array of subscriptions', async () => {
      const result = await service.findAll('tenant-1', 'cust-1');
      expect(prisma.subscription.findMany).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
