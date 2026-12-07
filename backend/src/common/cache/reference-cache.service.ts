import { Injectable, Logger, type OnModuleDestroy, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { createRedisRetryStrategy, formatRedisError } from '../redis/redis-error.util';

export const REFERENCE_CACHE_KEYS = {
  FACULTIES_ALL: 'ref:academic_units:faculties',
  MAJORS_ALL: 'ref:academic_units:majors',
  ROLES_ALL: 'ref:roles:all',
  SYSTEM_CONFIG_PUBLIC: 'ref:system_config:public',
} as const;

const DEFAULT_TTL_SECONDS = 300;
const MAX_LOCAL_ENTRIES = 200;

interface LocalCacheEntry {
  expiresAt: number;
  payload: string;
}

/**
 * Shared Redis-backed cache for hot, read-mostly reference/configuration data
 * (system config, RBAC roles, faculties, majors).
 *
 * - Uses Redis when `REDIS_URL` is configured so multiple API instances share
 *   a consistent cache and invalidations propagate immediately.
 * - Falls back gracefully to a bounded in-memory TTL map when Redis is
 *   unavailable, and acts as a safe pass-through in automated tests unless a
 *   client/fallback is explicitly injected.
 */
@Injectable()
export class ReferenceCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(ReferenceCacheService.name);
  private readonly redis: Redis | null = null;
  private readonly localCache = new Map<string, LocalCacheEntry>();
  private readonly disabled: boolean;
  private hasLoggedDisconnect = false;

  constructor(
    @Optional() private readonly configService?: ConfigService,
    @Optional() injectedRedis?: Redis | null,
    @Optional() enableFallbackInTest = false,
  ) {
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    if (injectedRedis !== undefined) {
      this.redis = injectedRedis;
      this.disabled = false;
      return;
    }

    if (isTest && !enableFallbackInTest) {
      this.disabled = true;
      return;
    }

    this.disabled = false;
    const redisUrl = this.configService?.get<string>('REDIS_URL');
    if (redisUrl) {
      try {
        const client = new Redis(redisUrl, {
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
            this.logger.debug(`Redis reference cache unreachable: ${formatRedisError(err)}`);
          }
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(`Failed to initialize Redis reference cache: ${formatRedisError(err)}`);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // Ignore disconnect error on shutdown
      }
    }
  }

  async getOrSet<T>(
    key: string,
    loader: () => Promise<T>,
    ttlSeconds = DEFAULT_TTL_SECONDS,
  ): Promise<T> {
    if (this.disabled) {
      return loader();
    }

    const cached = await this.getRaw(key);
    if (cached !== null) {
      try {
        return JSON.parse(cached) as T;
      } catch {
        // Corrupted payload; fall through to reload
      }
    }

    const fresh = await loader();
    await this.setRaw(key, JSON.stringify(fresh), ttlSeconds);
    return fresh;
  }

  async invalidate(...keys: string[]): Promise<void> {
    if (this.disabled || keys.length === 0) {
      return;
    }

    for (const key of keys) {
      this.localCache.delete(key);
    }

    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.del(...keys);
      } catch (err) {
        this.logger.debug(`Redis cache invalidate failed: ${String(err)}`);
      }
    }
  }

  private async getRaw(key: string): Promise<string | null> {
    if (this.redis && this.redis.status === 'ready') {
      try {
        const value = await this.redis.get(key);
        if (value !== null) {
          return value;
        }
      } catch (err) {
        this.logger.debug(`Redis cache get failed for ${key}: ${String(err)}`);
      }
    }

    const local = this.localCache.get(key);
    if (!local) {
      return null;
    }
    if (Date.now() >= local.expiresAt) {
      this.localCache.delete(key);
      return null;
    }
    return local.payload;
  }

  private async setRaw(key: string, payload: string, ttlSeconds: number): Promise<void> {
    if (this.redis && this.redis.status === 'ready') {
      try {
        await this.redis.set(key, payload, 'EX', ttlSeconds);
        return;
      } catch (err) {
        this.logger.debug(`Redis cache set failed for ${key}: ${String(err)}`);
      }
    }

    if (this.localCache.size >= MAX_LOCAL_ENTRIES) {
      const oldestKey = this.localCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.localCache.delete(oldestKey);
      }
    }
    this.localCache.set(key, {
      expiresAt: Date.now() + ttlSeconds * 1000,
      payload,
    });
  }
}
