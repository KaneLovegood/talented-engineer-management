import { validateEnvironment } from './environment';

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

  it('rejects an unrestricted or unknown proxy mode', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'test',
        TRUST_PROXY: 'true',
      }),
    ).toThrow('TRUST_PROXY must be either "false" or "loopback".');
  });
});
