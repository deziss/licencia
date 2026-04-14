import { Test, TestingModule } from '@nestjs/testing';
import { PlansService } from 'plans/plans.service';
import { PrismaService } from 'prisma/prisma.service';
import { AuditService } from 'common/services/audit.service';

function makePrisma() {
  return {
    plan: {
      create: jest.fn().mockResolvedValue({ id: 'plan-1', name: 'Test Plan' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'plan-1', name: 'Test Plan' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'plan-1', name: 'Test Plan' }),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'plan-1', name: 'Updated Plan' }),
      delete: jest.fn().mockResolvedValue({ id: 'plan-1' }),
    },
    entitlement: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    price: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function makeAudit() {
  return { log: jest.fn() };
}

describe('PlansService', () => {
  let service: PlansService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlansService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: makeAudit() },
      ],
    }).compile();

    service = module.get<PlansService>(PlansService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('creates a plan', async () => {
      const result = await service.create({ name: 'Test', productId: 'prod-1' } as any, 'tenant-1');
      expect(prisma.plan.create).toHaveBeenCalled();
      expect(result).toHaveProperty('id', 'plan-1');
    });
  });

  describe('findAll', () => {
    it('returns array of plans', async () => {
      const result = await service.findAll('tenant-1', 'prod-1');
      expect(prisma.plan.findMany).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
