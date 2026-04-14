import { Test, TestingModule } from '@nestjs/testing';
import { TenantsService } from 'tenants/tenants.service';
import { PrismaService } from 'prisma/prisma.service';
import { AuditService } from 'common/services/audit.service';
import { EncryptionService } from 'common/services/encryption.service';
import { EmailService } from 'common/services/email.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

function makePrisma() {
  return {
    tenant: {
      create: jest.fn().mockResolvedValue({ id: 'tenant-1', name: 'Test Tenant' }),
      findMany: jest.fn().mockResolvedValue([{ id: 'tenant-1', name: 'Test Tenant' }]),
      findUnique: jest.fn().mockResolvedValue(null),
      update: jest.fn().mockResolvedValue({ id: 'tenant-1', name: 'Test Tenant Updated' }),
      count: jest.fn().mockResolvedValue(1),
    },
    tenantMember: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: {
      update: jest.fn().mockResolvedValue({ id: 'user-1', email: 'test@test.com', role: 'TENANT_ADMIN' }),
    },
    tenantSigningKey: {
      create: jest.fn().mockResolvedValue({}),
    },
    refreshToken: {
      create: jest.fn().mockResolvedValue({}),
    },
  };
}

function makeAudit() {
  return { log: jest.fn() };
}

function makeEncryption() {
  return { encrypt: jest.fn(), decrypt: jest.fn() };
}

function makeEmail() {
  return { sendTransactionEmail: jest.fn() };
}

function makeJwt() {
  return { sign: jest.fn() };
}

function makeConfig() {
  return { get: jest.fn() };
}

describe('TenantsService', () => {
  let service: TenantsService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: makeAudit() },
        { provide: EncryptionService, useValue: makeEncryption() },
        { provide: EmailService, useValue: makeEmail() },
        { provide: JwtService, useValue: makeJwt() },
        { provide: ConfigService, useValue: makeConfig() },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('creates a tenant', async () => {
      const result = await service.create({ name: 'Test', slug: 'test' }, 'user-1');
      expect(prisma.tenant.create).toHaveBeenCalled();
      expect(result.tenant).toHaveProperty('id', 'tenant-1');
    });
  });

  describe('findAll', () => {
    it('returns array of tenants', async () => {
      const result = await service.findAll();
      expect(prisma.tenant.findMany).toHaveBeenCalled();
      expect(result.data).toBeDefined();
    });
  });
});
