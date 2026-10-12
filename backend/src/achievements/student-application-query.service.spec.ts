import { NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import {
  type AchievementsTestMocks,
  createAchievementsMocks,
  queryChain,
} from './achievements-test-setup';
import { ApplicationLookupService } from './services/application-lookup.service';
import { ApplicationViewService } from './services/application-view.service';
import { StudentApplicationQueryService } from './services/student-application-query.service';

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

describe('StudentApplicationQueryService', () => {
  let service: StudentApplicationQueryService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let evaluationCycleModel: any;
  let programModel: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, evaluationCycleModel, programModel } = mocks);
    mocks.ruleSetVersionModel.findById = jest.fn().mockReturnValue(queryChain(null));
    mocks.ruleSetModel.findById = jest.fn().mockReturnValue(queryChain(null));
    mocks.facultyModel.findById = jest.fn().mockReturnValue(queryChain(null));
    const lookups = new ApplicationLookupService(
      mocks.evaluationCycleModel as never,
      mocks.applicationModel as never,
      mocks.programModel as never,
      mocks.programEnrollmentModel as never,
      mocks.criterionModel as never,
      mocks.connection as never,
      mocks.studentModel as never,
    );
    const views = new ApplicationViewService(
      mocks.applicationAchievementModel as never,
      mocks.evaluationCycleModel as never,
      mocks.ruleSetVersionModel as never,
      mocks.ruleSetModel as never,
      mocks.programModel as never,
      mocks.facultyModel as never,
      mocks.criterionModel as never,
      mocks.programEnrollmentModel as never,
      lookups,
    );
    service = new StudentApplicationQueryService(
      mocks.applicationModel as never,
      mocks.evaluationCycleModel as never,
      mocks.programModel as never,
      mocks.majorModel as never,
      mocks.facultyModel as never,
      mocks.studentAchievementModel as never,
      mocks.achievementTypeModel as never,
      mocks.ruleSetModel as never,
      mocks.ruleSetVersionModel as never,
      mocks.connection as never,
      lookups,
      views,
    );
  });

  // afterEach(() => {
  //   jest.restoreAllMocks();
  // });

  describe('getAdmissionCycles', () => {
    it('filters programs by student cohort derived from MSSV', async () => {
      const k18Student: AuthUser = {
        createdAt: null,
        email: 'hao@student.iuh.edu.vn',
        facultyCodes: ['FIT'],
        id: 'student-k18',
        institutionalCode: '22684551',
        majorCodes: ['KTPM'],
        name: 'Trinh Quang Toan Hao',
        programIds: [],
        roleCodes: ['STUDENT'],
      };

      const now = new Date();
      programModel.find = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue([
                { _id: 'prog-k18', code: 'K18', facultyId: 'FIT', name: 'KSTN K18' },
              ]),
          }),
        }),
      });

      evaluationCycleModel.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest
            .fn()
            .mockResolvedValue([
              { _id: 'cycle-k18', applicationEndAt: new Date(now.getTime() + 10000) },
            ]),
        }),
      });

      jest.spyOn(StudentApplicationQueryService.prototype, 'getAdmissionCycle').mockResolvedValue({
        id: 'cycle-k18',
        name: 'K18 Cycle',
      } as any);

      const cycles = await service.getAdmissionCycles(k18Student);

      expect(programModel.find).toHaveBeenCalledWith(
        expect.objectContaining({
          $or: expect.arrayContaining([
            expect.objectContaining({
              entryCohortCode: expect.any(Object),
              majorCode: { $in: ['KTPM'] },
            }),
          ]),
        }),
      );
      expect(cycles).toHaveLength(1);
      expect(cycles[0].id).toBe('cycle-k18');
    });
  });

  describe('my applications', () => {
    const student: AuthUser = {
      createdAt: null,
      email: 'student@example.com',
      facultyCodes: [],
      id: 'student-1',
      institutionalCode: 'student-1',
      majorCodes: [],
      name: 'Student',
      programIds: ['program-1'],
      roleCodes: ['STUDENT'],
    };

    const openCycle = {
      _id: 'cycle-1',
      allowPaperSubmission: false,
      applicationEndAt: new Date(Date.now() + 86_400_000),
      applicationStartAt: new Date(Date.now() - 86_400_000),
      intakePaused: false,
      programId: 'program-1',
      scoringRuleSetVersionId: 'version-1',
      status: 'IN_PROGRESS',
      type: 'ADMISSION',
    };

    beforeEach(() => {
      jest
        .spyOn(ApplicationLookupService.prototype, 'loadCycleForStudent')
        .mockResolvedValue(openCycle as never);
      jest.spyOn(ApplicationLookupService.prototype, 'getCycleCriteria').mockResolvedValue([]);
      evaluationCycleModel.findById.mockReturnValue(queryChain(openCycle));
      programModel.findById = jest.fn().mockReturnValue(queryChain(null));
    });

    it('returns an empty draft object when the student never applied', async () => {
      applicationModel.findOne.mockReturnValue(queryChain(null));

      const response = await service.getMyApplication(student, 'cycle-1');

      expect(response).toMatchObject({
        attemptNumber: 0,
        canReapply: false,
        hasSubmittedSuccessfully: false,
        id: null,
        submittedAt: null,
      });
    });

    it('does not treat a saved draft as submitted even with a criteria-resubmission flag', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          attemptNumber: 1,
          requiresCriteriaResubmission: true,
          scoreBreakdown: [],
          status: 'DRAFT',
          submittedAt: null,
        }),
      );

      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        canReapply: false,
        hasSubmittedSuccessfully: false,
        id: 'app-1',
      });
    });

    it('allows exactly one re-application per cycle', async () => {
      const rejected = (attemptNumber: number) =>
        queryChain({
          _id: `app-${attemptNumber}`,
          attemptNumber,
          scoreBreakdown: [],
          status: 'REJECTED',
          submittedAt: new Date(),
        });

      applicationModel.findOne.mockReturnValue(rejected(1));
      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        canReapply: false,
        hasSubmittedSuccessfully: true,
      });

      applicationModel.findOne.mockReturnValue(rejected(2));
      await expect(service.getMyApplication(student, 'cycle-1')).resolves.toMatchObject({
        attemptNumber: 2,
        canReapply: false,
        hasSubmittedSuccessfully: true,
      });
    });

    it('opens the exact historical record by id and checks ownership', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-old',
          attemptNumber: 1,
          scoreBreakdown: [],
          status: 'REJECTED',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      const response = await service.getMyApplicationById(student, 'app-old');

      expect(response.id).toBe('app-old');
      expect(response.attemptNumber).toBe(1);
      expect(applicationModel.findOne).toHaveBeenCalledWith({
        _id: 'app-old',
        studentId: 'student-1',
      });
    });

    it('refuses an application id owned by another student', async () => {
      applicationModel.findOne.mockReturnValue(queryChain(null));

      await expect(service.getMyApplicationById(student, 'app-other')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
