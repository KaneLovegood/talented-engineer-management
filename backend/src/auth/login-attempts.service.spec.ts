import { HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';
import { LoginAttemptsService } from './login-attempts.service';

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

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('temporarily blocks a normalized identifier after repeated failures', () => {
    for (let attempt = 0; attempt < RATE_LIMIT_POLICY.loginIdentifierFailures.limit; attempt += 1) {
      service.assertAllowed(' Student.Demo ');
      service.recordFailure('Student.Demo');
    }

    expect(() => service.assertAllowed('student.demo')).toThrow(
      expect.objectContaining({ status: HttpStatus.TOO_MANY_REQUESTS }),
    );
  });

  it('clears the failure bucket after a successful login', () => {
    service.recordFailure('student.demo');
    service.clear(' STUDENT.DEMO ');

    expect(() => service.assertAllowed('student.demo')).not.toThrow();
  });

  it('recovers without a real-time wait after the cooldown expires', () => {
    for (let attempt = 0; attempt < RATE_LIMIT_POLICY.loginIdentifierFailures.limit; attempt += 1) {
      service.recordFailure('student.demo');
    }

    jest
      .spyOn(Date, 'now')
      .mockReturnValue(now + RATE_LIMIT_POLICY.loginIdentifierFailures.ttl + 1);

    expect(() => service.assertAllowed('student.demo')).not.toThrow();
  });
});

