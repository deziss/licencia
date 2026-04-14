import { Test, TestingModule } from '@nestjs/testing';
import { CustomersService } from 'customers/customers.service';
import { PrismaService } from 'prisma/prisma.service';

function makePrisma() {
  return {
    customer: {
      create: jest.fn().mockResolvedValue({ id: 'customer-1', email: 'test@example.com' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'customer-1', email: 'test@example.com' }]),
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'customer-1', email: 'test@example.com' }),
      delete: jest.fn().mockResolvedValue({ id: 'customer-1' }),
    },
  };
}

describe('CustomersService', () => {
  let service: CustomersService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CustomersService>(CustomersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('creates a customer', async () => {
      const result = await service.create({ email: 'test@example.com', name: 'Test' }, 'tenant-1');
      expect(prisma.customer.create).toHaveBeenCalled();
      expect(result).toHaveProperty('id', 'customer-1');
    });
  });

  describe('findAll', () => {
    it('returns array of customers', async () => {
      const result = await service.findAll('tenant-1');
      expect(prisma.customer.findMany).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
