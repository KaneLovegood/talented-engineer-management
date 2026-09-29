import type { AuthUser } from '../auth/auth.types';
import { ForbiddenDomainError, ValidationDomainError } from '../common/errors/domain.error';
import { UsersService } from './users.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));

const programId = '01991f90-5f6b-7000-8000-000000000001';

const systemAdministrator: AuthUser = {
  createdAt: null,
  email: 'admin@example.edu.vn',
  facultyCodes: [],
  id: 'admin-1',
  institutionalCode: 'admin-1',
  majorCodes: [],
  name: 'System Administrator',
  programIds: [],
  roleCodes: ['SYSTEM_ADMINISTRATOR'],
};

function createService(programCount: number) {
  const countActiveProgramsByIds = jest.fn().mockResolvedValue(programCount);
  const programsService = {
    countActiveProgramsByIds,
  };
  const scoringService = {};
  const usersRepository = {
    createUser: jest.fn(),
    findByIdentifier: jest.fn(),
    findById: jest.fn(),
    updateUser: jest.fn(),
  };
  const rolePermissionModel = {
    findOne: jest.fn().mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
    }),
  };
  const service = new UsersService(
    {} as never,
    {} as never,
    rolePermissionModel as never,
    {} as never,
    usersRepository as never,
    programsService as never,
    scoringService as never,
  );

  return { countActiveProgramsByIds, service, usersRepository };
}

describe('UsersService Program assignments', () => {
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
});
