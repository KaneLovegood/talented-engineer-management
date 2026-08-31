import { BadRequestException, ConflictException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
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
  const countDocuments = jest.fn().mockReturnValue({
    exec: jest.fn().mockResolvedValue(programCount),
  });
  const usersRepository = {
    createUser: jest.fn(),
    findByIdentifier: jest.fn(),
    findById: jest.fn(),
  };
  const service = new UsersService(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    { countDocuments } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    usersRepository as never,
  );

  return { countDocuments, service, usersRepository };
}

describe('UsersService Program assignments', () => {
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
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(usersRepository.createUser).not.toHaveBeenCalled();
  });

  it('rejects a Program UUID outside a Major Head scope before adding a coordinator', async () => {
    const { countDocuments, service, usersRepository } = createService(0);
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
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(countDocuments).toHaveBeenCalledWith({
      _id: { $in: [programId] },
      majorCode: { $in: ['SE'] },
    });
    expect(usersRepository.createUser).not.toHaveBeenCalled();
  });

  it('rejects a role update that would cross the person-type boundary', async () => {
    const { service, usersRepository } = createService(1);
    usersRepository.findById.mockResolvedValue({
      id: 'student-1',
      personType: 'STUDENT',
      role: 'STUDENT',
    });

    await expect(service.updateUser(systemAdministrator, 'student-1', { role: 'MAJOR_HEAD' })).rejects.toMatchObject({
      response: { code: 'PERSON_TYPE_ROLE_CONFLICT' },
    });
  });
});
