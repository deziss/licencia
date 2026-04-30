import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { AuditAction, PlatformRole } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { RegisterDto, LoginDto, CreateApiKeyDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private auditService: AuditService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        displayName: dto.displayName,
        role: PlatformRole.CUSTOMER,
      },
    });

    await this.auditService.log({
      userId: user.id,
      action: AuditAction.CREATE,
      resource: 'user',
      resourceId: user.id,
    });

    return this.generateTokens(user);
  }

  async login(dto: LoginDto, ipAddress?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      await this.auditService.log({
        userId: user.id,
        action: AuditAction.LOGIN,
        resource: 'auth',
        metadata: { success: false },
        ipAddress,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.auditService.log({
      userId: user.id,
      action: AuditAction.LOGIN,
      resource: 'auth',
      metadata: { success: true },
      ipAddress,
    });

    // Get tenant context (first tenant membership)
    const membership = await this.prisma.tenantMember.findFirst({
      where: { userId: user.id },
      orderBy: { joinedAt: 'desc' },
    });

    return this.generateTokens(user, membership?.tenantId);
  }

  async refreshToken(refreshTokenRaw: string) {
    const tokenHash = crypto
      .createHash('sha256')
      .update(refreshTokenRaw)
      .digest('hex');

    const token = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!token || token.revokedAt || token.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate: revoke old, issue new
    await this.prisma.refreshToken.update({
      where: { id: token.id },
      data: { revokedAt: new Date() },
    });

    const membership = await this.prisma.tenantMember.findFirst({
      where: { userId: token.userId },
      orderBy: { joinedAt: 'desc' },
    });

    return this.generateTokens(token.user, membership?.tenantId);
  }

  async logout(refreshTokenRaw?: string) {
    if (!refreshTokenRaw) return;
    const tokenHash = crypto
      .createHash('sha256')
      .update(refreshTokenRaw)
      .digest('hex');

    await this.prisma.refreshToken
      .update({
        where: { tokenHash },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  async createApiKey(dto: CreateApiKeyDto, userId: string, tenantId: string) {
    const rawKey = `lic_live_${uuidv4().replace(/-/g, '')}`;
    const keyHash = await argon2.hash(rawKey);
    const keyLookupHash = crypto
      .createHash('sha512')
      .update(rawKey)
      .digest('hex');
    const keyPrefix = rawKey.substring(0, 12);

    const apiKey = await this.prisma.apiKey.create({
      data: {
        name: dto.name,
        keyPrefix,
        keyHash,
        keyLookupHash,
        userId,
        tenantId,
        scopes: dto.scopes || ['*'],
        rateLimit: dto.rateLimit || 1000,
        rateLimitWindow: dto.rateLimitWindow || 3600,
        ...(dto.expiresAt ? { expiresAt: new Date(dto.expiresAt) } : {}),
      },
    });

    await this.auditService.log({
      userId,
      tenantId,
      action: AuditAction.CREATE,
      resource: 'api_key',
      resourceId: apiKey.id,
    });

    // Return the raw key only once
    return {
      id: apiKey.id,
      name: apiKey.name,
      key: rawKey,
      keyPrefix,
      scopes: apiKey.scopes,
      rateLimit: apiKey.rateLimit,
      rateLimitWindow: apiKey.rateLimitWindow,
      createdAt: apiKey.createdAt,
    };
  }

  async listApiKeys(tenantId: string) {
    return this.prisma.apiKey.findMany({
      where: { tenantId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        status: true,
        rateLimit: true,
        expiresAt: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeApiKey(apiKeyId: string, userId: string, tenantId: string) {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id: apiKeyId, tenantId },
    });

    if (!apiKey) {
      throw new BadRequestException('API key not found');
    }

    await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    await this.auditService.log({
      userId,
      tenantId,
      action: AuditAction.DELETE,
      resource: 'api_key',
      resourceId: apiKeyId,
    });
  }

  private async generateTokens(user: any, tenantId?: string) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('auth.jwtSecret'),
      expiresIn: (this.configService.get<string>('auth.jwtExpiration') || '15m') as any,
    });

    const refreshTokenRaw = crypto.randomBytes(48).toString('hex');
    const refreshTokenHash = crypto
      .createHash('sha256')
      .update(refreshTokenRaw)
      .digest('hex');

    const refreshExpiresIn =
      this.configService.get<string>('auth.jwtRefreshExpiration') || '7d';
    const expiresAt = new Date();
    const days = parseInt(refreshExpiresIn.replace('d', ''), 10) || 7;
    expiresAt.setDate(expiresAt.getDate() + days);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        userId: user.id,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: refreshTokenRaw,
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>('auth.jwtExpiration') || '15m',
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        tenantId,
      },
    };
  }
}
