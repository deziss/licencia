import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';

import { BillingService } from './billing.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { RabbitMqService } from '../queue/rabbitmq.service';

// ── mock factories ─────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    invoice: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    payment: {
      findMany: jest.fn(),
    },
    subscription: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    tenant: {
      findUnique: jest.fn(),
    },
    feature: {
      findFirst: jest.fn(),
    },
    usageAggregate: {
      findFirst: jest.fn(),
    },
    planEntitlement: {
      findUnique: jest.fn(),
    },
  };
}

function makeRabbitmq() {
  return { publish: jest.fn().mockResolvedValue(undefined) };
}

function makeAudit() {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('BillingService', () => {
  let service: BillingService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: makeAudit() },
        { provide: RabbitMqService, useValue: makeRabbitmq() },
      ],
    }).compile();

    service = module.get<BillingService>(BillingService);
  });

  // ── findInvoices ────────────────────────────────────────────────────────────

  describe('findInvoices()', () => {
    it('returns only invoices belonging to the given tenant', async () => {
      const tenantId = 'tenant-abc';
      const invoices = [
        { id: 'inv-1', tenantId, invoiceNumber: 'INV-001', customer: null },
        { id: 'inv-2', tenantId, invoiceNumber: 'INV-002', customer: null },
      ];
      prisma.invoice.findMany.mockResolvedValue(invoices);

      const result = await service.findInvoices(tenantId);

      expect(result).toEqual(invoices);
      expect(prisma.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ tenantId }) }),
      );
    });

    it('passes optional customerId filter to the query', async () => {
      const tenantId = 'tenant-abc';
      const customerId = 'cust-1';
      prisma.invoice.findMany.mockResolvedValue([]);

      await service.findInvoices(tenantId, customerId);

      expect(prisma.invoice.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId, customerId }),
        }),
      );
    });

    it('does not filter by customerId when it is not provided', async () => {
      const tenantId = 'tenant-abc';
      prisma.invoice.findMany.mockResolvedValue([]);

      await service.findInvoices(tenantId);

      const whereArg = prisma.invoice.findMany.mock.calls[0][0].where;
      expect(whereArg).not.toHaveProperty('customerId');
    });
  });

  // ── findPayments ────────────────────────────────────────────────────────────

  describe('findPayments()', () => {
    it('returns only payments belonging to the given tenant', async () => {
      const tenantId = 'tenant-abc';
      const payments = [
        { id: 'pay-1', tenantId, amount: 100, invoice: { invoiceNumber: 'INV-001' } },
      ];
      prisma.payment.findMany.mockResolvedValue(payments);

      const result = await service.findPayments(tenantId);

      expect(result).toEqual(payments);
      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId } }),
      );
    });

    it('returns an empty array when no payments exist for the tenant', async () => {
      prisma.payment.findMany.mockResolvedValue([]);

      const result = await service.findPayments('no-payments-tenant');

      expect(result).toEqual([]);
    });
  });

  // ── findOneInvoice ─────────────────────────────────────────────────────────

  describe('findOneInvoice()', () => {
    it('throws NotFoundException when the invoice does not belong to the tenant', async () => {
      prisma.invoice.findFirst.mockResolvedValue(null);

      await expect(
        service.findOneInvoice('inv-999', 'tenant-abc'),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns the invoice when found', async () => {
      const invoice = { id: 'inv-1', tenantId: 'tenant-abc', lineItems: [], payments: [], customer: null };
      prisma.invoice.findFirst.mockResolvedValue(invoice);

      const result = await service.findOneInvoice('inv-1', 'tenant-abc');

      expect(result).toEqual(invoice);
    });
  });
});
