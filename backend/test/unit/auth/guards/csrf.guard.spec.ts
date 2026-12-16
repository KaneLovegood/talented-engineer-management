import { ForbiddenException } from '@nestjs/common';

import { CsrfGuard } from '../../../../src/auth/guards/csrf.guard';

function createContext(
  request: { headers?: Record<string, string | undefined>; method: string },
  _isPublic = false,
) {
  return {
    getClass: () => class TestController {},
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('CsrfGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let guard: CsrfGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
    config = { getOrThrow: jest.fn().mockReturnValue('https://kstn.fit.iuh.edu.vn') };
    guard = new CsrfGuard(reflector as never, config as never);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('permits safe methods like GET', () => {
    expect(guard.canActivate(createContext({ method: 'GET' }))).toBe(true);
  });

  it('permits safe methods on public endpoints', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    expect(guard.canActivate(createContext({ method: 'GET' }, true))).toBe(true);
  });

  it('permits an unsafe request from the configured frontend origin', () => {
    expect(
      guard.canActivate(
        createContext({ method: 'POST', headers: { origin: 'https://kstn.fit.iuh.edu.vn' } }),
      ),
    ).toBe(true);
  });

  it('permits an unsafe public request (e.g. login/logout) from the configured frontend origin', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    expect(
      guard.canActivate(
        createContext({ method: 'POST', headers: { origin: 'https://kstn.fit.iuh.edu.vn' } }, true),
      ),
    ).toBe(true);
  });

  it('permits an unsafe request when Origin is missing but Referer matches frontend origin', () => {
    expect(
      guard.canActivate(
        createContext({
          method: 'POST',
          headers: { referer: 'https://kstn.fit.iuh.edu.vn/login' },
        }),
      ),
    ).toBe(true);
  });

  it('rejects attempts to bypass origin via subdomain spoofing (e.g. kstn.fit.iuh.edu.vn.evil.com)', () => {
    expect(() =>
      guard.canActivate(
        createContext({
          method: 'POST',
          headers: { origin: 'https://kstn.fit.iuh.edu.vn.evil.com' },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unsafe public request (e.g. CSRF login/logout) with a cross-site origin', () => {
    reflector.getAllAndOverride.mockReturnValue(true);
    expect(() =>
      guard.canActivate(
        createContext({ method: 'POST', headers: { origin: 'https://attacker.test' } }, true),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unsafe request with a cross-site origin', () => {
    expect(() =>
      guard.canActivate(
        createContext({ method: 'DELETE', headers: { origin: 'https://attacker.test' } }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects an unsafe request with missing origin and missing referer', () => {
    expect(() => guard.canActivate(createContext({ method: 'POST', headers: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
