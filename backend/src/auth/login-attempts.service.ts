import { createHmac } from 'node:crypto';

import { HttpException, HttpStatus, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { createRedisRetryStrategy, formatRedisError } from '../common/redis/redis-error.util';
import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';

interface FailedAttemptBucket {
  blockedUntil: number;
  failures: number[];
}

@Injectable()
export class LoginAttemptsService implements OnModuleDestroy {
  private readonly logger = new Logger(LoginAttemptsService.name);
  private readonly redis: Redis | null = null;
  private readonly buckets = new Map<string, FailedAttemptBucket>();
  private failuresSinceSweep = 0;
  private hasLoggedDisconnect = false;

  constructor(private readonly configService: ConfigService) {
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    const redisUrl =
      !isTest && typeof configService.get === 'function'
        ? configService.get<string>('REDIS_URL')
        : undefined;
    if (redisUrl) {
      try {
        const client = new Redis(redisUrl, {
          connectTimeout: 2000,
          enableOfflineQueue: false,
          lazyConnect: false,
          maxRetriesPerRequest: 1,
          retryStrategy: createRedisRetryStrategy(),
        });
        client.on('ready', () => {
          this.hasLoggedDisconnect = false;
        });
        client.on('error', (err) => {
          if (!this.hasLoggedDisconnect) {
            this.hasLoggedDisconnect = true;
            this.logger.debug(
              `Redis offline or unreachable for login attempts: ${formatRedisError(err)}`,
            );
          }
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(
          `Failed to initialize Redis client for login attempts: ${formatRedisError(err)}`,
        );
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // ignore shutdown error
      }
    }
  }

  private blockKey(key: string): string {
    return `auth:login:block:${key}`;
  }

  private failKey(key: string): string {
    return `auth:login:fail:${key}`;
  }

  async assertAllowed(identifier: string): Promise<void> {
    const key = this.identifierKey(identifier);

    if (this.redis?.status === 'ready') {
      try {
        const blocked = await this.redis.get(this.blockKey(key));
        if (blocked !== null) {
          throw new HttpException(
            'Quá nhiều lần đăng nhập không thành công. Vui lòng thử lại sau.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        return;
      } catch (err) {
        if (err instanceof HttpException) {
          throw err;
        }
        this.logger.warn(`Redis get failed in LoginAttemptsService: ${err}`);
      }
    }

    const now = Date.now();
    const bucket = this.buckets.get(key);
    if (!bucket) {
      return;
    }

    if (bucket.blockedUntil > now) {
      throw new HttpException(
        'Quá nhiều lần đăng nhập không thành công. Vui lòng thử lại sau.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.prune(bucket, now);
    if (bucket.failures.length === 0) {
      this.buckets.delete(key);
    }
  }

  async recordFailure(identifier: string): Promise<void> {
    const key = this.identifierKey(identifier);
    const { limit, ttl } = RATE_LIMIT_POLICY.loginIdentifierFailures;

    if (this.redis?.status === 'ready') {
      try {
        const failKey = this.failKey(key);
        const count = await this.redis.incr(failKey);
        if (count === 1) {
          await this.redis.pexpire(failKey, ttl);
        }
        if (count >= limit) {
          await Promise.all([
            this.redis.set(this.blockKey(key), '1', 'PX', ttl),
            this.redis.del(failKey),
          ]);
        }
        return;
      } catch (err) {
        this.logger.warn(`Redis incr failed in LoginAttemptsService: ${err}`);
      }
    }

    const now = Date.now();
    this.failuresSinceSweep += 1;
    if (this.failuresSinceSweep >= 100) {
      this.sweepExpiredBuckets(now);
      this.failuresSinceSweep = 0;
    }

    const bucket = this.buckets.get(key) ?? {
      blockedUntil: 0,
      failures: [],
    };

    this.prune(bucket, now);
    bucket.failures.push(now);

    if (bucket.failures.length >= limit) {
      bucket.blockedUntil = now + ttl;
    }

    this.buckets.set(key, bucket);
  }

  async clear(identifier: string): Promise<void> {
    const key = this.identifierKey(identifier);
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.del(this.failKey(key), this.blockKey(key));
        return;
      } catch (err) {
        this.logger.warn(`Redis del failed in LoginAttemptsService: ${err}`);
      }
    }
    this.buckets.delete(key);
  }

  private prune(bucket: FailedAttemptBucket, now: number): void {
    const cutoff = now - RATE_LIMIT_POLICY.loginIdentifierFailures.ttl;
    bucket.failures = bucket.failures.filter((failedAt) => failedAt > cutoff);

    if (bucket.blockedUntil <= now) {
      bucket.blockedUntil = 0;
    }
  }

  private sweepExpiredBuckets(now: number): void {
    for (const [key, bucket] of this.buckets) {
      this.prune(bucket, now);

      if (bucket.failures.length === 0 && bucket.blockedUntil === 0) {
        this.buckets.delete(key);
      }
    }
  }

  private identifierKey(identifier: string): string {
    return createHmac('sha256', this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'))
      .update(identifier.trim().toLowerCase())
      .digest('hex');
  }
}
