import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';

import { MachinesService } from 'machines/machines.service';
import { PrismaService } from 'prisma/prisma.service';
import { AuditService } from 'common/services/audit.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    licenseActivation: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    licenseKey: {
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

function makeAudit() {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

// ── fixtures ───────────────────────────────────────────────────────────────────

const TENANT_ID = 'tenant-abc';

const baseMachine = {
  id: 'machine-1',
  hardwareId: 'hw-abc123',
  licenseKeyId: 'key-1',
  deactivatedAt: null,
  lastSeenAt: new Date(),
  licenseKey: { id: 'key-1', key: 'LIC-KEY', status: 'ACTIVE', customerId: 'cust-1', type: 'STANDARD' },
};

// ── tests ──────────────────────────────────────────────────────────────────────

describe('MachinesService', () => {
  let service: MachinesService;
  let prisma: ReturnType<typeof makePrisma>;
  let audit: ReturnType<typeof makeAudit>;

  beforeEach(async () => {
    prisma = makePrisma();
    audit = makeAudit();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MachinesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<MachinesService>(MachinesService);
  });

  // ── findAll ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('queries activations scoped to tenantId', async () => {
      prisma.licenseActivation.findMany.mockResolvedValue([baseMachine]);

      const result = await service.findAll(TENANT_ID);

      expect(prisma.licenseActivation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ licenseKey: { tenantId: TENANT_ID } }),
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('adds licenseKeyId filter when provided', async () => {
      prisma.licenseActivation.findMany.mockResolvedValue([]);

      await service.findAll(TENANT_ID, 'key-1');

      const call = prisma.licenseActivation.findMany.mock.calls[0][0];
      expect(call.where).toMatchObject({ licenseKeyId: 'key-1' });
    });

    it('omits licenseKeyId filter when not provided', async () => {
      prisma.licenseActivation.findMany.mockResolvedValue([]);

      await service.findAll(TENANT_ID);

      const call = prisma.licenseActivation.findMany.mock.calls[0][0];
      expect(call.where).not.toHaveProperty('licenseKeyId');
    });
  });

  // ── findOne ────────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('returns the machine when found', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(baseMachine);

      const result = await service.findOne('machine-1', TENANT_ID);

      expect(result).toBe(baseMachine);
    });

    it('throws NotFoundException when machine does not exist', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing', TENANT_ID)).rejects.toThrow(NotFoundException);
    });

    it('queries with tenantId scoped through licenseKey relation', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(baseMachine);

      await service.findOne('machine-1', TENANT_ID);

      expect(prisma.licenseActivation.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'machine-1', licenseKey: { tenantId: TENANT_ID } },
        }),
      );
    });
  });

  // ── deactivate ─────────────────────────────────────────────────────────────

  describe('deactivate()', () => {
    it('throws NotFoundException when machine does not exist', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(null);

      await expect(service.deactivate('missing', TENANT_ID, 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException when machine is already deactivated', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue({
        ...baseMachine,
        deactivatedAt: new Date('2024-01-01'),
      });

      await expect(service.deactivate('machine-1', TENANT_ID, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('runs a transaction and logs an audit event on successful deactivation', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(baseMachine);
      prisma.$transaction.mockResolvedValue([{}, {}]);

      const result = await service.deactivate('machine-1', TENANT_ID, 'user-1', { reason: 'stolen' });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          tenantId: TENANT_ID,
          resource: 'machine',
          resourceId: 'machine-1',
        }),
      );
      expect(result).toEqual({ message: 'Machine deactivated successfully' });
    });

    it('includes the deactivation reason in the audit metadata', async () => {
      prisma.licenseActivation.findFirst.mockResolvedValue(baseMachine);
      prisma.$transaction.mockResolvedValue([{}, {}]);

      await service.deactivate('machine-1', TENANT_ID, 'user-1', { reason: 'lost device' });

      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ reason: 'lost device' }),
        }),
      );
    });
  });
});
