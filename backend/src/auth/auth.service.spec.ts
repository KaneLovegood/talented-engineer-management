import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import type { Response } from 'express';

import { ConcurrentRefreshException } from './auth.errors';
import { AuthService } from './auth.service';
import type { AuthUserRecord, JwtPayload } from './auth.types';
import type { LoginAttemptsService } from './login-attempts.service';
import type { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import type { UsersRepository } from './repositories/users.repository';

jest.mock('bcrypt', () => ({ compare: jest.fn() }));

const databaseUser: AuthUserRecord = {
  createdAt: '2026-08-09T00:00:00.000Z',
  email: 'student@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'database-user-id',
  institutionalCode: 'student',
  majorCodes: [],
  name: 'Student',
  passwordHash: 'password-hash',
  programIds: [],
  role: 'STUDENT',
  status: 'ACTIVE',
};

function tokenPayload(overrides: Partial<JwtPayload> = {}): JwtPayload {
  return {
    authVersion: 1,
    role: 'STUDENT',
    sessionId: 'session-id',
    sub: databaseUser.id,
    tokenType: 'access',
    ...overrides,
  };
}

function createSubject() {
  const configValues: Record<string, string | number> = {
    JWT_ACCESS_SECRET: 'access-secret-with-at-least-32-characters',
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_AUDIENCE: 'kstn-web',
    JWT_ISSUER: 'kstn-api',
    JWT_REFRESH_SECRET: 'refresh-secret-with-at-least-32-characters',
    JWT_REFRESH_TTL_SECONDS: 604800,
    NODE_ENV: 'test',
  };
  const configService = {
    getOrThrow: jest.fn((key: string) => configValues[key]),
  };
  const jwtService = {
    signAsync: jest.fn(async (payload: JwtPayload) => JSON.stringify(payload)),
    verifyAsync: jest.fn(),
  };
  const authSessionsRepository = {
    create: jest.fn().mockResolvedValue(undefined),
    isActive: jest.fn().mockResolvedValue(true),
    revoke: jest.fn().mockResolvedValue(undefined),
    rotate: jest.fn().mockResolvedValue('rotated'),
  };
  const usersRepository = {
    findActiveByIdAndRole: jest.fn().mockResolvedValue(databaseUser),
    findByIdentifier: jest.fn().mockResolvedValue(databaseUser),
  };
  const loginAttemptsService = {
    assertAllowed: jest.fn(),
    clear: jest.fn(),
    recordFailure: jest.fn(),
  };
  const rolePermissionModel = {
    find: jest.fn().mockResolvedValue([]),
  };
  const roleModel = {
    find: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue([]),
    }),
    findOne: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    }),
  };
  const service = new AuthService(
    configService as unknown as ConfigService,
    jwtService as unknown as JwtService,
    authSessionsRepository as unknown as AuthSessionsRepository,
    usersRepository as unknown as UsersRepository,
    loginAttemptsService as unknown as LoginAttemptsService,
    rolePermissionModel as any,
    roleModel as any,
  );

  return {
    authSessionsRepository,
    jwtService,
    service,
    usersRepository,
  };
}

describe('AuthService role-bound tokens', () => {
  beforeEach(() => {
    jest.mocked(compare).mockResolvedValue(true);
  });

  it('issues both tokens with the database user ID and role', async () => {
    const { jwtService, service } = createSubject();
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await service.login({ identifier: 'student', password: 'password' }, response);

    expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
    for (const [payload] of jwtService.signAsync.mock.calls) {
      expect(payload).toEqual(
        expect.objectContaining({
          authVersion: 1,
          role: 'STUDENT',
          sub: databaseUser.id,
        }),
      );
    }
  });

  it('rejects and revokes a session when the signed role differs from the database', async () => {
    const { authSessionsRepository, jwtService, service, usersRepository } = createSubject();
    jwtService.verifyAsync.mockResolvedValue(tokenPayload({ role: 'MAJOR_HEAD' }));

    await expect(service.authenticateAccessToken('access-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(usersRepository.findActiveByIdAndRole).toHaveBeenCalledWith(
      databaseUser.id,
      'MAJOR_HEAD',
    );
    expect(authSessionsRepository.revoke).toHaveBeenCalledWith('session-id');
  });

  it('rejects a token that does not contain a recognized role before database lookup', async () => {
    const { jwtService, service, usersRepository } = createSubject();
    jwtService.verifyAsync.mockResolvedValue({
      ...tokenPayload(),
      role: 'FORGED_ROLE',
    });

    await expect(service.authenticateAccessToken('access-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(usersRepository.findActiveByIdAndRole).not.toHaveBeenCalled();
  });

  it('rejects refresh for a disabled database account', async () => {
    const { jwtService, service, usersRepository } = createSubject();
    jwtService.verifyAsync.mockResolvedValue(tokenPayload({ tokenType: 'refresh' }));
    usersRepository.findActiveByIdAndRole.mockResolvedValue(null);
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(service.refresh('refresh-token', response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('does not classify a concurrently rotated refresh token as session expiry', async () => {
    const { authSessionsRepository, jwtService, service } = createSubject();
    jwtService.verifyAsync.mockResolvedValue(tokenPayload({ tokenType: 'refresh' }));
    authSessionsRepository.rotate.mockResolvedValue('concurrent');
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(service.refresh('refresh-token', response)).rejects.toBeInstanceOf(
      ConcurrentRefreshException,
    );
    expect(authSessionsRepository.revoke).not.toHaveBeenCalled();
  });
});
