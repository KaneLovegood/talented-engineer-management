import { ConflictException } from '@nestjs/common';

import type { AuthUser, AuthUserRecord } from '../auth/auth.types';
import { ProfileService } from './profile.service';

const user: AuthUser = {
  createdAt: null,
  email: 'person@example.edu.vn',
  facultyCodes: ['FIT'],
  id: 'user-1',
  institutionalCode: 'person-1',
  majorCodes: ['SE'],
  name: 'Person',
  programIds: [],
  roleCodes: ['STUDENT'],
};

function profileQuery(profile: unknown) {
  return { select: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(profile) }) };
}

function createService(record: AuthUserRecord, profile: unknown) {
  const studentProfileModel = { findOne: jest.fn(() => profileQuery(profile)) };
  const staffProfileModel = { findOne: jest.fn(() => profileQuery(profile)) };
  const usersRepository = { findById: jest.fn().mockResolvedValue(record) };
  return {
    service: new ProfileService(
      {} as never,
      studentProfileModel as never,
      staffProfileModel as never,
      {} as never,
      {} as never,
      usersRepository as never,
    ),
    staffProfileModel,
    studentProfileModel,
  };
}

function profileRecord(personType: 'STUDENT' | 'STAFF', role: AuthUserRecord['role']): AuthUserRecord {
  return {
    createdAt: '2026-08-31T00:00:00.000Z',
    email: user.email,
    facultyCodes: user.facultyCodes,
    id: user.id,
    institutionalCode: user.institutionalCode,
    majorCodes: user.majorCodes,
    name: user.name,
    personType,
    programIds: user.programIds,
    role,
    status: 'ACTIVE',
  };
}

describe('ProfileService', () => {
  it('returns only the current student profile', async () => {
    const { service, studentProfileModel } = createService(
      profileRecord('STUDENT', 'STUDENT'),
      {
        avatarStorageKey: 'avatar.webp',
        cohort: 'K22',
        dateOfBirth: new Date('2004-01-02T00:00:00.000Z'),
        majorId: 'major-1',
        phone: '0901234567',
        studentCode: 'student-1',
        updatedAt: new Date('2026-08-31T00:00:00.000Z'),
      },
    );

    await expect(service.getOwnProfile(user)).resolves.toMatchObject({
      avatarUrl: '/api/users/me/profile/avatar?v=1788134400000',
      personType: 'STUDENT',
      student: { cohort: 'K22', majorId: 'major-1', studentCode: 'student-1' },
      userId: user.id,
    });
    expect(studentProfileModel.findOne).toHaveBeenCalledWith({ userId: user.id });
  });

  it('selects the staff collection for a staff user', async () => {
    const staffUser: AuthUser = { ...user, roleCodes: ['MAJOR_HEAD'] };
    const { service, staffProfileModel } = createService(
      profileRecord('STAFF', 'MAJOR_HEAD'),
      { updatedAt: new Date('2026-08-31T00:00:00.000Z') },
    );

    await expect(service.getOwnProfile(staffUser)).resolves.toMatchObject({
      personType: 'STAFF',
      student: null,
    });
    expect(staffProfileModel.findOne).toHaveBeenCalledWith({ userId: user.id });
  });

  it('does not silently initialize a missing profile', async () => {
    const { service } = createService(
      profileRecord('STUDENT', 'STUDENT'),
      null,
    );

    await expect(service.getOwnProfile(user)).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an invalid avatar before changing the profile', async () => {
    const { service } = createService(
      profileRecord('STUDENT', 'STUDENT'),
      { updatedAt: new Date('2026-08-31T00:00:00.000Z') },
    );

    await expect(service.updateAvatar(user, { buffer: Buffer.from('not-an-image') })).rejects.toMatchObject({
      response: { code: 'AVATAR_INVALID_FORMAT' },
    });
  });

  it('does not return an avatar when the current profile has none', async () => {
    const { service } = createService(
      profileRecord('STUDENT', 'STUDENT'),
      { updatedAt: new Date('2026-08-31T00:00:00.000Z') },
    );

    await expect(service.getAvatar(user)).rejects.toMatchObject({
      response: { code: 'AVATAR_NOT_FOUND' },
    });
  });
});
