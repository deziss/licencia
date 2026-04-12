import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { RedisService } from '../services/redis.service';

@Injectable()
export class ApiKeyRateLimitInterceptor implements NestInterceptor {
  constructor(private redis: RedisService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const req = context.switchToHttp().getRequest();
    const apiKey = req.user?.apiKey;
    if (!apiKey) return next.handle();

    const windowNumber = Math.floor(Date.now() / 1000 / apiKey.rateLimitWindow);
    const redisKey = `rl:apikey:${apiKey.id}:${windowNumber}`;

    const count = await this.redis.incr(redisKey);
    if (count === 1) {
      await this.redis.expire(redisKey, apiKey.rateLimitWindow + 10);
    }

    const res = context.switchToHttp().getResponse();
    res.header('X-RateLimit-Limit', String(apiKey.rateLimit));
    res.header('X-RateLimit-Remaining', String(Math.max(0, apiKey.rateLimit - count)));
    res.header(
      'X-RateLimit-Reset',
      String((windowNumber + 1) * apiKey.rateLimitWindow),
    );

    if (count > apiKey.rateLimit) {
      const retryAfter =
        apiKey.rateLimitWindow -
        (Math.floor(Date.now() / 1000) % apiKey.rateLimitWindow);
      res.header('Retry-After', String(retryAfter));
      throw new HttpException('Rate limit exceeded', 429);
    }

    return next.handle();
  }
}
