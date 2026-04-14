import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { EncryptionService } from '../common/services/encryption.service';
import { EmailService } from '../common/services/email.service';
import { AuditAction, PlatformRole, SubscriptionStatus } from '@prisma/client';
import { CreateTenantDto, UpdateTenantDto, InviteMemberDto, CreateInviteDto, AcceptInviteDto } from './dto/tenant.dto';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';

const PLATFORM_TENANT_SLUG = 'licencia-platform';
const PLATFORM_FREE_PLAN_SLUG = 'free';

@Injectable()
export class TenantsService {
  private readonly logger = new (require('@nestjs/common').Logger)(TenantsService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private encryption: EncryptionService,
    private email: EmailService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  /**
   * Subscribe the new tenant to the Free platform plan — i.e. register them
   * as a customer of Licencia. Silently skips if the platform tenant hasn't
   * been seeded yet (so signup doesn't fail on fresh installs).
   */
  private async bootstrapPlatformSubscription(tenant: { id: string; name: string; billingEmail: string | null }, ownerEmail: string) {
    const platformTenant = await this.prisma.tenant.findUnique({
      where: { slug: PLATFORM_TENANT_SLUG },
    });
    if (!platformTenant) {
      this.logger.warn('Platform tenant not seeded — skipping platform subscription bootstrap. Run `npm run db:seed`.');
      return;
    }

    const freePlan = await this.prisma.plan.findFirst({
      where: { tenantId: platformTenant.id, slug: PLATFORM_FREE_PLAN_SLUG },
      include: { priceComponents: true },
    });
    if (!freePlan) {
      this.logger.warn('Free platform plan not found — skipping platform subscription bootstrap.');
      return;
    }

    // Customer record at the platform tenant (= this new tenant, as a customer of Licencia)
    const customer = await this.prisma.customer.create({
      data: {
        tenantId: platformTenant.id,
        email: tenant.billingEmail || ownerEmail,
        name: tenant.name,
        externalId: tenant.id,
      },
    });

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    const subscription = await this.prisma.subscription.create({
      data: {
        tenantId: platformTenant.id,
        customerId: customer.id,
        planId: freePlan.id,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        items: {
          create: freePlan.priceComponents.map((pc) => ({
            priceComponentId: pc.id,
            quantity: 1,
          })),
        },
      },
    });

    await this.prisma.tenant.update({
      where: { id: tenant.id },
      data: { platformSubscriptionId: subscription.id },
    });
  }

  async create(dto: CreateTenantDto, userId: string) {
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) throw new ConflictException('Slug already taken');

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        billingEmail: dto.billingEmail,
        billingCountry: dto.billingCountry,
        members: {
          create: { userId, role: PlatformRole.TENANT_ADMIN },
        },
      },
      include: { members: true },
    });

    // Promote user's platform role from CUSTOMER → TENANT_ADMIN
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { role: PlatformRole.TENANT_ADMIN },
    });

    // Generate Ed25519 signing keypair for this tenant
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }) as string;
    const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;

    await this.prisma.tenantSigningKey.create({
      data: {
        tenantId: tenant.id,
        version: 1,
        publicKeyPem,
        encryptedPrivateKey: this.encryption.encrypt(privateKeyPem),
      },
    });

    await this.audit.log({
      userId,
      tenantId: tenant.id,
      action: AuditAction.CREATE,
      resource: 'tenant',
      resourceId: tenant.id,
    });

    // Subscribe the new tenant to the Free platform plan (they are now a customer of Licencia).
    // Any failure here is logged but non-fatal — signup should still succeed.
    try {
      await this.bootstrapPlatformSubscription(tenant, user.email);
    } catch (err: any) {
      this.logger.error(`Failed to bootstrap platform subscription for tenant ${tenant.id}: ${err.message}`);
    }

    // Issue fresh tokens with tenantId so the frontend doesn't need a separate refresh
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: tenant.id,
    };
    const accessToken = this.jwt.sign(payload, {
      secret: this.config.get<string>('auth.jwtSecret'),
      expiresIn: (this.config.get<string>('auth.jwtExpiration') || '15m') as any,
    });

    const refreshTokenRaw = crypto.randomBytes(48).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
    const refreshDays = parseInt((this.config.get<string>('auth.jwtRefreshExpiration') || '7d').replace('d', ''), 10) || 7;
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + refreshDays);

    await this.prisma.refreshToken.create({
      data: { tokenHash: refreshTokenHash, userId: user.id, expiresAt: refreshExpiresAt },
    });

    return {
      tenant,
      accessToken,
      refreshToken: refreshTokenRaw,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        tenantId: tenant.id,
      },
    };
  }

  async findAll(params?: { page?: number; limit?: number; search?: string }) {
    const take = Math.min(Math.max(params?.limit ?? 20, 1), 100);
    const skip = (Math.max(params?.page ?? 1, 1) - 1) * take;
    const search = params?.search?.trim();

    const where = {
      isPlatform: false,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { slug: { contains: search, mode: 'insensitive' as const } },
              { billingEmail: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        select: { id: true, name: true, slug: true, status: true, billingEmail: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.tenant.count({ where }),
    ]);

    return { data, total, page: params?.page ?? 1, limit: take, hasMore: skip + take < total };
  }

  async findOne(id: string, tenantId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { id, ...(id !== tenantId ? {} : {}) },
      include: { members: { include: { user: { select: { id: true, email: true, displayName: true } } } } },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async update(id: string, dto: UpdateTenantDto, userId: string) {
    await this.prisma.tenant.update({ where: { id }, data: dto });
    await this.audit.log({
      userId,
      tenantId: id,
      action: AuditAction.UPDATE,
      resource: 'tenant',
      resourceId: id,
      metadata: { fields: Object.keys(dto) },
    });
  }

  async addMember(tenantId: string, dto: InviteMemberDto, invitedById: string) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new NotFoundException('User not found');

    const existing = await this.prisma.tenantMember.findUnique({
      where: { userId_tenantId: { userId: user.id, tenantId } },
    });
    if (existing) throw new ConflictException('User already a member');

    return this.prisma.tenantMember.create({
      data: { userId: user.id, tenantId, role: dto.role },
    });
  }

  async removeMember(tenantId: string, memberId: string, requesterId: string) {
    const requester = await this.prisma.tenantMember.findUnique({
      where: { userId_tenantId: { userId: requesterId, tenantId } },
    });
    if (!requester || requester.role !== PlatformRole.TENANT_ADMIN) {
      throw new ForbiddenException('Only tenant admins can remove members');
    }
    await this.prisma.tenantMember.delete({ where: { id: memberId } });
  }

  async listMembers(tenantId: string) {
    return this.prisma.tenantMember.findMany({
      where: { tenantId },
      include: { user: { select: { id: true, email: true, displayName: true, avatar: true } } },
    });
  }

  // ── Invites ───────────────────────────────────────────────────────────────

  async createInvite(tenantId: string, dto: CreateInviteDto, inviterId: string) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const inviter = await this.prisma.user.findUnique({ where: { id: inviterId } });

    // Invalidate any existing pending invite for this email+tenant
    await this.prisma.inviteToken.updateMany({
      where: { tenantId, email: dto.email, usedAt: null },
      data: { usedAt: new Date() },
    });

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const invite = await this.prisma.inviteToken.create({
      data: {
        tenantId,
        email: dto.email,
        role: dto.role ?? PlatformRole.TENANT_MEMBER,
        expiresAt,
      },
    });

    await this.email.sendInvite({
      to: dto.email,
      tenantName: tenant.name,
      inviterName: inviter?.displayName ?? inviter?.email ?? 'A team member',
      role: invite.role,
      token: invite.token,
    });

    return { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt };
  }

  async getInvite(token: string) {
    const invite = await this.prisma.inviteToken.findUnique({
      where: { token },
      include: { tenant: { select: { id: true, name: true, slug: true } } },
    });

    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.usedAt) throw new BadRequestException('Invite already used');
    if (invite.expiresAt < new Date()) throw new BadRequestException('Invite expired');

    return {
      email: invite.email,
      role: invite.role,
      tenant: invite.tenant,
      expiresAt: invite.expiresAt,
    };
  }

  async acceptInvite(token: string, dto: AcceptInviteDto) {
    const invite = await this.prisma.inviteToken.findUnique({
      where: { token },
      include: { tenant: true },
    });

    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.usedAt) throw new BadRequestException('Invite already used');
    if (invite.expiresAt < new Date()) throw new BadRequestException('Invite expired');

    // Find or create the user
    let user = await this.prisma.user.findUnique({ where: { email: invite.email } });

    if (!user) {
      // New user — name + password required
      if (!dto.displayName || !dto.password) {
        throw new BadRequestException('displayName and password are required for new accounts');
      }
      const passwordHash = await bcrypt.hash(dto.password, 12);
      user = await this.prisma.user.create({
        data: {
          email: invite.email,
          passwordHash,
          displayName: dto.displayName,
          role: invite.role,
        },
      });
    } else {
      // Existing user — promote role if invite role is higher
      const hierarchy: Record<PlatformRole, number> = {
        SUPERADMIN: 100, TENANT_ADMIN: 80, TENANT_MEMBER: 60, CUSTOMER: 20,
      };
      if (hierarchy[invite.role] > hierarchy[user.role]) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: { role: invite.role },
        });
        user = { ...user, role: invite.role };
      }
    }

    // Create tenant membership (ignore if already a member)
    await this.prisma.tenantMember.upsert({
      where: { userId_tenantId: { userId: user.id, tenantId: invite.tenantId } },
      create: { userId: user.id, tenantId: invite.tenantId, role: invite.role },
      update: { role: invite.role },
    });

    // Mark invite as used
    await this.prisma.inviteToken.update({
      where: { id: invite.id },
      data: { usedAt: new Date() },
    });

    await this.audit.log({
      userId: user.id,
      tenantId: invite.tenantId,
      action: AuditAction.CREATE,
      resource: 'tenant_member',
      resourceId: user.id,
      metadata: { via: 'invite', role: invite.role },
    });

    // Issue JWT with tenant context
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: invite.tenantId,
    };
    const accessToken = this.jwt.sign(payload, {
      secret: this.config.get<string>('auth.jwtSecret'),
      expiresIn: (this.config.get<string>('auth.jwtExpiration') || '15m') as any,
    });

    const refreshTokenRaw = crypto.randomBytes(48).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(refreshTokenRaw).digest('hex');
    const refreshDays = parseInt((this.config.get<string>('auth.jwtRefreshExpiration') || '7d').replace('d', ''), 10) || 7;
    const refreshExpiresAt = new Date();
    refreshExpiresAt.setDate(refreshExpiresAt.getDate() + refreshDays);

    await this.prisma.refreshToken.create({
      data: { tokenHash: refreshTokenHash, userId: user.id, expiresAt: refreshExpiresAt },
    });

    return {
      accessToken,
      refreshToken: refreshTokenRaw,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        tenantId: invite.tenantId,
      },
    };
  }
}
