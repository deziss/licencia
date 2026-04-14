import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SubscriptionStatus } from '@prisma/client';

import { AdminService } from 'admin/admin.service';
import { PrismaService } from 'prisma/prisma.service';
import { RedisService } from 'common/services/redis.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    tenant: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
    },
    customer: { count: jest.fn() },
    product: { count: jest.fn() },
    plan: { count: jest.fn() },
    subscription: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    licenseKey: { count: jest.fn() },
    tenantMember: { count: jest.fn() },
    invoice: { aggregate: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
  };
}

function makeRedis() {
  return { isConnected: jest.fn().mockReturnValue(true) };
}

// ── fixtures ───────────────────────────────────────────────────────────────────

const TENANT_ID = 'tenant-abc';

const baseTenant = {
  id: TENANT_ID,
  name: 'Acme Corp',
  slug: 'acme-corp',
  status: 'ACTIVE',
  logoUrl: null,
  primaryColor: null,
  customDomain: 'app.acme.com',
  billingEmail: 'billing@acme.com',
  billingAddress: '123 Main St',
  billingCity: 'Springfield',
  billingState: 'IL',
  billingPostcode: '62701',
  billingCountry: 'US',
  taxId: 'US-123456',
  stripeAccountId: 'acct_test',
  isPlatform: false,
  createdAt: new Date('2024-01-15'),
  updatedAt: new Date('2024-06-01'),
};

