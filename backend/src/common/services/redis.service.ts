import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis | null = null;
  private readonly logger = new Logger(RedisService.name);

  constructor(private configService: ConfigService) {
    const url = this.configService.get<string>('redis.url');
    if (url) {
      this.client = new Redis(url, {
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => Math.min(times * 200, 3000),
        lazyConnect: true,
      });
      this.client.connect().catch((err) => {
        this.logger.warn(`Redis unavailable, running without cache: ${err.message}`);
        this.client = null;
      });
    }
  }

  async onModuleDestroy() {
    await this.client?.quit();
  }

  async get(key: string): Promise<string | null> {
    if (!this.client) return null;
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (!this.client) return;
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;
    await this.client.del(key);
  }

  async setNx(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    if (!this.client) return true;
    const result = await this.client.setnx(key, value);
    if (result === 1 && ttlSeconds) {
      await this.client.expire(key, ttlSeconds);
    }
    return result === 1;
  }

  async incr(key: string): Promise<number> {
    if (!this.client) return 1;
    return this.client.incr(key);
  }

  async incrByFloat(key: string, increment: number): Promise<number> {
    if (!this.client) return increment;
    const result = await this.client.incrbyfloat(key, increment);
    return parseFloat(result);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    if (!this.client) return;
    await this.client.expire(key, ttlSeconds);
  }

  async ttl(key: string): Promise<number> {
    if (!this.client) return -1;
    return this.client.ttl(key);
  }

  isConnected(): boolean {
    return this.client?.status === 'ready';
  }
}
