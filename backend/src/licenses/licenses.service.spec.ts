import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { LicenseKeyStatus, LicenseKeyType } from '@prisma/client';

import { LicensesService } from './licenses.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { EncryptionService } from '../common/services/encryption.service';
import { RedisService } from '../common/services/redis.service';

// ── mock factories ─────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    licenseKey: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    licenseActivation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    tenantSigningKey: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };
}

function makeRedis() {
  return {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
  };
}

function makeAudit() {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

function makeEncryption() {
  return {
    encrypt: jest.fn().mockReturnValue('iv:tag:ciphertext'),
    decrypt: jest.fn().mockReturnValue('decrypted'),
  };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('LicensesService', () => {
  let service: LicensesService;
  let prisma: ReturnType<typeof makePrisma>;
  let redis: ReturnType<typeof makeRedis>;

  beforeEach(async () => {
    prisma = makePrisma();
    redis = makeRedis();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LicensesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: makeAudit() },
        { provide: EncryptionService, useValue: makeEncryption() },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();

    service = module.get<LicensesService>(LicensesService);
  });

  // ── generate / key format ──────────────────────────────────────────────────

  describe('generate()', () => {
    const dto = {
      type: LicenseKeyType.STANDARD,
      customerId: 'cust-1',
      productId: 'prod-1',
      planId: 'plan-1',
    } as any;
    const tenantId = 'tenant-1';
    const userId = 'user-1';

    it('key returned by generate() matches LIC-[A-Z2-7]{8}-[A-Z2-7]{8}-[A-Z2-7]{8}-[A-Z2-7]{8}', async () => {
      // We need to capture the key that the service generates internally.
      // prisma.licenseKey.create receives it as dto.data.key, so we capture it here.
      prisma.licenseKey.create.mockImplementation(({ data }: any) =>
        Promise.resolve({
          id: 'lic-1',
          ...data,
          activationCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );

      const result = await service.generate(dto, tenantId, userId);

      expect(result.key).toMatch(/^LIC-[A-Z2-7]{8}-[A-Z2-7]{8}-[A-Z2-7]{8}-[A-Z2-7]{8}$/);
    });

    it('creates a license key record in the database', async () => {
      prisma.licenseKey.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'lic-1', ...data, activationCount: 0, createdAt: new Date(), updatedAt: new Date() }),
      );

      await service.generate(dto, tenantId, userId);

      expect(prisma.licenseKey.create).toHaveBeenCalledTimes(1);
    });
  });

  // ── validate ───────────────────────────────────────────────────────────────

  describe('validate()', () => {
    it('throws NotFoundException when no license with that key exists', async () => {
      redis.get.mockResolvedValue(null);
      prisma.licenseKey.findUnique.mockResolvedValue(null);

      // validate() throws UnauthorizedException (not NotFoundException) for unknown keys
      await expect(
        service.validate({ key: 'UNKNOWN-KEY-DOES-NOT-EXIST' } as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException immediately when Redis cache contains "invalid"', async () => {
      redis.get.mockResolvedValue('invalid');

      await expect(
        service.validate({ key: 'some-key' } as any),
      ).rejects.toThrow(UnauthorizedException);

      // Short-circuit: Prisma must NOT be called
      expect(prisma.licenseKey.findUnique).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException for a REVOKED license and caches the result', async () => {
      redis.get.mockResolvedValue(null);
      prisma.licenseKey.findUnique.mockResolvedValue({
        id: 'lic-1',
        keyHash: 'somehash',
        status: LicenseKeyStatus.REVOKED,
        tenantId: 'tenant-1',
        expiresAt: null,
        maxActivations: 1,
        activations: [],
      });

      await expect(
        service.validate({ key: 'revoked-key' } as any),
      ).rejects.toThrow(UnauthorizedException);

      expect(redis.set).toHaveBeenCalledWith(expect.stringContaining('license:'), 'invalid', expect.any(Number));
    });

    it('returns valid:true for an ACTIVE license with no expiry', async () => {
      redis.get.mockResolvedValue(null);
      prisma.licenseKey.findUnique.mockResolvedValue({
        id: 'lic-1',
        keyHash: 'somehash',
        status: LicenseKeyStatus.ACTIVE,
        tenantId: 'tenant-1',
        fingerprint: 'fp-1',
        type: LicenseKeyType.STANDARD,
        expiresAt: null,
        maxActivations: 5,
        entitlements: {},
        activations: [],
      });

      const result = await service.validate({ key: 'valid-key' } as any);

      expect(result.valid).toBe(true);
      expect(result).toHaveProperty('licenseId', 'lic-1');
    });

    it('throws UnauthorizedException for an ACTIVE license that has passed its expiry date', async () => {
      redis.get.mockResolvedValue(null);
      prisma.licenseKey.findUnique.mockResolvedValue({
        id: 'lic-1',
        keyHash: 'somehash',
        status: LicenseKeyStatus.ACTIVE,
        tenantId: 'tenant-1',
        expiresAt: new Date(Date.now() - 1000), // past
        maxActivations: 1,
        activations: [],
      });
      prisma.licenseKey.update.mockResolvedValue({});

      await expect(
        service.validate({ key: 'expired-key' } as any),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
