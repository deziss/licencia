import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuditAction, PlatformRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { AuthService } from 'auth/auth.service';
import { PrismaService } from 'prisma/prisma.service';
import { AuditService } from 'common/services/audit.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    tenantMember: {
      findFirst: jest.fn(),
    },
    apiKey: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
}

function makeAudit() {
  return { log: jest.fn().mockResolvedValue(undefined) };
}

function makeJwt() {
  return { sign: jest.fn().mockReturnValue('signed.jwt.token') };
}

function makeConfig() {
  return {
    get: jest.fn().mockImplementation((key: string) => {
      const map: Record<string, string> = {
        'auth.jwtSecret': 'test-secret',
        'auth.jwtExpiration': '15m',
        'auth.jwtRefreshExpiration': '7d',
      };
      return map[key];
    }),
  };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;
  let prisma: ReturnType<typeof makePrisma>;
  let auditService: ReturnType<typeof makeAudit>;

  beforeEach(async () => {
    prisma = makePrisma();
    auditService = makeAudit();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: makeJwt() },
        { provide: ConfigService, useValue: makeConfig() },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // ── register ────────────────────────────────────────────────────────────────

  describe('register()', () => {
    const dto = { email: 'alice@example.com', password: 'Pa$$w0rd!', displayName: 'Alice' };

    it('throws ConflictException when the email is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-user' });
      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('hashes the password before persisting (never stores raw password)', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const fakeUser = {
        id: 'user-1',
        email: dto.email,
        displayName: dto.displayName,
        role: PlatformRole.CUSTOMER,
        passwordHash: 'irrelevant-here',
      };
      prisma.user.create.mockResolvedValue(fakeUser);
      prisma.refreshToken.create.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);

      await service.register(dto);

      const createCall = prisma.user.create.mock.calls[0][0];
      const storedHash: string = createCall.data.passwordHash;

      // The stored value must be a bcrypt hash, not the raw password
      expect(storedHash).not.toBe(dto.password);
      const matches = await bcrypt.compare(dto.password, storedHash);
      expect(matches).toBe(true);
    });

    it('creates the user with CUSTOMER role', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const fakeUser = { id: 'user-1', email: dto.email, displayName: dto.displayName, role: PlatformRole.CUSTOMER, passwordHash: 'h' };
      prisma.user.create.mockResolvedValue(fakeUser);
      prisma.refreshToken.create.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);

      await service.register(dto);

      const createCall = prisma.user.create.mock.calls[0][0];
      expect(createCall.data.role).toBe(PlatformRole.CUSTOMER);
    });

    it('returns tokens and user object without passwordHash', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const fakeUser = { id: 'user-1', email: dto.email, displayName: dto.displayName, role: PlatformRole.CUSTOMER, passwordHash: 'hashed' };
      prisma.user.create.mockResolvedValue(fakeUser);
      prisma.refreshToken.create.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);

      const result = await service.register(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('logs an audit CREATE event after successful registration', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const fakeUser = { id: 'user-1', email: dto.email, displayName: dto.displayName, role: PlatformRole.CUSTOMER, passwordHash: 'h' };
      prisma.user.create.mockResolvedValue(fakeUser);
      prisma.refreshToken.create.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);

      await service.register(dto);

      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.CREATE, resource: 'user' }),
      );
    });
  });

  // ── login ───────────────────────────────────────────────────────────────────

  describe('login()', () => {
    const dto = { email: 'alice@example.com', password: 'correct-password' };

    it('throws UnauthorizedException when user is not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when the password is wrong', async () => {
      const hash = await bcrypt.hash('correct-password', 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.CUSTOMER,
      });

      await expect(service.login({ ...dto, password: 'wrong-password' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('logs a failed login audit event on bad password', async () => {
      const hash = await bcrypt.hash('correct-password', 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.CUSTOMER,
      });

      await service.login({ ...dto, password: 'wrong-password' }).catch(() => {});

      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.LOGIN, metadata: { success: false } }),
      );
    });

    it('throws UnauthorizedException when account is not ACTIVE', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        passwordHash: hash,
        status: 'SUSPENDED',
        role: PlatformRole.CUSTOMER,
      });

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('returns tokens on successful login', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        displayName: 'Alice',
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.CUSTOMER,
      });
      prisma.user.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login(dto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.tokenType).toBe('Bearer');
    });

    it('includes tenantId in the response user object when the user has a tenant membership', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        displayName: 'Alice',
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.TENANT_ADMIN,
      });
      prisma.user.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue({ tenantId: 'tenant-abc' });
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login(dto);

      expect(result.user.tenantId).toBe('tenant-abc');
    });

    it('includes tenantId in the JWT payload when the user has a tenant membership', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      const fakeUser = {
        id: 'user-1',
        email: dto.email,
        displayName: 'Alice',
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.TENANT_ADMIN,
      };
      prisma.user.findUnique.mockResolvedValue(fakeUser);
      prisma.user.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue({ tenantId: 'tenant-abc' });
      prisma.refreshToken.create.mockResolvedValue({});

      // We need a real JwtService instance to inspect the signed payload
      const jwtService = new JwtService({});
      const signSpy = jest.spyOn(jwtService, 'sign');

      // Re-build the module with the real spied JwtService
      const m = await Test.createTestingModule({
        providers: [
          AuthService,
          { provide: PrismaService, useValue: prisma },
          { provide: JwtService, useValue: jwtService },
          { provide: ConfigService, useValue: makeConfig() },
          { provide: AuditService, useValue: makeAudit() },
        ],
      }).compile();
      const svc2 = m.get<AuthService>(AuthService);

      await svc2.login(dto);

      expect(signSpy).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 'tenant-abc' }),
        expect.any(Object),
      );
    });

    it('sets tenantId to undefined in the response user object when user has no tenant', async () => {
      const hash = await bcrypt.hash(dto.password, 12);
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        email: dto.email,
        displayName: 'Alice',
        passwordHash: hash,
        status: 'ACTIVE',
        role: PlatformRole.CUSTOMER,
      });
      prisma.user.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null); // no membership
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.login(dto);

      // tenantId key must be present (undefined) so the frontend can check it
      expect(result.user).toHaveProperty('tenantId');
      expect(result.user.tenantId).toBeUndefined();
    });
  });

  // ── refreshToken ────────────────────────────────────────────────────────────

  describe('refreshToken()', () => {
    it('throws UnauthorizedException when token hash is not found', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);
      await expect(service.refreshToken('unknown-raw-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when token has been revoked', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        user: { id: 'user-1', email: 'a@b.com', displayName: 'A', role: PlatformRole.CUSTOMER },
      });

      await expect(service.refreshToken('some-token')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when token has expired', async () => {
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() - 1000), // in the past
        user: { id: 'user-1', email: 'a@b.com', displayName: 'A', role: PlatformRole.CUSTOMER },
      });

      await expect(service.refreshToken('some-token')).rejects.toThrow(UnauthorizedException);
    });

    it('rotates the token and returns new tokens on success', async () => {
      const user = { id: 'user-1', email: 'a@b.com', displayName: 'Alice', role: PlatformRole.CUSTOMER };
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
        user,
      });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.refreshToken('valid-raw-token');

      // Old token should be revoked
      expect(prisma.refreshToken.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'rt-1' }, data: { revokedAt: expect.any(Date) } }),
      );
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('includes tenantId in the response user object on a successful refresh', async () => {
      const user = { id: 'user-1', email: 'a@b.com', displayName: 'Alice', role: PlatformRole.TENANT_ADMIN };
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
        user,
      });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue({ tenantId: 'tenant-xyz' });
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.refreshToken('valid-raw-token');

      expect(result.user.tenantId).toBe('tenant-xyz');
    });

    it('sets tenantId to undefined in refresh response when user has no tenant membership', async () => {
      const user = { id: 'user-1', email: 'a@b.com', displayName: 'Alice', role: PlatformRole.CUSTOMER };
      prisma.refreshToken.findUnique.mockResolvedValue({
        id: 'rt-1',
        userId: 'user-1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
        user,
      });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.tenantMember.findFirst.mockResolvedValue(null);
      prisma.refreshToken.create.mockResolvedValue({});

      const result = await service.refreshToken('valid-raw-token');

      expect(result.user).toHaveProperty('tenantId');
      expect(result.user.tenantId).toBeUndefined();
    });
  });

  // ── createApiKey ────────────────────────────────────────────────────────────

  describe('createApiKey()', () => {
    const userId = 'user-1';
    const tenantId = 'tenant-1';
    const dto = { name: 'My Key', scopes: ['*'], rateLimit: 1000, rateLimitWindow: 3600 };

    it('returns the raw key only once and it starts with "lic_"', async () => {
      prisma.apiKey.create.mockResolvedValue({
        id: 'key-1',
        name: dto.name,
        keyPrefix: 'lic_live_test',
        scopes: dto.scopes,
        rateLimit: dto.rateLimit,
        rateLimitWindow: dto.rateLimitWindow,
        createdAt: new Date(),
      });

      const result = await service.createApiKey(dto, userId, tenantId);

      expect(result.key).toMatch(/^lic_live_[a-f0-9]+$/);
    });

    it('stores a hash (not the raw key) in the database', async () => {
      prisma.apiKey.create.mockResolvedValue({
        id: 'key-1',
        name: dto.name,
        keyPrefix: 'lic_live_test',
        scopes: dto.scopes,
        rateLimit: dto.rateLimit,
        rateLimitWindow: dto.rateLimitWindow,
        createdAt: new Date(),
      });

      const result = await service.createApiKey(dto, userId, tenantId);

      const createCall = prisma.apiKey.create.mock.calls[0][0];
      // keyHash must be a bcrypt hash of the raw key
      const isMatch = await bcrypt.compare(result.key, createCall.data.keyHash);
      expect(isMatch).toBe(true);
      // Raw key must NOT be stored directly
      expect(createCall.data.keyHash).not.toBe(result.key);
    });

    it('logs an audit CREATE event for api_key', async () => {
      prisma.apiKey.create.mockResolvedValue({
        id: 'key-1',
        name: dto.name,
        keyPrefix: 'lic_live_test',
        scopes: dto.scopes,
        rateLimit: dto.rateLimit,
        rateLimitWindow: dto.rateLimitWindow,
        createdAt: new Date(),
      });

      await service.createApiKey(dto, userId, tenantId);

      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: AuditAction.CREATE, resource: 'api_key' }),
      );
    });
  });
});
