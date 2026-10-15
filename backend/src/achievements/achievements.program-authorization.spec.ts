import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn(), pre: jest.fn() }),
  },
}));

const programId = '01991f90-5f6b-7000-8000-000000000001';

function query(result: unknown) {
  return {
    exec: jest.fn().mockResolvedValue(result),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
  };
}

function createService(cycleProgramId: string) {
  const achievementFileModel = {
    findOne: jest.fn().mockReturnValue(query({ achievementId: 'achievement-1' })),
  };
  const studentAchievementModel = {
    findById: jest.fn().mockReturnValue(query({ _id: 'achievement-1', studentId: 'student-1' })),
  };
  const applicationAchievementModel = {
    find: jest.fn().mockReturnValue(query([{ applicationId: 'application-1' }])),
  };
  const applicationModel = {
    find: jest.fn().mockReturnValue(query([{ evaluationCycleId: 'cycle-1' }])),
  };
  const evaluationCycleModel = {
    find: jest.fn().mockReturnValue(query([{ programId: cycleProgramId }])),
  };
  const fileModel = {
    findOne: jest.fn().mockReturnValue(
      query({
        mimeType: 'application/pdf',
        originalName: 'evidence.pdf',
        storageKey: 'evidence.pdf',
      }),
    ),
  };
  const minioStorageService = {
    isEnabled: jest.fn().mockReturnValue(true),
    getFileStream: jest.fn().mockReturnValue({ pipe: jest.fn() }),
  };
  return new AchievementsService(
    {} as never,
    {} as never,
    studentAchievementModel as never,
    fileModel as never,
    achievementFileModel as never,
    {} as never,
    applicationModel as never,
    applicationAchievementModel as never,
    {} as never,
    {} as never,
    {} as never,
    evaluationCycleModel as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    minioStorageService as never,
    { get: jest.fn().mockReturnValue('C:\\tmp') } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {
      notifyApplicationSubmitted: jest.fn(),
      notifyApplicationApproved: jest.fn(),
      notifyApplicationRejected: jest.fn(),
    } as never,
    {} as never,
  );
}

const coordinator: AuthUser = {
  createdAt: null,
  email: 'coordinator@example.edu.vn',
  facultyCodes: [],
  id: 'coordinator-1',
  institutionalCode: 'coordinator-1',
  majorCodes: [],
  name: 'Coordinator',
  programIds: [programId],
  roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
};

describe('AchievementsService Program authorization', () => {
  it('allows evidence download through an assigned Program UUID', async () => {
    await expect(
      createService(programId).getEvidenceDownload(coordinator, 'file-1'),
    ).resolves.toEqual(expect.objectContaining({ originalName: 'evidence.pdf' }));
  });

  it('denies evidence download when the cycle Program UUID is not assigned', async () => {
    await expect(
      createService('01991f90-5f6b-7000-8000-000000000002').getEvidenceDownload(
        coordinator,
        'file-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
