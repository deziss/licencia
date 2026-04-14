import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';

import { PortalService } from 'portal/portal.service';
import { PrismaService } from 'prisma/prisma.service';
import { SubscriptionsService } from 'subscriptions/subscriptions.service';
import { LicensesService } from 'licenses/licenses.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    subscription: {
      findFirst: jest.fn(),
    },
  };
}

function makeSubscriptions() {
  return {
    findAll: jest.fn(),
    changePlan: jest.fn(),
  };
}

function makeLicenses() {
  return {
    findAll: jest.fn(),
  };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('PortalService', () => {
  let service: PortalService;
  let prisma: ReturnType<typeof makePrisma>;
  let subs: ReturnType<typeof makeSubscriptions>;
  let licenses: ReturnType<typeof makeLicenses>;

  beforeEach(async () => {
    prisma = makePrisma();
    subs = makeSubscriptions();
    licenses = makeLicenses();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PortalService,
        { provide: PrismaService, useValue: prisma },
        { provide: SubscriptionsService, useValue: subs },
        { provide: LicensesService, useValue: licenses },
      ],
    }).compile();

    service = module.get<PortalService>(PortalService);
  });

  // ── getLicenses ────────────────────────────────────────────────────────────

  describe('getLicenses()', () => {
    it('delegates to LicensesService.findAll with (tenantId, customerId) order', async () => {
      const licenseList = [{ id: 'lic-1' }, { id: 'lic-2' }];
      licenses.findAll.mockResolvedValue(licenseList);

      const result = await service.getLicenses('cust-1', 'tenant-1');

      expect(licenses.findAll).toHaveBeenCalledWith('tenant-1', 'cust-1');
      expect(result).toBe(licenseList);
    });

    it('returns an empty array when the customer has no licenses', async () => {
      licenses.findAll.mockResolvedValue([]);

      const result = await service.getLicenses('cust-nobody', 'tenant-1');

      expect(result).toEqual([]);
    });
  });

  // ── getSubscriptions ───────────────────────────────────────────────────────

  describe('getSubscriptions()', () => {
    it('delegates to SubscriptionsService.findAll with (tenantId, customerId) order', async () => {
      const subList = [{ id: 'sub-1', status: 'ACTIVE' }];
      subs.findAll.mockResolvedValue(subList);

      const result = await service.getSubscriptions('cust-1', 'tenant-1');

      expect(subs.findAll).toHaveBeenCalledWith('tenant-1', 'cust-1');
      expect(result).toBe(subList);
    });

    it('returns an empty array when the customer has no subscriptions', async () => {
      subs.findAll.mockResolvedValue([]);

      const result = await service.getSubscriptions('cust-nobody', 'tenant-1');

      expect(result).toEqual([]);
    });
  });

  // ── upgradeSubscription ────────────────────────────────────────────────────

  describe('upgradeSubscription()', () => {
    it('throws NotFoundException when the subscription does not belong to the customer', async () => {
      prisma.subscription.findFirst.mockResolvedValue(null);

      await expect(
        service.upgradeSubscription('sub-missing', 'cust-1', 'tenant-1', { newPlanId: 'plan-1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('delegates to SubscriptionsService.changePlan when ownership is confirmed', async () => {
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-1', customerId: 'cust-1', tenantId: 'tenant-1' });
      const changeResult = { id: 'sub-1', planId: 'plan-new', status: 'ACTIVE' };
      subs.changePlan.mockResolvedValue(changeResult);

      const result = await service.upgradeSubscription('sub-1', 'cust-1', 'tenant-1', { newPlanId: 'plan-new' });

      expect(subs.changePlan).toHaveBeenCalledWith('sub-1', { newPlanId: 'plan-new' }, 'tenant-1', 'cust-1');
      expect(result).toBe(changeResult);
    });

    it('verifies subscription ownership by customerId AND tenantId', async () => {
      prisma.subscription.findFirst.mockResolvedValue({ id: 'sub-1' });
      subs.changePlan.mockResolvedValue({});

      await service.upgradeSubscription('sub-1', 'cust-1', 'tenant-1', { newPlanId: 'plan-1' });

      expect(prisma.subscription.findFirst).toHaveBeenCalledWith({
        where: { id: 'sub-1', customerId: 'cust-1', tenantId: 'tenant-1' },
      });
    });

    it('does not call changePlan when subscription is not found', async () => {
      prisma.subscription.findFirst.mockResolvedValue(null);

      await service.upgradeSubscription('sub-1', 'cust-1', 'tenant-1', { newPlanId: 'plan-1' })
        .catch(() => {});

      expect(subs.changePlan).not.toHaveBeenCalled();
    });
  });
});
