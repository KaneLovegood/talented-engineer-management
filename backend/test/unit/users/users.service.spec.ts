import type { AuthUser } from '../../../src/auth/auth.types';
import {
  ForbiddenDomainError,
  ValidationDomainError,
} from '../../../src/common/errors/domain.error';
import { UsersService } from '../../../src/users/users.service';

const systemAdministrator: AuthUser = {
  createdAt: null,
  displayName: 'System Admin',
  email: 'admin@example.edu.vn',
  facultyCodes: [],
  id: 'admin-id',
  institutionalCode: 'admin',
  institutionalEmail: 'admin@example.edu.vn',
  majorCodes: [],
  name: 'System Admin',
  programIds: [],
  roleCodes: ['SYSTEM_ADMINISTRATOR'],
};

const programId = '018f9df0-7d23-7188-b223-956289b5c52b';

function createService(activeProgramCount = 1) {
  const countActiveProgramsByIds = jest.fn().mockResolvedValue(activeProgramCount);
  const programsService = {
    countActiveProgramsByIds,
    findMajorCodesByFacultyCodes: jest.fn().mockResolvedValue(['SE']),
    findProgramIdsInScope: jest.fn().mockResolvedValue([programId]),
  };
  const scoringService = {
    findActiveRuleSetsForCoordinators: jest.fn().mockResolvedValue([]),
    removeCoordinatorFromAllRuleSets: jest.fn().mockResolvedValue(undefined),
    syncCoordinatorRuleSets: jest.fn().mockResolvedValue(undefined),
  };
  const usersRepository = {
    createUser: jest.fn(),
    findCoordinators: jest.fn().mockResolvedValue({ coordinators: [], total: 0 }),
    findByIdentifier: jest.fn(),
    findById: jest.fn(),
    updateUser: jest.fn(),
  };
  const roleModel = {
    find: jest.fn().mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      }),
    }),
  };
  const authSessionsRepository = {
    revokeAllForUser: jest.fn().mockResolvedValue(undefined),
  };
  const tokenBlacklistService = {
    blacklistToken: jest.fn().mockResolvedValue(undefined),
    blacklistUser: jest.fn().mockResolvedValue(undefined),
    isTokenBlacklisted: jest.fn().mockResolvedValue(false),
    isUserBlacklisted: jest.fn().mockResolvedValue(false),
    unblacklistUser: jest.fn().mockResolvedValue(undefined),
  };
  const mailerService = {
    sendMail: jest.fn().mockResolvedValue(undefined),
  };
  const notificationsService = {
    createNotification: jest.fn().mockResolvedValue(undefined),
  };
  const session = {
    endSession: jest.fn().mockResolvedValue(undefined),
    withTransaction: jest.fn().mockImplementation((cb: () => Promise<unknown>) => cb()),
  };
  const connection = {
    startSession: jest.fn().mockResolvedValue(session),
  };
  const authUserModel = {
    find: jest.fn(),
  };
  const auditModel = {
    create: jest.fn().mockResolvedValue([{}]),
  };
  const service = new UsersService(
    connection as never,
    authUserModel as never,
    roleModel as never,
    auditModel as never,
    usersRepository as never,
    programsService as never,
    scoringService as never,
    authSessionsRepository as never,
    tokenBlacklistService as never,
    mailerService as never,
    notificationsService as never,
  );

  return {
    authSessionsRepository,
    authUserModel,
    countActiveProgramsByIds,
    mailerService,
    notificationsService,
    service,
    tokenBlacklistService,
    usersRepository,
  };
}

