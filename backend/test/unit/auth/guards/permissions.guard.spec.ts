import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

import type { AuthUser } from '../../../../src/auth/auth.types';
import type { AuthorizationEngineService } from '../../../../src/auth/authorization-engine.service';
import { REQUIRED_PERMISSIONS_KEY } from '../../../../src/auth/decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../../../../src/auth/decorators/public.decorator';
import { PermissionsGuard } from '../../../../src/auth/guards/permissions.guard';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let mockReflector: jest.Mocked<Reflector>;
  let mockAuthEngine: jest.Mocked<AuthorizationEngineService>;

  beforeEach(() => {
    mockReflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as jest.Mocked<Reflector>;

    mockAuthEngine = {
      evaluate: jest.fn(),
    } as unknown as jest.Mocked<AuthorizationEngineService>;

    guard = new PermissionsGuard(mockReflector, mockAuthEngine);
  });

  const createMockContext = (
    request: Partial<{
      body: any;
      headers: any;
      originalUrl: string;
      params: any;
      query: any;
      url: string;
      user: AuthUser;
    }>,
  ): ExecutionContext => {
    return {
      getClass: jest.fn(),
      getHandler: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: jest.fn(),
        getNext: jest.fn(),
      }),
    } as unknown as ExecutionContext;
  };

  it('allows access unconditionally when endpoint is public', async () => {
    mockReflector.getAllAndOverride.mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) {
        return true;
      }
      return undefined;
    });

    const context = createMockContext({});
    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(mockAuthEngine.evaluate).not.toHaveBeenCalled();
  });

  it('allows access when endpoint declares no permission requirements', async () => {
    mockReflector.getAllAndOverride.mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) {
        return false;
      }
      if (key === REQUIRED_PERMISSIONS_KEY) {
        return [];
      }
      return undefined;
    });

    const context = createMockContext({
      user: {
        id: 'user-1',
        name: 'User 1',
        email: 'u1@iuh.edu.vn',
        institutionalCode: 'U01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(mockAuthEngine.evaluate).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when user is not authenticated or lacks roleCodes', async () => {
    mockReflector.getAllAndOverride.mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) {
        return false;
      }
      if (key === REQUIRED_PERMISSIONS_KEY) {
        return [{ permission: 'ACHIEVEMENT_READ' }];
      }
      return undefined;
    });

    const context = createMockContext({});
    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
  });

  it('evaluates permissions and allows when auth engine permits', async () => {
    mockReflector.getAllAndOverride.mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) {
        return false;
      }
      if (key === REQUIRED_PERMISSIONS_KEY) {
        return [{ permission: 'ACHIEVEMENT_READ' }];
      }
      return undefined;
    });

    mockAuthEngine.evaluate.mockResolvedValue({
      allowed: true,
      effectivePermissions: ['ACHIEVEMENT_READ'],
    });

    const context = createMockContext({
      user: {
        id: 'student-1',
        name: 'Student 1',
        email: 's1@iuh.edu.vn',
        institutionalCode: 'S01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      },
    });

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(mockAuthEngine.evaluate).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        permissionCode: 'ACHIEVEMENT_READ',
        resource: 'ACHIEVEMENT',
      }),
    );
  });

  it('throws ForbiddenException with reason when auth engine denies', async () => {
    mockReflector.getAllAndOverride.mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) {
        return false;
      }
      if (key === REQUIRED_PERMISSIONS_KEY) {
        return [{ permission: 'PROGRAM_UPDATE' }];
      }
      return undefined;
    });

    mockAuthEngine.evaluate.mockResolvedValue({
      allowed: false,
      effectivePermissions: [],
      reason: 'Người dùng không có quyền',
    });

    const context = createMockContext({
      user: {
        id: 'student-1',
        name: 'Student 1',
        email: 's1@iuh.edu.vn',
        institutionalCode: 'S01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      },
    });

    await expect(guard.canActivate(context)).rejects.toThrow('Người dùng không có quyền');
  });

  describe('Context Spoofing Protection (extractResourceContext)', () => {
    it('prevents a non-admin student from spoofing ownerId via body when accessing another user endpoint', async () => {
      mockReflector.getAllAndOverride.mockImplementation((key) => {
        if (key === IS_PUBLIC_KEY) {
          return false;
        }
        if (key === REQUIRED_PERMISSIONS_KEY) {
          return [{ permission: 'USER_READ' }];
        }
        return undefined;
      });

      mockAuthEngine.evaluate.mockResolvedValue({
        allowed: true,
        effectivePermissions: ['USER_READ'],
      });

      const studentUser: AuthUser = {
        id: 'student-1',
        name: 'Student 1',
        email: 's1@iuh.edu.vn',
        institutionalCode: 'S01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      const context = createMockContext({
        url: '/api/users/victim-user-id',
        originalUrl: '/api/users/victim-user-id',
        params: { id: 'victim-user-id' },
        body: { ownerId: 'student-1', createdByUserId: 'student-1' },
        query: { ownerId: 'student-1' },
        user: studentUser,
      });

      await guard.canActivate(context);

      expect(mockAuthEngine.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          context: expect.objectContaining({
            targetUserId: 'victim-user-id',
            // ownerId must NOT be spoofed to student-1 when targetUserId is another user
            ownerId: undefined,
          }),
        }),
      );
    });

    it('passes explicit cross-account studentId in query to authEngine so scope violation is detected', async () => {
      mockReflector.getAllAndOverride.mockImplementation((key) => {
        if (key === IS_PUBLIC_KEY) {
          return false;
        }
        if (key === REQUIRED_PERMISSIONS_KEY) {
          return [{ permission: 'ACHIEVEMENT_READ' }];
        }
        return undefined;
      });

      mockAuthEngine.evaluate.mockResolvedValue({
        allowed: false,
        effectivePermissions: [],
        reason: 'Tài nguyên nằm ngoài phạm vi phân cấp',
      });

      const studentUser: AuthUser = {
        id: 'student-1',
        name: 'Student 1',
        email: 's1@iuh.edu.vn',
        institutionalCode: 'S01',
        roleCodes: ['STUDENT'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      const context = createMockContext({
        url: '/api/achievements',
        query: { studentId: 'victim-student-2' },
        user: studentUser,
      });

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Tài nguyên nằm ngoài phạm vi phân cấp',
      );

      expect(mockAuthEngine.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          context: expect.objectContaining({
            studentId: 'victim-student-2',
            ownerId: undefined,
          }),
        }),
      );
    });

    it('allows SYSTEM_ADMINISTRATOR to supply custom ownerId/studentId via query/body', async () => {
      mockReflector.getAllAndOverride.mockImplementation((key) => {
        if (key === IS_PUBLIC_KEY) {
          return false;
        }
        if (key === REQUIRED_PERMISSIONS_KEY) {
          return [{ permission: 'USER_READ' }];
        }
        return undefined;
      });

      mockAuthEngine.evaluate.mockResolvedValue({
        allowed: true,
        effectivePermissions: ['USER_READ'],
      });

      const adminUser: AuthUser = {
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@iuh.edu.vn',
        institutionalCode: 'A01',
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: null,
      };

      const context = createMockContext({
        url: '/api/users',
        body: { ownerId: 'any-target-owner', studentId: 'any-target-student' },
        user: adminUser,
      });

      await guard.canActivate(context);

      expect(mockAuthEngine.evaluate).toHaveBeenCalledWith(
        expect.objectContaining({
          context: expect.objectContaining({
            ownerId: 'any-target-owner',
            studentId: 'any-target-student',
          }),
        }),
      );
    });
  });
});
