import { THROTTLER_LIMIT, THROTTLER_TTL } from '@nestjs/throttler/dist/throttler.constants';

import { RATE_LIMIT_POLICY } from '../config/rate-limit-policy';
import { AuthController } from './auth.controller';

jest.mock('./auth.service', () => ({
  AuthService: class AuthService {},
}));

describe('AuthController rate-limit policy', () => {
  const login = AuthController.prototype.login;
  const refresh = AuthController.prototype.refresh;
  const changePassword = AuthController.prototype.changePassword;
  const me = AuthController.prototype.me;
  const logout = AuthController.prototype.logout;

  it('uses a moderate shared-IP limit for login', () => {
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

  it('uses a separate password-change limit', () => {
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, changePassword)).toBe(
      RATE_LIMIT_POLICY.changePassword.limit,
    );
    expect(Reflect.getMetadata(`${THROTTLER_TTL}default`, changePassword)).toBe(
      RATE_LIMIT_POLICY.changePassword.ttl,
    );
  });

  it('leaves current-user and logout on the global policy', () => {
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, me)).toBeUndefined();
    expect(Reflect.getMetadata(`${THROTTLER_LIMIT}default`, logout)).toBeUndefined();
  });
});
