import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { LoginAttemptsService } from '../../../src/auth/login-attempts.service';
import { RATE_LIMIT_POLICY } from '../../../src/config/rate-limit-policy';

describe('LoginAttemptsService', () => {
  const now = new Date('2026-07-28T00:00:00.000Z').getTime();
  let service: LoginAttemptsService;

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(now);
    service = new LoginAttemptsService(
      new ConfigService({
        JWT_ACCESS_SECRET: 'test-access-secret-with-at-least-32-characters',
      }),
    );
  });

  afterEach(async () => {
    await service.onModuleDestroy();
    jest.restoreAllMocks();
  });

  it('temporarily blocks a normalized identifier after repeated failures (fallback memory store)', async () => {
    for (let attempt = 0; attempt < RATE_LIMIT_POLICY.loginIdentifierFailures.limit; attempt += 1) {
      await service.assertAllowed(' Student.Demo ');
      await service.recordFailure('Student.Demo');
    }

    await expect(service.assertAllowed('student.demo')).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('clears the failure bucket after a successful login', async () => {
    await service.recordFailure('student.demo');
    await service.clear(' STUDENT.DEMO ');

    await expect(service.assertAllowed('student.demo')).resolves.toBeUndefined();
  });

  it('recovers without a real-time wait after the cooldown expires', async () => {
    for (let attempt = 0; attempt < RATE_LIMIT_POLICY.loginIdentifierFailures.limit; attempt += 1) {
      await service.recordFailure('student.demo');
    }

    jest
      .spyOn(Date, 'now')
      .mockReturnValue(now + RATE_LIMIT_POLICY.loginIdentifierFailures.ttl + 1);

    await expect(service.assertAllowed('student.demo')).resolves.toBeUndefined();
  });

  it('uses Redis atomic counters and block TTL keys when Redis is ready', async () => {
    const store = new Map<string, string>();
    const fakeRedis = {
      status: 'ready',
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      incr: jest.fn(async (key: string) => {
        const next = Number(store.get(key) ?? '0') + 1;
        store.set(key, String(next));
        return next;
      }),
      pexpire: jest.fn(async () => 1),
      set: jest.fn(async (key: string, val: string) => {
        store.set(key, val);
        return 'OK';
      }),
      del: jest.fn(async (...keys: string[]) => {
        keys.forEach((k) => store.delete(k));
        return keys.length;
      }),
      quit: jest.fn(async () => 'OK'),
    };
    (service as unknown as { redis: unknown }).redis = fakeRedis;

    for (let attempt = 0; attempt < RATE_LIMIT_POLICY.loginIdentifierFailures.limit; attempt += 1) {
      await service.assertAllowed('Student.Demo');
      await service.recordFailure('student.demo');
    }

    expect(fakeRedis.set).toHaveBeenCalledWith(
      expect.stringMatching(/^auth:login:block:/),
      '1',
      'PX',
      RATE_LIMIT_POLICY.loginIdentifierFailures.ttl,
    );
    await expect(service.assertAllowed(' STUDENT.DEMO ')).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    await service.clear('student.demo');
    await expect(service.assertAllowed('student.demo')).resolves.toBeUndefined();
  });
});
