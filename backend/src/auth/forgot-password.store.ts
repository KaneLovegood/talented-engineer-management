import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { createRedisRetryStrategy, formatRedisError } from '../common/redis/redis-error.util';

export interface PendingForgotPassword {
  attempts: number;
  createdAt: number;
  email: string;
  fullName: string;
  otpHash: string;
  studentCode: string;
  userId: string;
  verified: boolean;
}

interface MemoryEntry {
  expiresAt: number;
  value: string;
}

@Injectable()
export class ForgotPasswordStore implements OnModuleDestroy {
  private readonly logger = new Logger(ForgotPasswordStore.name);
  private readonly redis: Redis | null = null;
  private readonly memoryStore = new Map<string, MemoryEntry>();
  private hasLoggedDisconnect = false;

  constructor(configService: ConfigService) {
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    const redisUrl = !isTest ? configService.get<string>('REDIS_URL') : undefined;
    if (redisUrl) {
      try {
        const client = new Redis(redisUrl, {
          connectTimeout: 2000,
          enableOfflineQueue: false,
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          retryStrategy: createRedisRetryStrategy(),
        });
        client.on('ready', () => {
          this.hasLoggedDisconnect = false;
        });
        client.on('error', (err) => {
          if (!this.hasLoggedDisconnect) {
            this.hasLoggedDisconnect = true;
            this.logger.debug(`Redis offline or unreachable: ${formatRedisError(err)}`);
          }
        });
        void client.connect().catch((err) => {
          if (!this.hasLoggedDisconnect) {
            this.hasLoggedDisconnect = true;
            this.logger.debug(
              `Redis initial connect failed, using in-memory store: ${formatRedisError(err)}`,
            );
          }
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(`Failed to initialize Redis client: ${formatRedisError(err)}`);
      }
    }
  }

  async createPending(token: string, data: PendingForgotPassword, ttlSeconds = 300): Promise<void> {
    const key = this.pendingKey(token);
    const serialized = JSON.stringify(data);
    await this.setWithExpiry(key, serialized, ttlSeconds);
  }

  async getPending(token: string): Promise<PendingForgotPassword | null> {
    const key = this.pendingKey(token);
    const value = await this.get(key);
    if (!value) {
      return null;
    }
    try {
      return JSON.parse(value) as PendingForgotPassword;
    } catch {
      return null;
    }
  }

  async updatePending(
    token: string,
    data: Partial<PendingForgotPassword>,
    ttlSeconds?: number,
  ): Promise<void> {
    const existing = await this.getPending(token);
    if (!existing) {
      return;
    }
    const updated: PendingForgotPassword = { ...existing, ...data };
    const key = this.pendingKey(token);
    await this.setWithExpiry(key, JSON.stringify(updated), ttlSeconds ?? 300);
  }

  async deletePending(token: string): Promise<void> {
    const keys = [this.pendingKey(token), this.resendKey(token), this.attemptKey(token)];
    await Promise.all(keys.map((k) => this.del(k)));
  }

  async incrementAttempts(token: string): Promise<number> {
    const key = this.attemptKey(token);
    return this.incrWithExpiry(key, 300);
  }

  async setResendCooldown(token: string, cooldownSeconds = 60): Promise<boolean> {
    const key = this.resendKey(token);
    if (this.redis?.status === 'ready') {
      try {
        const res = await this.redis.set(key, '1', 'EX', cooldownSeconds, 'NX');
        return res === 'OK';
      } catch {
        // Fall back to memory
      }
    }

    const now = Date.now();
    this.cleanExpired();
    const entry = this.memoryStore.get(key);
    if (entry && entry.expiresAt > now) {
      return false;
    }
    this.memoryStore.set(key, { expiresAt: now + cooldownSeconds * 1000, value: '1' });
    return true;
  }

  async reserveHourlyEmail(studentCode: string): Promise<boolean> {
    const key = this.hourlyEmailKey(studentCode);
    const count = await this.incrWithExpiry(key, 3600);
    return count <= 5;
  }

  async releaseHourlyEmail(studentCode: string): Promise<void> {
    const key = this.hourlyEmailKey(studentCode);
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.decr(key);
        return;
      } catch {
        // Fall back to memory
      }
    }
    const entry = this.memoryStore.get(key);
    if (entry) {
      const current = Math.max(0, Number(entry.value) - 1);
      entry.value = current.toString();
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // Ignore on shutdown
      }
    }
  }

  private async get(key: string): Promise<string | null> {
    if (this.redis?.status === 'ready') {
      try {
        return await this.redis.get(key);
      } catch {
        // Fall back to memory
      }
    }

    this.cleanExpired();
    const entry = this.memoryStore.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      this.memoryStore.delete(key);
      return null;
    }
    return entry.value;
  }

  private async setWithExpiry(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.set(key, value, 'EX', ttlSeconds);
        return;
      } catch {
        // Fall back to memory
      }
    }

    this.memoryStore.set(key, {
      expiresAt: Date.now() + ttlSeconds * 1000,
      value,
    });
  }

  private async del(key: string): Promise<void> {
    if (this.redis?.status === 'ready') {
      try {
        await this.redis.del(key);
      } catch {
        // Fall back to memory
      }
    }
    this.memoryStore.delete(key);
  }

  private async incrWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    if (this.redis?.status === 'ready') {
      try {
        const count = await this.redis.incr(key);
        if (count === 1) {
          await this.redis.expire(key, ttlSeconds);
        }
        return count;
      } catch {
        // Fall back to memory
      }
    }

    this.cleanExpired();
    const now = Date.now();
    const entry = this.memoryStore.get(key);
    if (!entry || entry.expiresAt <= now) {
      this.memoryStore.set(key, { expiresAt: now + ttlSeconds * 1000, value: '1' });
      return 1;
    }

    const nextVal = Number(entry.value) + 1;
    entry.value = nextVal.toString();
    return nextVal;
  }

  private cleanExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.memoryStore.entries()) {
      if (entry.expiresAt <= now) {
        this.memoryStore.delete(key);
      }
    }
  }

  private pendingKey(token: string): string {
    return `auth:forgot:pending:${token}`;
  }

  private attemptKey(token: string): string {
    return `auth:forgot:attempt:${token}`;
  }

  private resendKey(token: string): string {
    return `auth:forgot:resend:${token}`;
  }

  private hourlyEmailKey(studentCode: string): string {
    return `auth:forgot:hourly:${studentCode}`;
  }
}
