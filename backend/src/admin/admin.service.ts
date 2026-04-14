import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { ListUsersQueryDto } from './dto/admin.dto';
import { Prisma, SubscriptionStatus } from '@prisma/client';

/**
 * Cross-tenant administration. All methods assume the caller is a SUPERADMIN
 * — that check is enforced at the controller level via @Roles(SUPERADMIN).
 */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  // ── Users ─────────────────────────────────────────────────────────────

  async listUsers(dto: ListUsersQueryDto) {
    const page = dto.page ?? 1;
    const limit = Math.min(Math.max(dto.limit ?? 20, 1), 100);
    const skip = (page - 1) * limit;
    const search = dto.search?.trim();

    const where: Prisma.UserWhereInput = {
      ...(dto.role ? { role: dto.role } : {}),
      ...(dto.status ? { status: dto.status } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { displayName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(dto.tenantId
        ? { tenantMembers: { some: { tenantId: dto.tenantId } } }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          displayName: true,
          avatar: true,
          role: true,
          status: true,
          emailVerified: true,
          lastLoginAt: true,
          createdAt: true,
          tenantMembers: {
            select: {
              role: true,
              tenant: { select: { id: true, name: true, slug: true, isPlatform: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    // Strip any membership in the platform tenant from the response — SUPERADMIN
    // sees workspace membership only; platform tenant is an implementation detail.
    const cleaned = data.map((u) => ({
      ...u,
      tenantMembers: u.tenantMembers.filter((m) => !m.tenant?.isPlatform),
    }));

    return { data: cleaned, total, page, limit, hasMore: skip + limit < total };
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        displayName: true,
        avatar: true,
        role: true,
        status: true,
        emailVerified: true,
        lastLoginAt: true,
        timezone: true,
        createdAt: true,
        updatedAt: true,
        tenantMembers: {
          select: {
            id: true,
            role: true,
            joinedAt: true,
            tenant: { select: { id: true, name: true, slug: true, status: true, isPlatform: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return {
      ...user,
      tenantMembers: user.tenantMembers.filter((m) => !m.tenant?.isPlatform),
    };
  }

  // ── Metrics ───────────────────────────────────────────────────────────

  async getPlatformMetrics() {
    const [
      totalTenants,
      activeTenants,
      totalCustomers,
      totalSubscriptions,
      activeSubscriptions,
      invoiceAgg,
      dbOk,
    ] = await Promise.all([
      this.prisma.tenant.count({ where: { isPlatform: false } }),
      this.prisma.tenant.count({ where: { isPlatform: false, status: 'ACTIVE' } }),
      this.prisma.customer.count(),
      this.prisma.subscription.count(),
      this.prisma.subscription.count({
        where: { status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
      }),
      this.prisma.invoice.aggregate({
        _sum: { totalAmount: true, amountPaid: true },
        where: { status: { in: ['PAID', 'OPEN'] } },
      }),
      this.pingDb(),
    ]);

    // MRR: naïve — sum of ACTIVE platform-tenant subscriptions' plan basePrice.
    const platformTenant = await this.prisma.tenant.findFirst({
      where: { isPlatform: true },
      select: { id: true },
    });
    let mrr = 0;
    if (platformTenant) {
      const active = await this.prisma.subscription.findMany({
        where: {
          tenantId: platformTenant.id,
          status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
        },
        include: { plan: { select: { basePrice: true, billingCycle: true } } },
      });
      mrr = active.reduce((sum, s) => {
        const price = Number(s.plan.basePrice);
        const monthly =
          s.plan.billingCycle === 'YEARLY' ? price / 12
          : s.plan.billingCycle === 'QUARTERLY' ? price / 3
          : s.plan.billingCycle === 'MONTHLY' ? price
          : 0;
        return sum + monthly;
      }, 0);
    }

    return {
      totalTenants,
      activeTenants,
      totalCustomers,
      totalSubscriptions,
      activeSubscriptions,
      totalRevenue: Number(invoiceAgg._sum.amountPaid ?? 0),
      mrr,
      health: {
        database: dbOk,
        redis: this.redis.isConnected(),
        rabbitmq: true, // no direct handle; assume up. TODO(licencia/admin): wire RabbitMqService.isConnected()
      },
    };
  }

  async getTenantDetail(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        logoUrl: true,
        primaryColor: true,
        customDomain: true,
        billingEmail: true,
        billingAddress: true,
        billingCity: true,
        billingState: true,
        billingPostcode: true,
        billingCountry: true,
        taxId: true,
        stripeAccountId: true,
        isPlatform: true,
        createdAt: true,
        updatedAt: true,
        members: {
          select: {
            id: true,
            role: true,
            joinedAt: true,
            user: { select: { id: true, email: true, displayName: true, role: true, status: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const [customers, products, plans, subscriptions, activeSubs, licenseKeys, invoices] =
      await Promise.all([
        this.prisma.customer.count({ where: { tenantId } }),
        this.prisma.product.count({ where: { tenantId } }),
        this.prisma.plan.count({ where: { tenantId } }),
        this.prisma.subscription.count({ where: { tenantId } }),
        this.prisma.subscription.count({
          where: {
            tenantId,
            status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
          },
        }),
        this.prisma.licenseKey.count({ where: { tenantId } }),
        this.prisma.invoice.aggregate({
          _sum: { amountPaid: true },
          where: { tenantId, status: 'PAID' },
        }),
      ]);

    return {
      ...tenant,
      counts: {
        customers,
        products,
        plans,
        subscriptions,
        activeSubscriptions: activeSubs,
        licenseKeys,
        members: tenant.members.length,
      },
      revenue: Number(invoices._sum.amountPaid ?? 0),
    };
  }

  async getTenantStats(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        billingEmail: true,
        createdAt: true,
        isPlatform: true,
      },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const [customers, products, plans, subscriptions, activeSubs, licenseKeys, members, invoices] =
      await Promise.all([
        this.prisma.customer.count({ where: { tenantId } }),
        this.prisma.product.count({ where: { tenantId } }),
        this.prisma.plan.count({ where: { tenantId } }),
        this.prisma.subscription.count({ where: { tenantId } }),
        this.prisma.subscription.count({
          where: {
            tenantId,
            status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
          },
        }),
        this.prisma.licenseKey.count({ where: { tenantId } }),
        this.prisma.tenantMember.count({ where: { tenantId } }),
        this.prisma.invoice.aggregate({
          _sum: { amountPaid: true },
          where: { tenantId, status: 'PAID' },
        }),
      ]);

    return {
      tenant,
      counts: {
        customers,
        products,
        plans,
        subscriptions,
        activeSubscriptions: activeSubs,
        licenseKeys,
        members,
      },
      revenue: Number(invoices._sum.amountPaid ?? 0),
    };
  }

  private async pingDb(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (err: any) {
      this.logger.error(`DB health ping failed: ${err.message}`);
      return false;
    }
  }
}
