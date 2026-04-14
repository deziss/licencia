import { Test, TestingModule } from '@nestjs/testing';
import { MachinesService } from './machines.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('MachinesService', () => {
  let service: MachinesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      licenseActivation: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      licenseKey: {
        update: jest.fn(),
      },
      $transaction: jest.fn((promises) => Promise.all(promises)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MachinesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<MachinesService>(MachinesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return activations for a tenant', async () => {
      const mockActivations = [{ id: '1', hardwareId: 'hw1' }];
      prisma.licenseActivation.findMany.mockResolvedValue(mockActivations);

      const result = await service.findAll('tenant-1');
      expect(result).toEqual(mockActivations);
      expect(prisma.licenseActivation.findMany).toHaveBeenCalledWith({
        where: { licenseKey: { tenantId: 'tenant-1' } },
        include: { licenseKey: { select: { id: true, key: true, status: true, customerId: true } } },
        orderBy: { lastSeenAt: 'desc' },
      });
    });
  });

  describe('deactivate', () => {
    it('should deactivate an active machine', async () => {
      const mockMachine = { id: 'm1', licenseKeyId: 'lk1', hardwareId: 'hw1', deactivatedAt: null };
      prisma.licenseActivation.findFirst.mockResolvedValue(mockMachine);

      await service.deactivate('m1', 't1', 'u1');

      expect(prisma.licenseActivation.update).toHaveBeenCalledWith({
        where: { id: 'm1' },
        data: { deactivatedAt: expect.any(Date) },
      });
      expect(prisma.licenseKey.update).toHaveBeenCalledWith({
        where: { id: 'lk1' },
        data: { activationCount: { decrement: 1 } },
      });
    });

    it('should throw BadRequestException if already deactivated', async () => {
      const mockMachine = { id: 'm1', deactivatedAt: new Date() };
      prisma.licenseActivation.findFirst.mockResolvedValue(mockMachine);

      await expect(service.deactivate('m1', 't1', 'u1')).rejects.toThrow(BadRequestException);
    });
  });
});
