import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';
import { ApplicationLookupService } from './services/application-lookup.service';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

describe('ApplicationLookupService', () => {
  let service: ApplicationLookupService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let evaluationCycleModel: any;
  let programModel: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, evaluationCycleModel, programModel } = mocks);
    service = new ApplicationLookupService(
      mocks.evaluationCycleModel as never,
      mocks.applicationModel as never,
      mocks.programModel as never,
      mocks.programEnrollmentModel as never,
      mocks.criterionModel as never,
      mocks.connection as never,
      mocks.studentModel as never,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('loadCycleForStudent', () => {
    const user: AuthUser = {
      id: 'student-1',
      name: 'Student',
      email: 'student@example.com',
      institutionalCode: 'student',
      roleCodes: ['STUDENT'],
      facultyCodes: [],
      majorCodes: ['CS'],
      programIds: ['program-1'],
      createdAt: null,
    };

    it('should throw NotFoundException if cycle is not found', async () => {
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.loadCycleForStudent(user, 'invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if user is not eligible for cycle program', async () => {
      const now = new Date();
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-2',
          applicationStartAt: new Date(now.getTime() - 10000),
          applicationEndAt: new Date(now.getTime() + 10000),
          status: 'IN_PROGRESS',
        }),
      });
      programModel.findById.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'program-2', majorCode: 'OTHER' }),
        }),
      });

      await expect(service.loadCycleForStudent(user, 'cycle-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException if student cohort does not match program cohort and has no application', async () => {
      const k18User: AuthUser = {
        ...user,
        institutionalCode: '22684551',
        majorCodes: ['CS'],
        programIds: [],
      };
      const now = new Date();
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-k21',
          applicationEndAt: new Date(now.getTime() + 10000),
          applicationStartAt: new Date(now.getTime() - 10000),
          programId: 'prog-k21',
          status: 'IN_PROGRESS',
        }),
      });
      programModel.findById.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: 'prog-k21',
            entryCohortCode: 'K21',
            majorCode: 'CS',
          }),
        }),
      });
      applicationModel.exists.mockResolvedValue(false);

      await expect(service.loadCycleForStudent(k18User, 'cycle-k21')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should allow student to load cycle if cohort matches program cohort', async () => {
      const k18User: AuthUser = {
        ...user,
        institutionalCode: '22684551',
        majorCodes: ['CS'],
        programIds: [],
      };
      const now = new Date();
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-k18',
          applicationEndAt: new Date(now.getTime() + 10000),
          applicationStartAt: new Date(now.getTime() - 10000),
          programId: 'prog-k18',
          status: 'IN_PROGRESS',
        }),
      });
      programModel.findById.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: 'prog-k18',
            entryCohortCode: 'K18',
            majorCode: 'CS',
          }),
        }),
      });

      const loaded = await service.loadCycleForStudent(k18User, 'cycle-k18');
      expect(loaded._id).toBe('cycle-k18');
    });
  });
});
