import { Test, TestingModule } from '@nestjs/testing';
import { PortalService } from './portal.service';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { LicensesService } from '../licenses/licenses.service';
import { NotFoundException } from '@nestjs/common';

describe('PortalService', () => {
  let service: PortalService;
  let prisma: any;
  let subsService: any;
  let licensesService: any;

  beforeEach(async () => {
    prisma = {
      subscription: {
        findFirst: jest.fn(),
      },
    };
    subsService = {
      findAll: jest.fn(),
      changePlan: jest.fn(),
    };
    licensesService = {
      findAll: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PortalService,
        { provide: PrismaService, useValue: prisma },
        { provide: SubscriptionsService, useValue: subsService },
        { provide: LicensesService, useValue: licensesService },
      ],
    }).compile();

    service = module.get<PortalService>(PortalService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should fetch licenses for a customer', async () => {
    await service.getLicenses('c1', 't1');
    expect(licensesService.findAll).toHaveBeenCalledWith('t1', 'c1');
  });

  it('should fetch subscriptions for a customer', async () => {
    await service.getSubscriptions('c1', 't1');
    expect(subsService.findAll).toHaveBeenCalledWith('t1', 'c1');
  });

  describe('upgradeSubscription', () => {
    it('should upgrade if subscription belongs to customer', async () => {
      prisma.subscription.findFirst.mockResolvedValue({ id: 's1' });
      const dto = { newPlanId: 'p2' };
      
      await service.upgradeSubscription('s1', 'c1', 't1', dto);
      
      expect(subsService.changePlan).toHaveBeenCalledWith('s1', dto, 't1', 'c1');
    });

    it('should throw NotFound if subscription not found for customer', async () => {
      prisma.subscription.findFirst.mockResolvedValue(null);
      await expect(service.upgradeSubscription('s1', 'c1', 't1', { newPlanId: 'p2' }))
        .rejects.toThrow(NotFoundException);
    });
  });
});
