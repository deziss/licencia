import {
  Injectable, NotFoundException, BadRequestException, UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { EncryptionService } from '../common/services/encryption.service';
import { RedisService } from '../common/services/redis.service';
import { AuditAction, LicenseKeyStatus, LicenseKeyType } from '@prisma/client';
import { GenerateLicenseDto, ValidateLicenseDto, DeactivateLicenseDto, RevokeLicenseDto } from './dto/license.dto';
import * as crypto from 'crypto';
import { LICENSE_ISSUER } from '../common/constants/app.constants';

@Injectable()
export class LicensesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private encryption: EncryptionService,
    private redis: RedisService,
  ) {}

  async generate(dto: GenerateLicenseDto, tenantId: string, userId: string) {
    const key = this.generateKeyString();
    const keyHash = crypto.createHash('sha256').update(key).digest('hex');
    const fingerprint = keyHash.substring(0, 16);

    let signedPayload: string | undefined;
    if (dto.type === LicenseKeyType.OFFLINE || dto.type === LicenseKeyType.PERPETUAL) {
      signedPayload = await this.buildSignedPayload(tenantId, dto, keyHash);
    }

    const licenseKey = await this.prisma.licenseKey.create({
      data: {
        tenantId,
        customerId: dto.customerId,
        key,
        keyHash,
        fingerprint,
        signedPayload,
        type: dto.type,
        maxActivations: dto.maxActivations ?? 1,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        productId: dto.productId,
        planId: dto.planId,
        subscriptionId: dto.subscriptionId,
        entitlements: dto.entitlements,
        metadata: dto.metadata,
        checkInInterval: dto.checkInInterval,
        onlineGracePeriod: dto.onlineGracePeriod,
        isCommunity: dto.isCommunity,
      },
    });

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.LICENSE_VALIDATE,
      resource: 'license_key',
      resourceId: licenseKey.id,
      metadata: { event: 'generated', type: dto.type },
    });

    const keyPrefix = key.substring(0, 12); // e.g. "LIC-ABCDEFGH"
    return { ...licenseKey, key, keyPrefix }; // key shown once at creation
  }

  async findAll(tenantId: string, customerId?: string) {
    const rows = await this.prisma.licenseKey.findMany({
      where: { tenantId, ...(customerId ? { customerId } : {}) },
      select: {
        id: true, key: true, fingerprint: true, type: true, status: true,
        maxActivations: true, activationCount: true,
        validFrom: true, expiresAt: true, productId: true,
        customer: { select: { id: true, email: true, name: true } },
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    // Return first 12 chars of key as keyPrefix; never expose the full key
    return rows.map(({ key, ...rest }) => ({
      ...rest,
      keyPrefix: key.substring(0, 12),
    }));
  }

  async findOne(id: string, tenantId: string) {
    const lic = await this.prisma.licenseKey.findFirst({
      where: { id, tenantId },
      include: {
        activations: true,
        customer: true,
      },
    });
    if (!lic) throw new NotFoundException('License key not found');
    // Tenant admins viewing their own license get the full key + prefix.
    return { ...lic, keyPrefix: lic.key.substring(0, 12) };
  }

  async validate(dto: ValidateLicenseDto, tenantId?: string) {
    const keyHash = crypto.createHash('sha256').update(dto.key).digest('hex');

    // Check Redis cache for revoked/expired (fast reject)
    const cached = await this.redis.get(`license:${keyHash}`);
    if (cached === 'invalid') {
      throw new UnauthorizedException('License key is invalid or revoked');
    }

    const lic = await this.prisma.licenseKey.findUnique({
      where: { keyHash },
      include: { activations: true },
    });

    if (!lic) throw new UnauthorizedException('Invalid license key');
    if (lic.status !== LicenseKeyStatus.ACTIVE) {
      await this.redis.set(`license:${keyHash}`, 'invalid', 3600);
      throw new UnauthorizedException(`License is ${lic.status.toLowerCase()}`);
    }

    // Community bypass for localhost
    if (lic.isCommunity && (dto.hardwareId === 'localhost' || dto.hardwareId === '127.0.0.1')) {
      // Community licenses on localhost don't count towards activations
      return {
        valid: true,
        licenseId: lic.id,
        type: lic.type,
        isCommunity: true,
        entitlements: lic.entitlements,
        leaseToken: 'community_bypass',
      };
    }

    if (lic.expiresAt && lic.expiresAt < new Date()) {
      await this.prisma.licenseKey.update({
        where: { id: lic.id },
        data: { status: LicenseKeyStatus.EXPIRED },
      });
      throw new UnauthorizedException('License has expired');
    }

    if (!dto.hardwareId) {
      throw new BadRequestException('hardwareId is required for activation');
    }
    const hardwareId = dto.hardwareId;

    // Handle activation
    let activation = lic.activations.find(
      (a) => a.hardwareId === hardwareId && !a.deactivatedAt,
    );

    if (!activation) {
      const activeCount = lic.activations.filter((a) => !a.deactivatedAt).length;
      if (activeCount >= lic.maxActivations) {
        throw new BadRequestException(
          `Max activations (${lic.maxActivations}) reached. Please deactivate another machine or reactivate this license.`,
        );
      }

      activation = await this.prisma.$transaction(async (tx) => {
        const act = await tx.licenseActivation.upsert({
          where: {
            licenseKeyId_hardwareId: {
              licenseKeyId: lic.id,
              hardwareId,
            },
          },
          create: {
            licenseKeyId: lic.id,
            hardwareId,
            macAddress: dto.macAddress,
            deviceName: dto.deviceName,
            os: dto.os,
            appVersion: dto.appVersion,
          },
          update: {
            deactivatedAt: null,
            activatedAt: new Date(),
            lastSeenAt: new Date(),
            macAddress: dto.macAddress,
            deviceName: dto.deviceName,
            os: dto.os,
            appVersion: dto.appVersion,
          },
        });
        await tx.licenseKey.update({
          where: { id: lic.id },
          data: { activationCount: { increment: 1 } },
        });
        return act;
      });

      await this.audit.log({
        tenantId: lic.tenantId,
        action: AuditAction.LICENSE_ACTIVATE,
        resource: 'license_key',
        resourceId: lic.id,
        metadata: { hardwareId, macAddress: dto.macAddress },
      });
    } else {
      // Update heartbeat
      activation = await this.prisma.licenseActivation.update({
        where: { id: activation.id },
        data: { lastSeenAt: new Date(), appVersion: dto.appVersion, macAddress: dto.macAddress },
      });
    }

    // Issue a signed lease token
    const leaseExpiresAt = new Date();
    leaseExpiresAt.setHours(leaseExpiresAt.getHours() + (lic.checkInInterval || 24));

    const leaseToken = await this.issueLease(lic, activation, leaseExpiresAt);

    await this.prisma.licenseActivation.update({
      where: { id: activation.id },
      data: { leaseToken, leaseExpiresAt },
    });

    return {
      valid: true,
      licenseId: lic.id,
      fingerprint: lic.fingerprint,
      type: lic.type,
      expiresAt: lic.expiresAt,
      entitlements: lic.entitlements,
      leaseToken,
      leaseExpiresAt,
      checkInInterval: lic.checkInInterval || 24,
      onlineGracePeriod: lic.onlineGracePeriod || 168,
    };
  }

  async reactivate(dto: ValidateLicenseDto) {
    const keyHash = crypto.createHash('sha256').update(dto.key).digest('hex');
    const lic = await this.prisma.licenseKey.findUnique({
      where: { keyHash },
      include: { activations: true },
    });

    if (!lic) throw new UnauthorizedException('Invalid license key');
    if (lic.status !== LicenseKeyStatus.ACTIVE) throw new UnauthorizedException('License not active');

    // To reactivate, we deactivate ALL current activations and start fresh on this machine
    // Alternatively, we could just deactivate the oldest one. 
    // For "Unbreakable" security, we prefer explicit deactivation, but here we allow a "Move".
    
    await this.prisma.$transaction(async (tx) => {
      // Deactivate current activations
      await tx.licenseActivation.updateMany({
        where: { licenseKeyId: lic.id, deactivatedAt: null },
        data: { deactivatedAt: new Date() },
      });

      // Update key
      await tx.licenseKey.update({
        where: { id: lic.id },
        data: { 
          activationCount: 0,
          reactivationCount: { increment: 1 },
        },
      });
    });

    // Now validate on this machine
    return this.validate(dto);
  }

  async deactivate(dto: DeactivateLicenseDto, tenantId?: string) {
    const keyHash = crypto.createHash('sha256').update(dto.key).digest('hex');
    const lic = await this.prisma.licenseKey.findUnique({ where: { keyHash } });
    if (!lic) throw new NotFoundException('License key not found');

    const activation = await this.prisma.licenseActivation.findUnique({
      where: { licenseKeyId_hardwareId: { licenseKeyId: lic.id, hardwareId: dto.hardwareId } },
    });
    if (!activation || activation.deactivatedAt) {
      throw new BadRequestException('Activation not found or already deactivated');
    }

    await this.prisma.$transaction([
      this.prisma.licenseActivation.update({
        where: { licenseKeyId_hardwareId: { licenseKeyId: lic.id, hardwareId: dto.hardwareId } },
        data: { deactivatedAt: new Date() },
      }),
      this.prisma.licenseKey.update({
        where: { id: lic.id },
        data: { activationCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.log({
      tenantId: lic.tenantId,
      action: AuditAction.LICENSE_ACTIVATE,
      resource: 'license_key',
      resourceId: lic.id,
      metadata: { event: 'deactivated', hardwareId: dto.hardwareId },
    });

    return { message: 'Deactivated' };
  }

  async deactivateById(licenseId: string, activationId: string, tenantId: string) {
    const lic = await this.prisma.licenseKey.findFirst({ where: { id: licenseId, tenantId } });
    if (!lic) throw new NotFoundException('License key not found');

    const activation = await this.prisma.licenseActivation.findFirst({
      where: { id: activationId, licenseKeyId: licenseId },
    });
    if (!activation) throw new NotFoundException('Activation not found');
    if (activation.deactivatedAt) throw new BadRequestException('Activation already deactivated');

    await this.prisma.$transaction([
      this.prisma.licenseActivation.update({
        where: { id: activationId },
        data: { deactivatedAt: new Date() },
      }),
      this.prisma.licenseKey.update({
        where: { id: licenseId },
        data: { activationCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.log({
      tenantId: lic.tenantId,
      action: AuditAction.LICENSE_ACTIVATE,
      resource: 'license_key',
      resourceId: licenseId,
      metadata: { event: 'deactivated', activationId },
    });

    return { message: 'Activation removed' };
  }

  async revoke(id: string, dto: RevokeLicenseDto, tenantId: string, userId: string) {
    const lic = await this.prisma.licenseKey.findFirst({ where: { id, tenantId } });
    if (!lic) throw new NotFoundException('License key not found');

    await this.prisma.licenseKey.update({
      where: { id },
      data: {
        status: LicenseKeyStatus.REVOKED,
        revokedAt: new Date(),
        revokeReason: dto.reason,
      },
    });

    // Invalidate cache
    await this.redis.set(`license:${lic.keyHash}`, 'invalid', 86400);

    await this.audit.log({
      userId, tenantId,
      action: AuditAction.LICENSE_REVOKE,
      resource: 'license_key',
      resourceId: id,
      metadata: { reason: dto.reason },
    });
  }

  private generateKeyString(): string {
    const bytes = crypto.randomBytes(20);
    const base32chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += base32chars[bytes[i % 20] % 32];
    }
    return `LIC-${result.substring(0, 8)}-${result.substring(8, 16)}-${result.substring(16, 24)}-${result.substring(24, 32)}`;
  }

  private async issueLease(lic: any, activation: any, expiresAt: Date): Promise<string> {
    const signingKey = await this.prisma.tenantSigningKey.findFirst({
      where: { tenantId: lic.tenantId, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!signingKey) throw new BadRequestException('No signing key configured for tenant');

    const privateKeyPem = this.encryption.decrypt(signingKey.encryptedPrivateKey);
    const privateKey = crypto.createPrivateKey(privateKeyPem);

    const header = Buffer.from(
      JSON.stringify({ alg: 'EdDSA', typ: 'LEA', kid: signingKey.id }),
    ).toString('base64url');

    const payload = Buffer.from(
      JSON.stringify({
        iss: LICENSE_ISSUER,
        sub: lic.id,
        act: activation.id,
        hid: activation.hardwareId,
        mac: activation.macAddress,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(expiresAt.getTime() / 1000),
        ent: lic.entitlements ?? {},
      }),
    ).toString('base64url');

    const toSign = `${header}.${payload}`;
    const signature = crypto.sign(null, Buffer.from(toSign), privateKey).toString('base64url');

    return `${toSign}.${signature}`;
  }

  private async buildSignedPayload(
    tenantId: string,
    dto: GenerateLicenseDto,
    keyHash: string,
  ): Promise<string> {
    const signingKey = await this.prisma.tenantSigningKey.findFirst({
      where: { tenantId, isActive: true },
      orderBy: { version: 'desc' },
    });
    if (!signingKey) throw new BadRequestException('No signing key configured for tenant');

    const privateKeyPem = this.encryption.decrypt(signingKey.encryptedPrivateKey);
    const privateKey = crypto.createPrivateKey(privateKeyPem);

    const header = Buffer.from(
      JSON.stringify({ alg: 'EdDSA', typ: 'LIC', kid: signingKey.id }),
    ).toString('base64url');

    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        iss: LICENSE_ISSUER,
        sub: keyHash.substring(0, 16),
        tid: tenantId,
        iat: now,
        exp: dto.expiresAt ? Math.floor(new Date(dto.expiresAt).getTime() / 1000) : null,
        ent: dto.entitlements ?? {},
        pid: dto.productId,
      }),
    ).toString('base64url');

    const toSign = `${header}.${payload}`;
    const signature = crypto.sign(null, Buffer.from(toSign), privateKey).toString('base64url');

    return `${toSign}.${signature}`;
  }
}
