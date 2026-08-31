import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import type { Response } from 'express';

import { ConcurrentRefreshException } from './auth.errors';
import { AuthService } from './auth.service';
import type { AuthUser, AuthUserRecord, JwtPayload } from './auth.types';
import type { LoginAttemptsService } from './login-attempts.service';
import type { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import type { UsersRepository } from './repositories/users.repository';

jest.mock('bcrypt', () => ({ compare: jest.fn(), hash: jest.fn() }));

const databaseUser: AuthUserRecord = {
  createdAt: '2026-08-09T00:00:00.000Z',
  email: 'student@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'database-user-id',
  institutionalCode: 'student',
  majorCodes: [],
  name: 'Student',
  passwordHash: 'password-hash',
  personType: 'STUDENT',
  programIds: [],
  role: 'STUDENT',
  status: 'ACTIVE',
};

const userForPasswordChange: AuthUser = {
  createdAt: databaseUser.createdAt ?? null,
  email: databaseUser.email,
  facultyCodes: databaseUser.facultyCodes ?? [],
  id: databaseUser.id,
  institutionalCode: databaseUser.institutionalCode,
  majorCodes: databaseUser.majorCodes ?? [],
  name: databaseUser.name,
  programIds: databaseUser.programIds ?? [],
  roleCodes: ['STUDENT'],
};

const passwordChangeDto = {
  confirmNewPassword: 'NewPassword@123',
  currentPassword: 'CurrentPassword@123',
  newPassword: 'NewPassword@123',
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
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
    rotate: jest.fn().mockResolvedValue('rotated'),
  };
  const usersRepository = {
    findActiveByIdAndRole: jest.fn().mockResolvedValue(databaseUser),
    findByIdentifier: jest.fn().mockResolvedValue(databaseUser),
    findByIdWithPasswordHash: jest.fn().mockResolvedValue(databaseUser),
  };
  const loginAttemptsService = {
    assertAllowed: jest.fn(),
    clear: jest.fn(),
    recordFailure: jest.fn(),
  };
  const rolePermissionModel = {
    find: jest.fn().mockResolvedValue([]),
  };
  const transaction = { withTransaction: jest.fn(async (callback) => callback()), endSession: jest.fn() };
  const connection = { startSession: jest.fn().mockResolvedValue(transaction) };
  const authUserModel = { updateOne: jest.fn().mockResolvedValue(undefined) };
  const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
  const service = new AuthService(
    configService as unknown as ConfigService,
    jwtService as unknown as JwtService,
    authSessionsRepository as unknown as AuthSessionsRepository,
    usersRepository as unknown as UsersRepository,
    loginAttemptsService as unknown as LoginAttemptsService,
    connection as never,
    authUserModel as never,
    rolePermissionModel as any,
    auditModel as never,
  );

  return {
    authSessionsRepository,
    authUserModel,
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

  it('keeps the password and sessions when the current password is invalid', async () => {
    const { authSessionsRepository, authUserModel, service } = createSubject();
    jest.mocked(compare).mockResolvedValue(false);
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(service.changePassword(userForPasswordChange, passwordChangeDto, response)).rejects.toMatchObject({
      response: { code: 'CURRENT_PASSWORD_INVALID' },
    });
    expect(authUserModel.updateOne).not.toHaveBeenCalled();
    expect(authSessionsRepository.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('revokes all sessions after changing the password', async () => {
    const { authSessionsRepository, authUserModel, service } = createSubject();
    jest.mocked(compare).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    jest.mocked(hash).mockResolvedValue('new-password-hash' as never);
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(service.changePassword(userForPasswordChange, passwordChangeDto, response)).resolves.toBeUndefined();
    expect(authUserModel.updateOne).toHaveBeenCalled();
    expect(authSessionsRepository.revokeAllForUser).toHaveBeenCalledWith(databaseUser.id, expect.anything());
  });
});
