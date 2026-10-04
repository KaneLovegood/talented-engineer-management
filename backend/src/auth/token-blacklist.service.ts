import { createHash } from 'node:crypto';

import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface MemoryEntry {
  expiresAt: number;
}

@Injectable()
export class TokenBlacklistService implements OnModuleDestroy {
  private readonly logger = new Logger(TokenBlacklistService.name);
  private readonly redis: Redis | null = null;
  private readonly memoryStore = new Map<string, MemoryEntry>();

  constructor(configService: ConfigService) {
    const redisUrl = configService.get<string>('REDIS_URL');
    if (redisUrl) {
      try {
        const client = new Redis(redisUrl, {
          connectTimeout: 2000,
          enableOfflineQueue: false,
          lazyConnect: true,
          maxRetriesPerRequest: 1,
        });
        client.on('error', (err) => {
          this.logger.debug(`Redis offline or unreachable: ${err.message}`);
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(`Failed to initialize Redis client for token blacklist: ${err}`);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // ignore error on shutdown
      }
    }
  }

  private userKey(userId: string): string {
    return `blacklist:user:${userId}`;
  }

  private tokenKey(tokenHash: string): string {
    return `blacklist:token:${tokenHash}`;
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async blacklistUser(userId: string, ttlSeconds = 7 * 86400): Promise<void> {
    const key = this.userKey(userId);
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.set(key, '1', 'EX', ttlSeconds);
        return;
      } catch (err) {
        this.logger.warn(`Redis set failed: ${err}`);
      }
    }
    this.memoryStore.set(key, { expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async unblacklistUser(userId: string): Promise<void> {
    const key = this.userKey(userId);
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.del(key);
        return;
      } catch (err) {
        this.logger.warn(`Redis del failed: ${err}`);
      }
    }
    this.memoryStore.delete(key);
  }

  async isUserBlacklisted(userId: string): Promise<boolean> {
    const key = this.userKey(userId);
    if (this.redis?.status === 'ready') {
      try {
        const val = await this.redis.get(key);
        if (val !== null) {
          return true;
        }
      } catch (err) {
        this.logger.warn(`Redis get failed: ${err}`);
      }
    }
    const mem = this.memoryStore.get(key);
    if (mem) {
      if (mem.expiresAt > Date.now()) {
        return true;
      }
      this.memoryStore.delete(key);
    }
    return false;
  }

  async blacklistToken(token: string, ttlSeconds = 86400): Promise<void> {
    const tokenHash = this.hashToken(token);
    const key = this.tokenKey(tokenHash);
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.set(key, '1', 'EX', ttlSeconds);
        return;
      } catch (err) {
        this.logger.warn(`Redis set failed: ${err}`);
      }
    }
    this.memoryStore.set(key, { expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async isTokenBlacklisted(token: string): Promise<boolean> {
    const tokenHash = this.hashToken(token);
    const key = this.tokenKey(tokenHash);
    if (this.redis?.status === 'ready') {
      try {
        const val = await this.redis.get(key);
        if (val !== null) {
          return true;
        }
      } catch (err) {
        this.logger.warn(`Redis get failed: ${err}`);
      }
    }
    const mem = this.memoryStore.get(key);
    if (mem) {
      if (mem.expiresAt > Date.now()) {
        return true;
      }
      this.memoryStore.delete(key);
    }
    return false;
  }
}