const memberAlice = {
  id: 'member-1',
  role: 'TENANT_ADMIN',
  joinedAt: new Date('2024-01-15'),
  user: { id: 'user-1', email: 'alice@acme.com', displayName: 'Alice', role: 'TENANT_ADMIN', status: 'ACTIVE' },
};
const memberBob = {
  id: 'member-2',
  role: 'TENANT_MEMBER',
  joinedAt: new Date('2024-02-01'),
  user: { id: 'user-2', email: 'bob@acme.com', displayName: 'Bob', role: 'TENANT_MEMBER', status: 'ACTIVE' },
};

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AdminService', () => {
  let service: AdminService;
  let prisma: ReturnType<typeof makePrisma>;
  let redis: ReturnType<typeof makeRedis>;

  beforeEach(async () => {
    prisma = makePrisma();
    redis = makeRedis();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  // ── getTenantDetail ─────────────────────────────────────────────────────────

  describe('getTenantDetail()', () => {
    function setupCounts({
      customers = 5,
      products = 3,
      plans = 2,
      totalSubs = 4,
      activeSubs = 2,
      licenseKeys = 10,
      revenue = 49900,
    } = {}) {
      prisma.customer.count.mockResolvedValue(customers);
      prisma.product.count.mockResolvedValue(products);
      prisma.plan.count.mockResolvedValue(plans);
      // subscription.count is called twice: total then active
      prisma.subscription.count
        .mockResolvedValueOnce(totalSubs)
        .mockResolvedValueOnce(activeSubs);
      prisma.licenseKey.count.mockResolvedValue(licenseKeys);
      prisma.invoice.aggregate.mockResolvedValue({ _sum: { amountPaid: revenue } });
    }

    it('throws NotFoundException when the tenant does not exist', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getTenantDetail('nonexistent-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns all profile fields spread from the tenant record', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [memberAlice] });
      setupCounts();

      const result = await service.getTenantDetail(TENANT_ID);

      expect(result.id).toBe(TENANT_ID);
      expect(result.name).toBe('Acme Corp');
      expect(result.customDomain).toBe('app.acme.com');
      expect(result.billingAddress).toBe('123 Main St');
      expect(result.billingCity).toBe('Springfield');
      expect(result.stripeAccountId).toBe('acct_test');
      expect(result.taxId).toBe('US-123456');
      expect(result.isPlatform).toBe(false);
    });

    it('includes the members array with user details', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        ...baseTenant,
        members: [memberAlice, memberBob],
      });
      setupCounts();

      const result = await service.getTenantDetail(TENANT_ID);

      expect(result.members).toHaveLength(2);
      expect(result.members[0]).toMatchObject({
        id: 'member-1',
        role: 'TENANT_ADMIN',
        user: { email: 'alice@acme.com', displayName: 'Alice' },
      });
      expect(result.members[1]).toMatchObject({
        id: 'member-2',
        role: 'TENANT_MEMBER',
        user: { email: 'bob@acme.com' },
      });
    });

    it('returns accurate counts from parallel queries', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [memberAlice, memberBob] });
      setupCounts({ customers: 7, products: 4, plans: 3, totalSubs: 6, activeSubs: 3, licenseKeys: 12 });

      const result = await service.getTenantDetail(TENANT_ID);

      expect(result.counts).toEqual({
        customers: 7,
        products: 4,
        plans: 3,
        subscriptions: 6,
        activeSubscriptions: 3,
        licenseKeys: 12,
        members: 2,
      });
    });

    it('derives member count from the members array length, not a separate query', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        ...baseTenant,
        members: [memberAlice, memberBob, memberBob], // 3 entries
      });
      setupCounts();

      const result = await service.getTenantDetail(TENANT_ID);

      expect(result.counts.members).toBe(3);
    });

    it('converts revenue from Prisma Decimal to a JS number', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [] });
      setupCounts({ revenue: 49900 });

      const result = await service.getTenantDetail(TENANT_ID);

      expect(typeof result.revenue).toBe('number');
      expect(result.revenue).toBe(49900);
    });

    it('returns 0 revenue when amountPaid aggregate is null', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [] });
      setupCounts();
      prisma.invoice.aggregate.mockResolvedValue({ _sum: { amountPaid: null } });

      const result = await service.getTenantDetail(TENANT_ID);

      expect(result.revenue).toBe(0);
    });

    it('queries counts scoped to the given tenantId', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [] });
      setupCounts();

      await service.getTenantDetail(TENANT_ID);

      expect(prisma.customer.count).toHaveBeenCalledWith({ where: { tenantId: TENANT_ID } });
      expect(prisma.product.count).toHaveBeenCalledWith({ where: { tenantId: TENANT_ID } });
      expect(prisma.licenseKey.count).toHaveBeenCalledWith({ where: { tenantId: TENANT_ID } });
    });

    it('filters active subscriptions by ACTIVE and TRIALING statuses only', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ ...baseTenant, members: [] });
      setupCounts();

      await service.getTenantDetail(TENANT_ID);

      // Second call to subscription.count must include the status filter
      const activeSub = prisma.subscription.count.mock.calls[1][0];
      expect(activeSub.where.status.in).toEqual(
        expect.arrayContaining([SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]),
      );
    });
  });

  // ── getTenantStats ──────────────────────────────────────────────────────────

  describe('getTenantStats()', () => {
    it('throws NotFoundException when tenant is not found', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getTenantStats('missing')).rejects.toThrow(NotFoundException);
    });

    it('returns tenant with counts and revenue', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        id: TENANT_ID, name: 'Acme', slug: 'acme', status: 'ACTIVE',
        billingEmail: 'b@a.com', createdAt: new Date(), isPlatform: false,
      });
      prisma.customer.count.mockResolvedValue(3);
      prisma.product.count.mockResolvedValue(2);
      prisma.plan.count.mockResolvedValue(1);
      prisma.subscription.count.mockResolvedValueOnce(5).mockResolvedValueOnce(2);
      prisma.licenseKey.count.mockResolvedValue(8);
      prisma.tenantMember.count.mockResolvedValue(4);
      prisma.invoice.aggregate.mockResolvedValue({ _sum: { amountPaid: 25000 } });

      const result = await service.getTenantStats(TENANT_ID);

      expect(result.tenant.id).toBe(TENANT_ID);
      expect(result.counts.customers).toBe(3);
      expect(result.counts.members).toBe(4);
      expect(result.counts.activeSubscriptions).toBe(2);
      expect(result.revenue).toBe(25000);
    });
  });

  // ── getPlatformMetrics ──────────────────────────────────────────────────────

  describe('getPlatformMetrics()', () => {
    it('returns platform-level aggregated metrics', async () => {
      prisma.tenant.count
        .mockResolvedValueOnce(10)   // totalTenants
        .mockResolvedValueOnce(7);   // activeTenants
      prisma.customer.count.mockResolvedValue(200);
      prisma.subscription.count
        .mockResolvedValueOnce(50)   // total
        .mockResolvedValueOnce(40);  // active
      prisma.invoice.aggregate.mockResolvedValue({
        _sum: { totalAmount: 500000, amountPaid: 480000 },
      });
      prisma.$queryRaw.mockResolvedValue([1]);
      prisma.tenant.findFirst.mockResolvedValue(null); // no platform tenant → mrr = 0

      const result = await service.getPlatformMetrics();

      expect(result.totalTenants).toBe(10);
      expect(result.activeTenants).toBe(7);
      expect(result.totalCustomers).toBe(200);
      expect(result.totalSubscriptions).toBe(50);
      expect(result.activeSubscriptions).toBe(40);
      expect(result.totalRevenue).toBe(480000);
      expect(result.health).toHaveProperty('database', true);
      expect(result.health).toHaveProperty('redis', true);
    });

    it('reports database as unhealthy when $queryRaw throws', async () => {
      prisma.tenant.count.mockResolvedValue(0);
      prisma.customer.count.mockResolvedValue(0);
      prisma.subscription.count.mockResolvedValue(0);
      prisma.invoice.aggregate.mockResolvedValue({ _sum: { totalAmount: 0, amountPaid: 0 } });
      prisma.$queryRaw.mockRejectedValue(new Error('DB connection refused'));
      prisma.tenant.findFirst.mockResolvedValue(null);

      const result = await service.getPlatformMetrics();

      expect(result.health.database).toBe(false);
    });
  });
});
