import { THROTTLER_LIMIT, THROTTLER_TTL } from '@nestjs/throttler/dist/throttler.constants';

import { AuthController } from '../../../src/auth/auth.controller';
import { RATE_LIMIT_POLICY } from '../../../src/config/rate-limit-policy';

jest.mock('../../../src/auth/auth.service', () => ({
  AuthService: class AuthService {},
}));

describe('AuthController rate-limit policy', () => {
  const login = AuthController.prototype.login;
  const refresh = AuthController.prototype.refresh;
  const me = AuthController.prototype.me;
  const logout = AuthController.prototype.logout;

  it('uses a moderate shared-IP limit for login and global campus NAT traffic', () => {
    expect(RATE_LIMIT_POLICY.loginIp.limit).toBeGreaterThanOrEqual(20);
    expect(RATE_LIMIT_POLICY.global.limit).toBeGreaterThanOrEqual(300);
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, login)).toBe(
      RATE_LIMIT_POLICY.loginIp.limit,
    );
    expect(Reflect.getMetadata(`${THROTTLER_TTL}default`, login)).toBe(
      RATE_LIMIT_POLICY.loginIp.ttl,
    );
  });

  it('uses a separate refresh-token limit', () => {
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, refresh)).toBe(
      RATE_LIMIT_POLICY.refreshToken.limit,
    );
    expect(Reflect.getMetadata(`${THROTTLER_TTL}default`, refresh)).toBe(
      RATE_LIMIT_POLICY.refreshToken.ttl,
    );
  });

  it('leaves current-user and logout on the global policy', () => {
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, me)).toBeUndefined();
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, logout)).toBeUndefined();
  });
});
