import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';

import { AccountService } from 'account/account.service';
import { PrismaService } from 'prisma/prisma.service';
import { SubscriptionsService } from 'subscriptions/subscriptions.service';
import { AuditService } from 'common/services/audit.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    tenant: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    subscription: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    plan: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    invoice: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      aggregate: jest.fn(),
    },
    customer: {
      findFirst: jest.fn(),
    },
    payment: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

function makeSubscriptions() {
  return {
    changePlan: jest.fn(),
    cancel: jest.fn(),
  };
}

function makeAudit() {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

// ── fixtures ───────────────────────────────────────────────────────────────────

const TENANT_ID = 'tenant-abc';
const PLATFORM_TENANT_ID = 'platform-tenant-id';
const USER_ID = 'user-1';

const baseTenant = {
  id: TENANT_ID,
  name: 'Acme Corp',
  slug: 'acme-corp',
  status: 'ACTIVE',
  logoUrl: null,
  billingEmail: 'billing@acme.com',
  billingAddress: '123 Main St',
  billingCity: 'Springfield',
  billingState: 'IL',
  billingPostcode: '62701',
  billingCountry: 'US',
  taxId: 'US-123456',
  createdAt: new Date('2024-01-15'),
  updatedAt: new Date('2024-06-01'),
};

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AccountService', () => {
  let service: AccountService;
  let prisma: ReturnType<typeof makePrisma>;
  let audit: ReturnType<typeof makeAudit>;
  let subscriptions: ReturnType<typeof makeSubscriptions>;

  beforeEach(async () => {
    prisma = makePrisma();
    audit = makeAudit();
    subscriptions = makeSubscriptions();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountService,
        { provide: PrismaService, useValue: prisma },
        { provide: SubscriptionsService, useValue: subscriptions },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<AccountService>(AccountService);
  });

  // ── getProfile ─────────────────────────────────────────────────────────────

  describe('getProfile()', () => {
    it('throws NotFoundException when tenant does not exist', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getProfile(TENANT_ID)).rejects.toThrow(NotFoundException);
    });

    it('returns the tenant profile when found', async () => {
      prisma.tenant.findUnique.mockResolvedValue(baseTenant);

      const result = await service.getProfile(TENANT_ID);

      expect(result.id).toBe(TENANT_ID);
      expect(result.name).toBe('Acme Corp');
      expect(result.billingEmail).toBe('billing@acme.com');
    });

    it('queries with the correct tenantId', async () => {
      prisma.tenant.findUnique.mockResolvedValue(baseTenant);

      await service.getProfile(TENANT_ID);

      expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: TENANT_ID } }),
      );
    });
  });

  // ── updateProfile ──────────────────────────────────────────────────────────

  describe('updateProfile()', () => {
    it('returns the updated tenant profile', async () => {
      const updated = { ...baseTenant, name: 'Acme Updated', billingCity: 'Chicago' };
      prisma.tenant.update.mockResolvedValue(updated);

      const result = await service.updateProfile(
        TENANT_ID,
        { name: 'Acme Updated', billingCity: 'Chicago' },
        USER_ID,
      );

      expect(result.name).toBe('Acme Updated');
    });

    it('logs an UPDATE audit event for tenant_profile', async () => {
      prisma.tenant.update.mockResolvedValue(baseTenant);

      await service.updateProfile(TENANT_ID, { name: 'New Name' }, USER_ID);

      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: USER_ID,
          tenantId: TENANT_ID,
          resource: 'tenant_profile',
        }),
      );
    });

    it('includes the changed field names in audit metadata', async () => {
      prisma.tenant.update.mockResolvedValue(baseTenant);

      await service.updateProfile(TENANT_ID, { billingEmail: 'new@acme.com', taxId: 'US-999' }, USER_ID);

      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ fields: expect.arrayContaining(['billingEmail', 'taxId']) }),
        }),
      );
    });
  });

  // ── getBilling ─────────────────────────────────────────────────────────────

  describe('getBilling()', () => {
    it('throws NotFoundException when tenant does not exist', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.getBilling(TENANT_ID)).rejects.toThrow(NotFoundException);
    });

    it('returns null subscription fields when no platformSubscriptionId', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        id: TENANT_ID,
        platformSubscriptionId: null,
        paymentMethodBrand: null,
        paymentMethodLast4: null,
      });

      const result = await service.getBilling(TENANT_ID);

      expect(result.subscription).toBeNull();
      expect(result.plan).toBeNull();
      expect(result.upcomingInvoice).toBeNull();
    });

    it('returns paymentMethod as null when brand/last4 are not set', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        id: TENANT_ID,
        platformSubscriptionId: null,
        paymentMethodBrand: null,
        paymentMethodLast4: null,
      });

      const result = await service.getBilling(TENANT_ID);

      expect(result.paymentMethod).toBeNull();
    });

    it('returns paymentMethod with brand and last4 when set', async () => {
      prisma.tenant.findUnique.mockResolvedValue({
        id: TENANT_ID,
        platformSubscriptionId: null,
        paymentMethodBrand: 'visa',
        paymentMethodLast4: '4242',
      });

      const result = await service.getBilling(TENANT_ID);

      expect(result.paymentMethod).toEqual({ brand: 'visa', last4: '4242' });
    });
  });

  // ── listPlans ──────────────────────────────────────────────────────────────

  describe('listPlans()', () => {
    it('returns active public plans scoped to the platform tenant', async () => {
      // First call (slug lookup) resolves to the platform tenant
      prisma.tenant.findUnique.mockResolvedValue({ id: PLATFORM_TENANT_ID });
      const planList = [{ id: 'plan-1', name: 'Starter' }, { id: 'plan-2', name: 'Pro' }];
      prisma.plan.findMany.mockResolvedValue(planList);

      const result = await service.listPlans();

      expect(prisma.plan.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: PLATFORM_TENANT_ID }),
        }),
      );
      expect(result).toBe(planList);
    });

    it('throws NotFoundException when platform tenant is not configured', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(service.listPlans()).rejects.toThrow(NotFoundException);
    });
  });

  // ── resumeCanceled ─────────────────────────────────────────────────────────

  describe('resumeCanceled()', () => {
    it('throws BadRequestException when tenant has no platform subscription', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ platformSubscriptionId: null });

      await expect(service.resumeCanceled(TENANT_ID, USER_ID)).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when platform subscription record is missing', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ platformSubscriptionId: 'sub-1' });
      prisma.subscription.findUnique.mockResolvedValue(null);

      await expect(service.resumeCanceled(TENANT_ID, USER_ID)).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when subscription is not scheduled for cancellation', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ platformSubscriptionId: 'sub-1' });
      prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', cancelAtPeriodEnd: false });

      await expect(service.resumeCanceled(TENANT_ID, USER_ID)).rejects.toThrow(BadRequestException);
    });

    it('clears cancelAtPeriodEnd and logs audit on success', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ platformSubscriptionId: 'sub-1' });
      prisma.subscription.findUnique.mockResolvedValue({ id: 'sub-1', cancelAtPeriodEnd: true });
      prisma.subscription.update.mockResolvedValue({ id: 'sub-1', cancelAtPeriodEnd: false });

      const result = await service.resumeCanceled(TENANT_ID, USER_ID);

      expect(prisma.subscription.update).toHaveBeenCalledWith({
        where: { id: 'sub-1' },
        data: { cancelAtPeriodEnd: false, cancelReason: null },
      });
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: USER_ID,
          tenantId: TENANT_ID,
          resource: 'subscription',
          resourceId: 'sub-1',
        }),
      );
      expect(result).toEqual({ message: 'Subscription resumed' });
    });
  });

  // ── setPaymentMethod ───────────────────────────────────────────────────────

  describe('setPaymentMethod()', () => {
    it('updates the tenant payment method fields', async () => {
      prisma.tenant.update.mockResolvedValue({});

      await service.setPaymentMethod(TENANT_ID, { token: 'tok_test', brand: 'mastercard', last4: '5555' }, USER_ID);

      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: TENANT_ID },
        data: { paymentMethodBrand: 'mastercard', paymentMethodLast4: '5555', paymentMethodToken: 'tok_test' },
      });
    });

    it('returns brand and last4 after update', async () => {
      prisma.tenant.update.mockResolvedValue({});

      const result = await service.setPaymentMethod(
        TENANT_ID,
        { token: 'tok_test', brand: 'visa', last4: '4242' },
        USER_ID,
      );

      expect(result).toEqual({ brand: 'visa', last4: '4242' });
    });

    it('logs an UPDATE audit event for payment_method', async () => {
      prisma.tenant.update.mockResolvedValue({});

      await service.setPaymentMethod(TENANT_ID, { token: 'tok', brand: 'amex', last4: '0005' }, USER_ID);

      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: USER_ID,
          tenantId: TENANT_ID,
          resource: 'payment_method',
        }),
      );
    });
  });

  // ── removePaymentMethod ────────────────────────────────────────────────────

  describe('removePaymentMethod()', () => {
    it('clears all payment method fields on the tenant', async () => {
      prisma.tenant.update.mockResolvedValue({});

      await service.removePaymentMethod(TENANT_ID, USER_ID);

      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: TENANT_ID },
        data: { paymentMethodBrand: null, paymentMethodLast4: null, paymentMethodToken: null },
      });
    });

    it('returns a confirmation message', async () => {
      prisma.tenant.update.mockResolvedValue({});

      const result = await service.removePaymentMethod(TENANT_ID, USER_ID);

      expect(result).toEqual({ message: 'Payment method removed' });
    });

    it('logs a DELETE audit event for payment_method', async () => {
      prisma.tenant.update.mockResolvedValue({});

      await service.removePaymentMethod(TENANT_ID, USER_ID);

      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: USER_ID,
          tenantId: TENANT_ID,
          resource: 'payment_method',
        }),
      );
    });
  });
});
