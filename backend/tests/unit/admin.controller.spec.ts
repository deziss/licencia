import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AdminController } from 'admin/admin.controller';
import { AdminService } from 'admin/admin.service';

// ── helpers ────────────────────────────────────────────────────────────────────

function makeAdminService() {
  return {
    getPlatformMetrics: jest.fn(),
    listUsers: jest.fn(),
    getUser: jest.fn(),
    getTenantDetail: jest.fn(),
    getTenantStats: jest.fn(),
  };
}

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AdminController', () => {
  let controller: AdminController;
  let svc: ReturnType<typeof makeAdminService>;

  beforeEach(async () => {
    svc = makeAdminService();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: AdminService, useValue: svc }],
    }).compile();

    controller = module.get<AdminController>(AdminController);
  });

  // ── GET /admin/metrics ──────────────────────────────────────────────────────

  describe('getMetrics()', () => {
    it('delegates to AdminService.getPlatformMetrics and returns its result', async () => {
      const metrics = { totalTenants: 5, activeTenants: 4, totalCustomers: 20 };
      svc.getPlatformMetrics.mockResolvedValue(metrics);

      const result = await controller.getMetrics();

      expect(svc.getPlatformMetrics).toHaveBeenCalledTimes(1);
      expect(result).toBe(metrics);
    });
  });

  // ── GET /admin/users ────────────────────────────────────────────────────────

  describe('listUsers()', () => {
    it('passes the query DTO to AdminService.listUsers', async () => {
      const query = { page: 2, limit: 10, role: 'TENANT_ADMIN' as any, search: 'alice' };
      const response = { data: [], total: 0, page: 2, limit: 10, hasMore: false };
      svc.listUsers.mockResolvedValue(response);

      const result = await controller.listUsers(query);

      expect(svc.listUsers).toHaveBeenCalledWith(query);
      expect(result).toBe(response);
    });

    it('works with an empty query object', async () => {
      svc.listUsers.mockResolvedValue({ data: [], total: 0 });

      await controller.listUsers({} as any);

      expect(svc.listUsers).toHaveBeenCalledWith({});
    });
  });

  // ── GET /admin/users/:id ────────────────────────────────────────────────────

  describe('getUser()', () => {
    it('passes the id to AdminService.getUser and returns the result', async () => {
      const user = { id: 'user-1', email: 'alice@example.com' };
      svc.getUser.mockResolvedValue(user);

      const result = await controller.getUser('user-1');

      expect(svc.getUser).toHaveBeenCalledWith('user-1');
      expect(result).toBe(user);
    });
  });

  // ── GET /admin/tenants/:id ──────────────────────────────────────────────────

  describe('getTenantDetail()', () => {
    it('delegates to AdminService.getTenantDetail with the route param id', async () => {
      const detail = {
        id: 'tenant-1', name: 'Acme', slug: 'acme',
        members: [], counts: { customers: 3 }, revenue: 0,
      };
      svc.getTenantDetail.mockResolvedValue(detail);

      const result = await controller.getTenantDetail('tenant-1');

      expect(svc.getTenantDetail).toHaveBeenCalledWith('tenant-1');
      expect(result).toBe(detail);
    });

    it('propagates NotFoundException from the service', async () => {
      svc.getTenantDetail.mockRejectedValue(new NotFoundException('Tenant not found'));

      await expect(controller.getTenantDetail('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ── GET /admin/tenants/:id/stats ────────────────────────────────────────────

  describe('getTenantStats()', () => {
    it('delegates to AdminService.getTenantStats with the route param id', async () => {
      const stats = { tenant: { id: 'tenant-1' }, counts: {}, revenue: 100 };
      svc.getTenantStats.mockResolvedValue(stats);

      const result = await controller.getTenantStats('tenant-1');

      expect(svc.getTenantStats).toHaveBeenCalledWith('tenant-1');
      expect(result).toBe(stats);
    });
  });
});
