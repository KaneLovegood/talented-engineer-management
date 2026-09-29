import { ForbiddenException } from '@nestjs/common';

import { CsrfGuard } from './csrf.guard';

function createContext(request: { headers?: Record<string, string | undefined>; method: string }) {
  return {
    getClass: () => class TestController {},
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('CsrfGuard', () => {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
  const config = { getOrThrow: jest.fn().mockReturnValue('https://kstn.fit.iuh.edu.vn') };
  const guard = new CsrfGuard(reflector as never, config as never);
  beforeEach(() => jest.clearAllMocks());
  it('permits safe methods', () =>
    expect(guard.canActivate(createContext({ method: 'GET' }))).toBe(true));
  it('permits an unsafe request from the configured frontend origin', () =>
    expect(
      guard.canActivate(
        createContext({ method: 'POST', headers: { origin: 'https://kstn.fit.iuh.edu.vn' } }),
      ),
    ).toBe(true));
  it('rejects an unsafe request with a cross-site origin', () =>
    expect(() =>
      guard.canActivate(
        createContext({ method: 'DELETE', headers: { origin: 'https://attacker.test' } }),
      ),
    ).toThrow(ForbiddenException));
});
