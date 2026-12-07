import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { createRedisRetryStrategy, formatRedisError } from '../common/redis/redis-error.util';

export interface PendingStudentRegistration {
  cohort: string;
  email: string;
  facultyCode: string;
  fullName: string;
  majorCode: string;
  majorId: string;
  passwordHash: string;
  specialization?: string;
  studentCode: string;
}

interface MemoryEntry {
  expiresAt: number;
  value: string;
}

@Injectable()
export class StudentRegistrationStore implements OnModuleDestroy {
  private readonly logger = new Logger(StudentRegistrationStore.name);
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
            this.logger.debug(
              `Redis offline for StudentRegistrationStore, using in-memory fallback: ${formatRedisError(err)}`,
            );
          }
        });
        void client.connect().catch(() => {
          // Handled by error listener with automatic in-memory fallback
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(
          `Failed to initialize Redis for StudentRegistrationStore: ${formatRedisError(err)}`,
        );
      }
    }
  }

  async createPending(token: string, registration: PendingStudentRegistration): Promise<void> {
    await this.setWithExpiry(this.registrationKey(token), JSON.stringify(registration), 600);
  }

  async getPending(token: string): Promise<PendingStudentRegistration | null> {
    const value = await this.get(this.registrationKey(token));
    if (!value) {
      return null;
    }
    try {
      return JSON.parse(value) as PendingStudentRegistration;
    } catch {
      return null;
    }
  }

  async saveOtp(token: string, otpHash: string): Promise<void> {
    await this.setWithExpiry(this.otpKey(token), otpHash, 300);
  }

  getOtp(token: string): Promise<string | null> {
    return this.get(this.otpKey(token));
  }

  incrementAttempts(token: string): Promise<number> {
    return this.incrWithExpiry(this.attemptKey(token), 300);
  }

  async setResendCooldown(token: string): Promise<boolean> {
    const key = this.resendKey(token);
    if (this.redis?.status === 'ready') {
      try {
        const result = await this.redis.set(key, '1', 'EX', 60, 'NX');
        return result === 'OK';
      } catch {
        // Fall back to in-memory store
      }
    }
    const now = Date.now();
    this.cleanExpired();
    const existing = this.memoryStore.get(key);
    if (existing && existing.expiresAt > now) {
      return false;
    }
    this.memoryStore.set(key, { expiresAt: now + 60_000, value: '1' });
    return true;
  }

  async reserveHourlyEmail(studentCode: string): Promise<boolean> {
    const count = await this.incrWithExpiry(this.hourlyEmailKey(studentCode), 3_600);
    return count <= 5;
  }

  async releaseHourlyEmail(studentCode: string): Promise<number> {
    const key = this.hourlyEmailKey(studentCode);
    if (this.redis?.status === 'ready') {
      try {
        return await this.redis.decr(key);
      } catch {
        // Fall back to in-memory store
      }
    }
    const entry = this.memoryStore.get(key);
    if (!entry) {
      return 0;
    }
    const next = Math.max(0, Number(entry.value) - 1);
    entry.value = String(next);
    return next;
  }

  async clear(token: string): Promise<void> {
    const keys = [
      this.registrationKey(token),
      this.otpKey(token),
      this.attemptKey(token),
      this.resendKey(token),
    ];
    await Promise.all(keys.map((key) => this.del(key)));
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // Ignore shutdown disconnect error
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
      expiresAt: Date.now() + ttlSeconds * 1_000,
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
      this.memoryStore.set(key, { expiresAt: now + ttlSeconds * 1_000, value: '1' });
      return 1;
    }
    const next = Number(entry.value) + 1;
    entry.value = String(next);
    return next;
  }

  private cleanExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.memoryStore.entries()) {
      if (entry.expiresAt <= now) {
        this.memoryStore.delete(key);
      }
    }
  }

  private registrationKey(token: string): string {
    return `student:register:${token}`;
  }
  private otpKey(token: string): string {
    return `student:register:otp:${token}`;
  }
  private attemptKey(token: string): string {
    return `student:register:attempt:${token}`;
  }
  private resendKey(token: string): string {
    return `student:register:resend:${token}`;
  }
  private hourlyEmailKey(studentCode: string): string {
    return `student:register:hourly:${studentCode}`;
  }
}
