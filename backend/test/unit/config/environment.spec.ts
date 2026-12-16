import { resolveExpressTrustProxy, validateEnvironment } from '../../../src/config/environment';

describe('validateEnvironment', () => {
  it('trusts only loopback proxies by default in development', () => {
    expect(
      validateEnvironment({
        JWT_ACCESS_SECRET: 'development-access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'development-refresh-secret-with-at-least-32-characters',
        NODE_ENV: 'development',
      }).TRUST_PROXY,
    ).toBe('loopback');
  });

  it('does not trust forwarded addresses by default in production', () => {
    expect(
      validateEnvironment({
        PORT: '3000',
        FRONTEND_URL: 'https://kstn.fit.iuh.edu.vn',
        JWT_ACCESS_SECRET: 'production-access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'production-refresh-secret-with-at-least-32-characters',
        NODE_ENV: 'production',
      }).TRUST_PROXY,
    ).toBe(false);
  });

  it('applies safe defaults for optional parameters in production', () => {
    const validated = validateEnvironment({
      PORT: '3000',
      FRONTEND_URL: 'https://kstn.fit.iuh.edu.vn',
      JWT_ACCESS_SECRET: 'production-access-secret-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'production-refresh-secret-with-at-least-32-characters',
      NODE_ENV: 'production',
    });

    expect(validated.JWT_ACCESS_TTL_SECONDS).toBe(900);
    expect(validated.JWT_REFRESH_TTL_SECONDS).toBe(604800);
    expect(validated.STORAGE_PROVIDER).toBe('local');
    expect(validated.JWT_ISSUER).toBe('kstn-api');
    expect(validated.JWT_AUDIENCE).toBe('kstn-web');
  });

  it('accepts uniquelocal proxy mode for Docker bridge reverse proxies in production', () => {
    expect(
      validateEnvironment({
        PORT: '3000',
        FRONTEND_URL: 'https://kstn.fit.iuh.edu.vn',
        JWT_ACCESS_SECRET: 'production-access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'production-refresh-secret-with-at-least-32-characters',
        NODE_ENV: 'production',
        TRUST_PROXY: 'uniquelocal',
      }).TRUST_PROXY,
    ).toBe('uniquelocal');
    expect(resolveExpressTrustProxy('uniquelocal')).toBe('loopback, linklocal, uniquelocal');
    expect(resolveExpressTrustProxy('loopback')).toBe('loopback');
    expect(resolveExpressTrustProxy(false)).toBe(false);
  });

  it('rejects an unrestricted or unknown proxy mode', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'test',
        TRUST_PROXY: 'true',
      }),
    ).toThrow('TRUST_PROXY must be "false", "loopback", or "uniquelocal".');
  });

  it('rejects non-positive or invalid integer values', () => {
    expect(() =>
      validateEnvironment({
        PORT: 'invalid-port',
        FRONTEND_URL: 'https://kstn.fit.iuh.edu.vn',
        JWT_ACCESS_SECRET: 'production-access-secret-with-at-least-32-characters',
        JWT_REFRESH_SECRET: 'production-refresh-secret-with-at-least-32-characters',
        NODE_ENV: 'production',
      }),
    ).toThrow('Expected a positive integer for PORT, received "invalid-port".');
  });
});
