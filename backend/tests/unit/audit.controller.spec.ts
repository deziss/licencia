import { Test, TestingModule } from '@nestjs/testing';
import { AuditController } from 'audit/audit.controller';
import { PrismaService } from 'prisma/prisma.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    auditLog: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };
}

// ── fixtures ───────────────────────────────────────────────────────────────────

const TENANT_ID = 'tenant-abc';

const fakeUser = { id: 'user-1', email: 'alice@acme.com', tenantId: TENANT_ID };

const auditLogs = [
  {
    id: 'log-1',
    action: 'CREATE',
    resource: 'customer',
    resourceId: 'cust-1',
    tenantId: TENANT_ID,
    createdAt: new Date('2024-03-01'),
    user: { id: 'user-1', email: 'alice@acme.com' },
  },
  {
    id: 'log-2',
    action: 'UPDATE',
    resource: 'plan',
    resourceId: 'plan-1',
    tenantId: TENANT_ID,
    createdAt: new Date('2024-03-02'),
    user: { id: 'user-1', email: 'alice@acme.com' },
  },
];

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AuditController', () => {
  let controller: AuditController;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuditController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<AuditController>(AuditController);
  });

  // ── findAll ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('returns paginated audit logs for the user tenant', async () => {
      prisma.auditLog.findMany.mockResolvedValue(auditLogs);
      prisma.auditLog.count.mockResolvedValue(2);

      const result = await controller.findAll(fakeUser);

      expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenantId: TENANT_ID }),
        }),
      );
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it('applies action filter when provided', async () => {
      prisma.auditLog.findMany.mockResolvedValue([auditLogs[0]]);
      prisma.auditLog.count.mockResolvedValue(1);

      await controller.findAll(fakeUser, '1', '20', 'CREATE');

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where).toMatchObject({ action: 'CREATE' });
    });

    it('applies resource filter when provided', async () => {
      prisma.auditLog.findMany.mockResolvedValue([auditLogs[0]]);
      prisma.auditLog.count.mockResolvedValue(1);

      await controller.findAll(fakeUser, '1', '20', undefined, 'customer');

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where).toMatchObject({ resource: 'customer' });
    });

    it('omits action/resource filters when not provided', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      await controller.findAll(fakeUser);

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.where).not.toHaveProperty('action');
      expect(call.where).not.toHaveProperty('resource');
    });

    it('calculates skip based on page and limit', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(50);

      await controller.findAll(fakeUser, '3', '10');

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.skip).toBe(20); // (page 3 - 1) * limit 10
      expect(call.take).toBe(10);
    });

    it('caps limit at 100 records per page', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      await controller.findAll(fakeUser, '1', '999');

      const call = prisma.auditLog.findMany.mock.calls[0][0];
      expect(call.take).toBe(100);
    });

    it('sets hasMore correctly when more records exist', async () => {
      prisma.auditLog.findMany.mockResolvedValue(auditLogs);
      prisma.auditLog.count.mockResolvedValue(25);

      const result = await controller.findAll(fakeUser, '1', '10');

      expect(result.hasMore).toBe(true);
    });

    it('sets hasMore to false on the last page', async () => {
      prisma.auditLog.findMany.mockResolvedValue(auditLogs);
      prisma.auditLog.count.mockResolvedValue(2);

      const result = await controller.findAll(fakeUser, '1', '10');

      expect(result.hasMore).toBe(false);
    });

    it('returns the page and limit in the response', async () => {
      prisma.auditLog.findMany.mockResolvedValue([]);
      prisma.auditLog.count.mockResolvedValue(0);

      const result = await controller.findAll(fakeUser, '2', '15');

      expect(result.page).toBe(2);
      expect(result.limit).toBe(15);
    });
  });
});
