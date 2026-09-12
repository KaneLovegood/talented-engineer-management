import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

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

@Injectable()
export class StudentRegistrationStore implements OnModuleDestroy {
  private readonly redis: Redis | null;

  constructor(configService: ConfigService) {
    const redisUrl = configService.get<string>('REDIS_URL');
    this.redis = redisUrl
      ? new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 })
      : null;
  }

  async createPending(token: string, registration: PendingStudentRegistration): Promise<void> {
    await this.client().set(this.registrationKey(token), JSON.stringify(registration), 'EX', 600);
  }

  async getPending(token: string): Promise<PendingStudentRegistration | null> {
    const value = await this.client().get(this.registrationKey(token));
    return value ? (JSON.parse(value) as PendingStudentRegistration) : null;
  }

  async saveOtp(token: string, otpHash: string): Promise<void> {
    await this.client().set(this.otpKey(token), otpHash, 'EX', 300);
  }

  getOtp(token: string): Promise<string | null> {
    return this.client().get(this.otpKey(token));
  }

  async incrementAttempts(token: string): Promise<number> {
    const client = this.client();
    const key = this.attemptKey(token);
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, 300);
    }
    return count;
  }

  async setResendCooldown(token: string): Promise<boolean> {
    const result = await this.client().set(this.resendKey(token), '1', 'EX', 60, 'NX');
    return result === 'OK';
  }

  async reserveHourlyEmail(studentCode: string): Promise<boolean> {
    const client = this.client();
    const key = this.hourlyEmailKey(studentCode);
    const count = await client.incr(key);
    if (count === 1) {
      await client.expire(key, 3_600);
    }
    return count <= 5;
  }

  releaseHourlyEmail(studentCode: string): Promise<number> {
    return this.client().decr(this.hourlyEmailKey(studentCode));
  }

  async clear(token: string): Promise<void> {
    await this.client().del(
      this.registrationKey(token),
      this.otpKey(token),
      this.attemptKey(token),
      this.resendKey(token),
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit();
    }
  }

  private client(): Redis {
    if (!this.redis) {
      throw new ServiceUnavailableException('Registration storage is not configured.');
    }
    if (this.redis.status === 'wait') {
      void this.redis.connect();
    }
    return this.redis;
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
