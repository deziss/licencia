import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-custom';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import * as crypto from 'crypto';
import * as argon2 from 'argon2';

@Injectable()
export class ApiKeyStrategy extends PassportStrategy(Strategy, 'api-key') {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {
    super();
  }

  async validate(req: Request): Promise<any> {
    const rawKey =
      req.headers['x-api-key'] as string ||
      (req.query['api_key'] as string);

    if (!rawKey || !rawKey.startsWith('lic_')) {
      throw new UnauthorizedException('Invalid API key');
    }

    const lookupHash = crypto.createHash('sha512').update(rawKey).digest('hex');

    // Check cache first
    const cached = await this.redis.get(`apikey:${lookupHash}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed.status !== 'ACTIVE') {
        throw new UnauthorizedException('API key revoked or expired');
      }
      return this.buildUser(parsed);
    }

    // DB lookup via SHA-256 hash
    const apiKey = await this.prisma.apiKey.findUnique({
      where: { keyLookupHash: lookupHash },
      include: { user: true },
    });

    if (!apiKey) {
      throw new UnauthorizedException('Invalid API key');
    }

    // Verify with argon2 as second factor
    const valid = await argon2.verify(apiKey.keyHash, rawKey);
    if (!valid) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (apiKey.status !== 'ACTIVE') {
      throw new UnauthorizedException('API key revoked or expired');
    }

    if (apiKey.expiresAt && new Date(apiKey.expiresAt) < new Date()) {
      throw new UnauthorizedException('API key expired');
    }

    // Cache for 5 minutes
    await this.redis.set(
      `apikey:${lookupHash}`,
      JSON.stringify(apiKey, (key, value) => (typeof value === 'bigint' ? value.toString() : value)),
      300
    );

    // Update last used (fire-and-forget)
    this.prisma.apiKey
      .update({
        where: { id: apiKey.id },
        data: { lastUsedAt: new Date(), usageCount: { increment: 1 } },
      })
      .catch(() => {});

    return this.buildUser(apiKey);
  }

  private buildUser(apiKey: any) {
    return {
      id: apiKey.userId,
      email: apiKey.user?.email,
      role: apiKey.user?.role || 'TENANT_MEMBER',
      tenantId: apiKey.tenantId,
      apiKey: {
        id: apiKey.id,
        scopes: apiKey.scopes,
        rateLimit: apiKey.rateLimit,
        rateLimitWindow: apiKey.rateLimitWindow,
        tenantId: apiKey.tenantId,
      },
    };
  }
}
