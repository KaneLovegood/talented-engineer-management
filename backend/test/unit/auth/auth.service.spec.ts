import { Readable } from 'node:stream';

import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import type { Response } from 'express';

import { ConcurrentRefreshException } from '../../../src/auth/auth.errors';
import { AuthService } from '../../../src/auth/auth.service';
import type { AuthUserRecord, JwtPayload, UploadedAvatarFile } from '../../../src/auth/auth.types';
import type { LoginAttemptsService } from '../../../src/auth/login-attempts.service';
import type { AuthSessionsRepository } from '../../../src/auth/repositories/auth-sessions.repository';
import type { UsersRepository } from '../../../src/auth/repositories/users.repository';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn().mockResolvedValue('new-hashed-password'),
}));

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
    findById: jest.fn().mockResolvedValue(databaseUser),
    findByIdWithPassword: jest.fn().mockResolvedValue(databaseUser),
    findByIdentifier: jest.fn().mockResolvedValue(databaseUser),
    updateUser: jest.fn().mockResolvedValue(databaseUser),
  };
  const loginAttemptsService = {
    assertAllowed: jest.fn().mockResolvedValue(undefined),
    clear: jest.fn().mockResolvedValue(undefined),
    recordFailure: jest.fn().mockResolvedValue(undefined),
  };
  const roleModel = {
    find: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue([]),
    }),
    findOne: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    }),
  };
  const minioStorageService = {
    deleteFile: jest.fn().mockResolvedValue(undefined),
    getFileStream: jest.fn().mockResolvedValue(Readable.from(Buffer.from('fake-image-bytes'))),
    isEnabled: jest.fn().mockReturnValue(true),
    uploadFile: jest.fn().mockResolvedValue(undefined),
  };
  const tokenBlacklistService = {
    blacklistToken: jest.fn().mockResolvedValue(undefined),
    blacklistUser: jest.fn().mockResolvedValue(undefined),
    isTokenBlacklisted: jest.fn().mockResolvedValue(false),
    isUserBlacklisted: jest.fn().mockResolvedValue(false),
    unblacklistUser: jest.fn().mockResolvedValue(undefined),
  };
  const systemConfigService = {
    getPublicConfig: jest.fn().mockResolvedValue({ maintenanceMode: false }),
  };
  const service = new AuthService(
    configService as unknown as ConfigService,
    jwtService as unknown as JwtService,
    authSessionsRepository as unknown as AuthSessionsRepository,
    usersRepository as unknown as UsersRepository,
    loginAttemptsService as unknown as LoginAttemptsService,
    roleModel as any,
    minioStorageService as any,
    tokenBlacklistService as any,
    systemConfigService as any,
  );

  return {
    authSessionsRepository,
    jwtService,
    minioStorageService,
    service,
    systemConfigService,
    tokenBlacklistService,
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

describe('AuthService changePassword', () => {
  it('rejects if confirmPassword does not match newPassword', async () => {
    const { service } = createSubject();

    await expect(
      service.changePassword('database-user-id', {
        confirmPassword: 'mismatch-password',
        currentPassword: 'old-password',
        newPassword: 'new-password-123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects if newPassword is the same as currentPassword', async () => {
    const { service } = createSubject();

    await expect(
      service.changePassword('database-user-id', {
        confirmPassword: 'same-password-123',
        currentPassword: 'same-password-123',
        newPassword: 'same-password-123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects if user is not found in database', async () => {
    const { service, usersRepository } = createSubject();
    usersRepository.findByIdWithPassword.mockResolvedValue(null);

    await expect(
      service.changePassword('non-existent-id', {
        confirmPassword: 'new-password-123',
        currentPassword: 'old-password-123',
        newPassword: 'new-password-123',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects if current password does not match database password hash', async () => {
    const { service } = createSubject();
    jest.mocked(compare).mockResolvedValueOnce(false as never);

    await expect(
      service.changePassword('database-user-id', {
        confirmPassword: 'new-password-123',
        currentPassword: 'wrong-password',
        newPassword: 'new-password-123',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('successfully updates user password hash when current password is valid', async () => {
    const { service, usersRepository } = createSubject();
    jest.mocked(compare).mockResolvedValueOnce(true as never);

    const result = await service.changePassword('database-user-id', {
      confirmPassword: 'new-password-123',
      currentPassword: 'correct-password',
      newPassword: 'new-password-123',
    });

    expect(result).toEqual({
      message: 'Đổi mật khẩu thành công.',
      success: true,
    });
    expect(hash).toHaveBeenCalledWith('new-password-123', 12);
    expect(usersRepository.updateUser).toHaveBeenCalledWith('database-user-id', {
      passwordHash: 'new-hashed-password',
    });
  });
});

describe('AuthService avatar management', () => {
  const fakeFile: UploadedAvatarFile = {
    mimetype: 'image/png',
    originalname: 'avatar.png',
    path: 'tmp/fake-avatar.png',
    size: 1024,
  };

  it('rejects avatar upload if file is missing', async () => {
    const { service } = createSubject();

    await expect(service.uploadAvatar('database-user-id', undefined as any)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects avatar upload if file type is unsupported', async () => {
    const { service } = createSubject();
    const invalidFile = { ...fakeFile, mimetype: 'application/pdf' } as any;

    await expect(service.uploadAvatar('database-user-id', invalidFile)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects avatar upload if user not found', async () => {
    const { service, usersRepository } = createSubject();
    usersRepository.findById.mockResolvedValue(null);

    await expect(service.uploadAvatar('non-existent-user', fakeFile)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('successfully uploads avatar to MinIO and updates user record', async () => {
    const { minioStorageService, service, usersRepository } = createSubject();

    const result = await service.uploadAvatar('database-user-id', fakeFile);

    expect(result.success).toBe(true);
    expect(result.avatarUrl).toContain('/api/auth/avatar/database-user-id');
    expect(minioStorageService.uploadFile).toHaveBeenCalled();
    expect(usersRepository.updateUser).toHaveBeenCalledWith(
      'database-user-id',
      expect.objectContaining({
        avatarStorageKey: expect.stringContaining('avatars/database-user-id-'),
        avatarUrl: expect.stringContaining('/api/auth/avatar/database-user-id'),
      }),
    );
  });

  it('rejects getAvatarStream if user has no avatar', async () => {
    const { service, usersRepository } = createSubject();
    usersRepository.findById.mockResolvedValue({ ...databaseUser, avatarStorageKey: undefined });

    await expect(service.getAvatarStream('database-user-id')).rejects.toThrow(NotFoundException);
  });

  it('returns stream for user with avatar', async () => {
    const { minioStorageService, service, usersRepository } = createSubject();
    usersRepository.findById.mockResolvedValue({
      ...databaseUser,
      avatarStorageKey: 'avatars/database-user-id-12345.png',
    });

    const result = await service.getAvatarStream('database-user-id');

    expect(result.mimeType).toBe('image/png');
    expect(minioStorageService.getFileStream).toHaveBeenCalledWith(
      'avatars/database-user-id-12345.png',
    );
  });

  it('cleans up stale avatar keys and throws NotFoundException when MinIO object is missing', async () => {
    const { minioStorageService, service, usersRepository } = createSubject();
    usersRepository.findById.mockResolvedValue({
      ...databaseUser,
      avatarStorageKey: 'avatars/database-user-id-12345.png',
    });
    minioStorageService.getFileStream.mockRejectedValue(new NotFoundException('Key not found'));

    await expect(service.getAvatarStream('database-user-id')).rejects.toThrow(NotFoundException);
    expect(usersRepository.updateUser).toHaveBeenCalledWith('database-user-id', {
      avatarStorageKey: null,
      avatarUrl: null,
    });
  });
});

describe('AuthService account lock & token blacklist', () => {
  it('rejects login when account is DISABLED with appropriate message', async () => {
    const { service, usersRepository } = createSubject();
    usersRepository.findByIdentifier.mockResolvedValue({
      ...databaseUser,
      status: 'DISABLED',
    });

    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(
      service.login(
        {
          identifier: 'student@iuh.edu.vn',
          password: 'Password@123',
        },
        response,
      ),
    ).rejects.toThrow(
      new UnauthorizedException('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.'),
    );
  });

  it('rejects authenticateAccessToken when user is blacklisted in Redis', async () => {
    const { jwtService, service, tokenBlacklistService } = createSubject();
    jwtService.verifyAsync.mockResolvedValue(tokenPayload());
    tokenBlacklistService.isUserBlacklisted.mockResolvedValue(true);

    await expect(service.authenticateAccessToken('valid-access-token')).rejects.toThrow(
      new UnauthorizedException('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.'),
    );
  });

  it('rejects authenticateAccessToken when token is blacklisted in Redis', async () => {
    const { jwtService, service, tokenBlacklistService } = createSubject();
    jwtService.verifyAsync.mockResolvedValue(tokenPayload());
    tokenBlacklistService.isUserBlacklisted.mockResolvedValue(false);
    tokenBlacklistService.isTokenBlacklisted.mockResolvedValue(true);

    await expect(service.authenticateAccessToken('revoked-access-token')).rejects.toThrow(
      new UnauthorizedException('Phiên đăng nhập đã bị thu hồi.'),
    );
  });
});

describe('AuthService maintenance mode for students', () => {
  it('blocks STUDENT login with 503 while still allowing non-student accounts', async () => {
    const { service, systemConfigService, usersRepository } = createSubject();
    systemConfigService.getPublicConfig.mockResolvedValue({ maintenanceMode: true });
    jest.mocked(compare).mockResolvedValue(true);

    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(
      service.login({ identifier: 'student@iuh.edu.vn', password: 'Password@123' }, response),
    ).rejects.toThrow(ServiceUnavailableException);

    usersRepository.findByIdentifier.mockResolvedValue({
      ...databaseUser,
      role: 'SYSTEM_ADMINISTRATOR',
    });
    const adminResult = await service.login(
      { identifier: 'admin@iuh.edu.vn', password: 'Password@123' },
      response,
    );
    expect(adminResult.user.roleCodes).toEqual(['SYSTEM_ADMINISTRATOR']);
  });

  it('blocks STUDENT refresh token when maintenance mode is enabled', async () => {
    const { jwtService, service, systemConfigService } = createSubject();
    systemConfigService.getPublicConfig.mockResolvedValue({ maintenanceMode: true });
    jwtService.verifyAsync.mockResolvedValue(tokenPayload({ tokenType: 'refresh' }));
    const response = { clearCookie: jest.fn(), cookie: jest.fn() } as unknown as Response;

    await expect(service.refresh('valid-refresh-token', response)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