describe('UsersService Program assignments', () => {
  it('stores direct account permissions only when the actor also holds those permissions', async () => {
    const { service, usersRepository } = createService(1);
    const facultyAdministrator: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      permissions: ['USER_READ', 'USER_UPDATE', 'PROGRAM_READ'],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };
    const account = {
      createdAt: new Date(),
      permissionGrants: [],
      email: 'lecturer@iuh.edu.vn',
      facultyCodes: ['FIT'],
      id: 'lecturer-1',
      institutionalCode: 'gv001',
      institutionalEmail: 'lecturer@iuh.edu.vn',
      majorCodes: ['SE'],
      name: 'Giảng viên Một',
      programIds: [],
      role: 'KSTN_PROGRAM_COORDINATOR',
      status: 'ACTIVE',
    };
    usersRepository.findById.mockResolvedValue(account);
    usersRepository.updateUser.mockResolvedValue({
      ...account,
      permissionGrants: ['PROGRAM_READ'],
    });

    await service.updateUser(facultyAdministrator, account.id, {
      permissionGrants: ['PROGRAM_READ'],
    });

    expect(usersRepository.updateUser).toHaveBeenCalledWith(
      account.id,
      expect.objectContaining({ permissionGrants: ['PROGRAM_READ'] }),
    );
    await expect(
      service.updateUser(facultyAdministrator, account.id, {
        permissionGrants: ['PROGRAM_CREATE'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenDomainError);
  });

  it('prevents a non-system administrator from creating a system administrator', async () => {
    const { service } = createService(1);
    const facultyAdministrator: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };

    await expect(
      service.createUser(facultyAdministrator, {
        institutionalCode: 'elevated-user',
        institutionalEmail: 'elevated-user@example.edu.vn',
        name: 'Elevated User',
        password: 'Password@123',
        role: 'SYSTEM_ADMINISTRATOR',
      }),
    ).rejects.toBeInstanceOf(ForbiddenDomainError);
  });

  it('prevents a non-system administrator from promoting an existing user to system administrator', async () => {
    const { service, usersRepository } = createService(1);
    const facultyAdministrator: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };
    usersRepository.findById.mockResolvedValue({
      ...facultyAdministrator,
      facultyCodes: ['FIT'],
      id: 'user-1',
      role: 'STUDENT',
    });

    await expect(
      service.updateUser(facultyAdministrator, 'user-1', { role: 'SYSTEM_ADMINISTRATOR' }),
    ).rejects.toBeInstanceOf(ForbiddenDomainError);
    expect(usersRepository.updateUser).not.toHaveBeenCalled();
  });

  it('allows a faculty administrator to assign a lower-level role in the same faculty', async () => {
    const { service, usersRepository } = createService(1);
    const facultyAdministrator: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      roleCodes: ['FACULTY_ADMINISTRATOR'],
    };
    const lecturer = {
      createdAt: new Date(),
      email: 'lecturer@iuh.edu.vn',
      facultyCodes: ['FIT'],
      id: 'lecturer-1',
      institutionalCode: 'gv001',
      institutionalEmail: 'lecturer@iuh.edu.vn',
      majorCodes: ['SE'],
      name: 'Giảng viên Một',
      programIds: [],
      role: 'KSTN_PROGRAM_COORDINATOR',
      status: 'ACTIVE',
    };
    usersRepository.findById.mockResolvedValue(lecturer);
    usersRepository.updateUser.mockResolvedValue({ ...lecturer, role: 'MAJOR_HEAD' });

    const result = await service.updateUser(facultyAdministrator, lecturer.id, {
      role: 'MAJOR_HEAD',
    });

    expect(result.role).toBe('MAJOR_HEAD');
    expect(usersRepository.updateUser).toHaveBeenCalledWith(
      lecturer.id,
      expect.objectContaining({ role: 'MAJOR_HEAD' }),
    );
  });

  it('prevents a major head from assigning a faculty-level role', async () => {
    const { service, usersRepository } = createService(1);
    const majorHead: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      roleCodes: ['MAJOR_HEAD'],
    };
    usersRepository.findById.mockResolvedValue({
      ...majorHead,
      id: 'lecturer-1',
      role: 'KSTN_PROGRAM_COORDINATOR',
    });

    await expect(
      service.updateUser(majorHead, 'lecturer-1', { role: 'FACULTY_ADMINISTRATOR' }),
    ).rejects.toBeInstanceOf(ForbiddenDomainError);
    expect(usersRepository.updateUser).not.toHaveBeenCalled();
  });

  it('rejects a nonexistent Program UUID when an administrator creates a user', async () => {
    const { service, usersRepository } = createService(0);

    await expect(
      service.createUser(systemAdministrator, {
        institutionalCode: 'coordinator-1',
        institutionalEmail: 'coordinator-1@example.edu.vn',
        name: 'Coordinator',
        password: 'Password@123',
        programIds: [programId],
        role: 'KSTN_PROGRAM_COORDINATOR',
      }),
    ).rejects.toBeInstanceOf(ValidationDomainError);
    expect(usersRepository.createUser).not.toHaveBeenCalled();
  });

  it('rejects a Program UUID outside a Major Head scope before adding a coordinator', async () => {
    const { countActiveProgramsByIds, service, usersRepository } = createService(0);
    const majorHead: AuthUser = {
      ...systemAdministrator,
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
      roleCodes: ['MAJOR_HEAD'],
    };

    await expect(
      service.addCoordinator(majorHead, {
        programIds: [programId],
        userId: 'coordinator-1',
      }),
    ).rejects.toBeInstanceOf(ValidationDomainError);
    expect(countActiveProgramsByIds).toHaveBeenCalledWith([programId], ['SE']);
    expect(usersRepository.createUser).not.toHaveBeenCalled();
  });

  it('auto-generates password and sends welcome email when creating user without password', async () => {
    const { mailerService, service, usersRepository } = createService(1);
    usersRepository.findByIdentifier.mockResolvedValue(null);
    usersRepository.createUser.mockResolvedValue({
      createdAt: new Date(),
      email: 'student99@example.edu.vn',
      facultyCodes: [],
      id: 'new-user-1',
      institutionalCode: 'student-99',
      institutionalEmail: 'student99@example.edu.vn',
      majorCodes: [],
      name: 'Student 99',
      programIds: [],
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    const result = await service.createUser(systemAdministrator, {
      institutionalCode: 'student-99',
      institutionalEmail: 'student99@example.edu.vn',
      name: 'Student 99',
      role: 'STUDENT',
    });

    expect(result.id).toBe('new-user-1');
    expect(usersRepository.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        institutionalCode: 'student-99',
        institutionalEmail: 'student99@example.edu.vn',
        passwordHash: expect.any(String),
      }),
    );
    expect(mailerService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('KSTN IUH'),
        to: 'student99@example.edu.vn',
      }),
    );
  });

  it('resets user password, updates repository, revokes sessions and sends email & notification', async () => {
    const {
      authSessionsRepository,
      mailerService,
      notificationsService,
      service,
      usersRepository,
    } = createService(1);
    usersRepository.findById.mockResolvedValue({
      email: 'student88@example.edu.vn',
      facultyCodes: ['FIT'],
      id: 'target-user-1',
      institutionalCode: 'student-88',
      institutionalEmail: 'student88@example.edu.vn',
      majorCodes: ['SE'],
      name: 'Student 88',
      role: 'STUDENT',
    });
    usersRepository.updateUser.mockResolvedValue({
      id: 'target-user-1',
    });

    const result = await service.resetUserPassword(systemAdministrator, 'target-user-1');

    expect(result.message).toContain('Mật khẩu mới đã được cấp');
    expect(usersRepository.updateUser).toHaveBeenCalledWith(
      'target-user-1',
      expect.objectContaining({
        passwordHash: expect.any(String),
      }),
    );
    expect(authSessionsRepository.revokeAllForUser).toHaveBeenCalledWith('target-user-1');
    expect(mailerService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Cấp lại mật khẩu'),
        to: 'student88@example.edu.vn',
      }),
    );
    expect(notificationsService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserId: 'target-user-1',
        type: 'PASSWORD_RESET',
      }),
    );
  });

  it('locks user account, revokes sessions, blacklists user in Redis, and sends lock email', async () => {
    const {
      authSessionsRepository,
      mailerService,
      service,
      tokenBlacklistService,
      usersRepository,
    } = createService(1);
    usersRepository.findById.mockResolvedValue({
      email: 'student88@example.edu.vn',
      facultyCodes: ['FIT'],
      id: 'target-user-1',
      institutionalCode: 'student-88',
      institutionalEmail: 'student88@example.edu.vn',
      majorCodes: ['SE'],
      name: 'Student 88',
      role: 'STUDENT',
      status: 'ACTIVE',
    });
    usersRepository.updateUser.mockResolvedValue({
      email: 'student88@example.edu.vn',
      facultyCodes: ['FIT'],
      id: 'target-user-1',
      institutionalCode: 'student-88',
      majorCodes: ['SE'],
      name: 'Student 88',
      role: 'STUDENT',
      status: 'DISABLED',
    });

    const result = await service.updateUser(systemAdministrator, 'target-user-1', {
      status: 'DISABLED',
    });

    expect(result.status).toBe('DISABLED');
    expect(authSessionsRepository.revokeAllForUser).toHaveBeenCalledWith('target-user-1');
    expect(tokenBlacklistService.blacklistUser).toHaveBeenCalledWith('target-user-1');
    expect(mailerService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Thông báo khóa tài khoản'),
        to: 'student88@example.edu.vn',
      }),
    );
  });

  it('unlocks user account, unblacklists user in Redis, and sends unlock email', async () => {
    const { mailerService, service, tokenBlacklistService, usersRepository } = createService(1);
    usersRepository.findById.mockResolvedValue({
      email: 'student88@example.edu.vn',
      facultyCodes: ['FIT'],
      id: 'target-user-1',
      institutionalCode: 'student-88',
      institutionalEmail: 'student88@example.edu.vn',
      majorCodes: ['SE'],
      name: 'Student 88',
      role: 'STUDENT',
      status: 'DISABLED',
    });
    usersRepository.updateUser.mockResolvedValue({
      email: 'student88@example.edu.vn',
      facultyCodes: ['FIT'],
      id: 'target-user-1',
      institutionalCode: 'student-88',
      majorCodes: ['SE'],
      name: 'Student 88',
      role: 'STUDENT',
      status: 'ACTIVE',
    });

    const result = await service.updateUser(systemAdministrator, 'target-user-1', {
      status: 'ACTIVE',
    });

    expect(result.status).toBe('ACTIVE');
    expect(tokenBlacklistService.unblacklistUser).toHaveBeenCalledWith('target-user-1');
    expect(mailerService.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: expect.stringContaining('Thông báo mở khóa tài khoản'),
        to: 'student88@example.edu.vn',
      }),
    );
  });

  describe('searchShareUsers', () => {
    it('returns empty items when query is blank or whitespace', async () => {
      const { service } = createService(0);
      const result = await service.searchShareUsers(systemAdministrator, '   ');
      expect(result).toEqual({ items: [] });
    });

    it('searches only MAJOR_HEAD and KSTN_PROGRAM_COORDINATOR users and returns sanitized list', async () => {
      const { authUserModel, service } = createService(0);
      const mockUsers = [
        {
          _id: 'u1',
          institutionalCode: 'GV001',
          name: 'Giảng Viên Một',
          institutionalEmail: 'gv1@iuh.edu.vn',
          role: 'MAJOR_HEAD',
        },
      ];
      authUserModel.find.mockReturnValue({
        select: () => ({
          limit: () => ({
            lean: () => ({
              exec: jest.fn().mockResolvedValue(mockUsers),
            }),
          }),
        }),
      });

      const result = await service.searchShareUsers(systemAdministrator, 'Một');
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toEqual({
        id: 'u1',
        institutionalCode: 'GV001',
        name: 'Giảng Viên Một',
        email: 'gv1@iuh.edu.vn',
        role: 'MAJOR_HEAD',
      });
      expect(authUserModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] },
        }),
      );
    });
  });
});
