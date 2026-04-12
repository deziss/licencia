import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { EncryptionService } from '../common/services/encryption.service';
import { AuditAction, PlatformRole } from '@prisma/client';
import { CreateTenantDto, UpdateTenantDto, InviteMemberDto } from './dto/tenant.dto';
import * as crypto from 'crypto';

@Injectable()
export class TenantsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private encryption: EncryptionService,
  ) {}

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

    return tenant;
  }

  async findAll() {
    return this.prisma.tenant.findMany({
      select: { id: true, name: true, slug: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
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
}
