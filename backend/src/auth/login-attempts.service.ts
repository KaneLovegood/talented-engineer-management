import { createHmac } from 'node:crypto';

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';

interface FailedAttemptBucket {
  blockedUntil: number;
  failures: number[];
}

@Injectable()
export class LoginAttemptsService {
  private readonly buckets = new Map<string, FailedAttemptBucket>();
  private failuresSinceSweep = 0;

  constructor(private readonly configService: ConfigService) {}

  assertAllowed(identifier: string): void {
    const now = Date.now();
    const key = this.identifierKey(identifier);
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

  recordFailure(identifier: string): void {
    const now = Date.now();
    this.failuresSinceSweep += 1;

    if (this.failuresSinceSweep >= 100) {
      this.sweepExpiredBuckets(now);
      this.failuresSinceSweep = 0;
    }

    const key = this.identifierKey(identifier);
    const bucket = this.buckets.get(key) ?? {
      blockedUntil: 0,
      failures: [],
    };

    this.prune(bucket, now);
    bucket.failures.push(now);

    if (bucket.failures.length >= RATE_LIMIT_POLICY.loginIdentifierFailures.limit) {
      bucket.blockedUntil = now + RATE_LIMIT_POLICY.loginIdentifierFailures.ttl;
    }

    this.buckets.set(key, bucket);
  }

  clear(identifier: string): void {
    this.buckets.delete(this.identifierKey(identifier));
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
