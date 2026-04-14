import { Test, TestingModule } from '@nestjs/testing';
import { ProductsService } from 'products/products.service';
import { PrismaService } from 'prisma/prisma.service';

function makePrisma() {
  return {
    product: {
      create: jest.fn().mockResolvedValue({ id: 'product-1', name: 'Test Product' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'product-1', name: 'Test Product' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'product-1', name: 'Test Product' }),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'product-1', name: 'Updated Product' }),
      delete: jest.fn().mockResolvedValue({ id: 'product-1' }),
    },
    feature: {
      create: jest.fn().mockResolvedValue({ id: 'feature-1', key: 'TEST_FEATURE' }),
    },
  };
}

describe('ProductsService', () => {
  let service: ProductsService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('creates a product', async () => {
      const result = await service.create({ name: 'Test', isTracked: true }, 'tenant-1');
      expect(prisma.product.create).toHaveBeenCalled();
      expect(result).toHaveProperty('id', 'product-1');
    });
  });

  describe('findAll', () => {
    it('returns array of products', async () => {
      const result = await service.findAll('tenant-1');
      expect(prisma.product.findMany).toHaveBeenCalled();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
