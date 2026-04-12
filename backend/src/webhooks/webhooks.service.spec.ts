import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { WebhookEventType } from '@prisma/client';

import { WebhooksService, CreateWebhookDto } from './webhooks.service';
import { PrismaService } from '../prisma/prisma.service';
import { RabbitMqService } from '../queue/rabbitmq.service';

// ── mock factories ─────────────────────────────────────────────────────────────

function makePrisma() {
  return {
    webhookEndpoint: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    webhookDelivery: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };
}

function makeRabbitmq() {
  return { publish: jest.fn().mockResolvedValue(undefined) };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('WebhooksService', () => {
  let service: WebhooksService;
  let prisma: ReturnType<typeof makePrisma>;

  beforeEach(async () => {
    prisma = makePrisma();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        { provide: PrismaService, useValue: prisma },
        { provide: RabbitMqService, useValue: makeRabbitmq() },
      ],
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
  });

  // ── create ─────────────────────────────────────────────────────────────────

  describe('create()', () => {
    const dto: CreateWebhookDto = {
      url: 'https://example.com/hook',
      events: [WebhookEventType.CUSTOMER_CREATED],
      description: 'My webhook',
    };
    const tenantId = 'tenant-1';

    it('generates a secret and includes it in the record created in the database', async () => {
      prisma.webhookEndpoint.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'wh-1', ...data, isActive: true, createdAt: new Date() }),
      );

      await service.create(dto, tenantId);

      const createCall = prisma.webhookEndpoint.create.mock.calls[0][0];
      expect(createCall.data.secret).toBeDefined();
      expect(typeof createCall.data.secret).toBe('string');
      // 32 random bytes → 64 hex chars
      expect(createCall.data.secret).toMatch(/^[0-9a-f]{64}$/);
    });

    it('stores the tenantId on the record', async () => {
      prisma.webhookEndpoint.create.mockResolvedValue({ id: 'wh-1' });

      await service.create(dto, tenantId);

      const createCall = prisma.webhookEndpoint.create.mock.calls[0][0];
      expect(createCall.data.tenantId).toBe(tenantId);
    });

    it('two calls produce different secrets (non-deterministic)', async () => {
      prisma.webhookEndpoint.create.mockImplementation(({ data }: any) =>
        Promise.resolve({ id: 'wh-x', ...data }),
      );

      await service.create(dto, tenantId);
      await service.create(dto, tenantId);

      const secret1 = prisma.webhookEndpoint.create.mock.calls[0][0].data.secret;
      const secret2 = prisma.webhookEndpoint.create.mock.calls[1][0].data.secret;
      expect(secret1).not.toBe(secret2);
    });
  });

  // ── findAll ────────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('queries only the specified tenant\'s endpoints', async () => {
      const tenantId = 'tenant-2';
      prisma.webhookEndpoint.findMany.mockResolvedValue([]);

      await service.findAll(tenantId);

      expect(prisma.webhookEndpoint.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId } }),
      );
    });

    it('excludes the secret field from the select projection', async () => {
      const tenantId = 'tenant-2';
      prisma.webhookEndpoint.findMany.mockResolvedValue([]);

      await service.findAll(tenantId);

      const callArg = prisma.webhookEndpoint.findMany.mock.calls[0][0];
      // The select object must not include secret
      expect(callArg.select).toBeDefined();
      expect(callArg.select).not.toHaveProperty('secret');
    });

    it('returns the list from Prisma unchanged', async () => {
      const rows = [
        { id: 'wh-1', url: 'https://a.com/hook', events: [], isActive: true, description: null, createdAt: new Date() },
      ];
      prisma.webhookEndpoint.findMany.mockResolvedValue(rows);

      const result = await service.findAll('tenant-2');

      expect(result).toEqual(rows);
    });
  });

  // ── update ─────────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('throws NotFoundException when the endpoint does not belong to the tenant', async () => {
      prisma.webhookEndpoint.findFirst.mockResolvedValue(null);

      await expect(
        service.update('wh-999', { url: 'https://new.com/hook' }, 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('calls webhookEndpoint.update when the endpoint exists', async () => {
      const existing = { id: 'wh-1', tenantId: 'tenant-1', url: 'https://old.com/hook' };
      prisma.webhookEndpoint.findFirst.mockResolvedValue(existing);
      prisma.webhookEndpoint.update.mockResolvedValue({ ...existing, url: 'https://new.com/hook' });

      await service.update('wh-1', { url: 'https://new.com/hook' }, 'tenant-1');

      expect(prisma.webhookEndpoint.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'wh-1' } }),
      );
    });
  });

  // ── remove ─────────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('throws NotFoundException when the endpoint does not belong to the tenant', async () => {
      prisma.webhookEndpoint.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('wh-999', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('deletes the endpoint when it exists', async () => {
      const existing = { id: 'wh-1', tenantId: 'tenant-1' };
      prisma.webhookEndpoint.findFirst.mockResolvedValue(existing);
      prisma.webhookEndpoint.delete.mockResolvedValue(existing);

      await service.remove('wh-1', 'tenant-1');

      expect(prisma.webhookEndpoint.delete).toHaveBeenCalledWith({ where: { id: 'wh-1' } });
    });

    it('does not call delete when the guard lookup returns null', async () => {
      prisma.webhookEndpoint.findFirst.mockResolvedValue(null);

      await service.remove('wh-999', 'tenant-1').catch(() => {});

      expect(prisma.webhookEndpoint.delete).not.toHaveBeenCalled();
    });
  });
});
