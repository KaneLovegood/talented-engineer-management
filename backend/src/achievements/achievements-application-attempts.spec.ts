import { NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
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

describe('AchievementsService - application attempts', () => {
  let service: AchievementsService;
  let evaluationCycleModel: any;
  let applicationModel: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('application attempts and submission evidence', () => {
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

    const queryChain = (value: unknown) => ({
      exec: jest.fn().mockResolvedValue(value),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
    });

    const stubResponseMapping = () => {
      (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(queryChain([]));
      (service as any).criterionModel = { find: jest.fn().mockReturnValue(queryChain([])) };
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue(queryChain(null)),
      };
      (service as any).ruleSetModel = { findById: jest.fn().mockReturnValue(queryChain(null)) };
      (service as any).facultyModel = { findById: jest.fn().mockReturnValue(queryChain(null)) };
      (service as any).programModel = { findById: jest.fn().mockReturnValue(queryChain(null)) };
      evaluationCycleModel.findById.mockReturnValue(queryChain(openCycle));
      applicationModel.findById.mockReturnValue(
        queryChain({
          _id: 'app-new',
          applicationForm: {},
          attemptNumber: 2,
          scoreBreakdown: [],
          status: 'DRAFT',
          submittedAt: null,
        }),
      );
      applicationModel.create = jest.fn().mockResolvedValue([]);
    };

    beforeEach(() => {
      jest
        .spyOn(ApplicationLookupService.prototype, 'loadCycleForStudent')
        .mockResolvedValue(openCycle as never);
      jest.spyOn(ApplicationLookupService.prototype, 'getCycleCriteria').mockResolvedValue([]);
      stubResponseMapping();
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

    it('blocks a first submission while intake is paused for a draft saved earlier', async () => {
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'loadCycleForStudent')
        .mockResolvedValue({
          ...openCycle,
          intakePaused: true,
        } as never);
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          attemptNumber: 1,
          status: 'DRAFT',
          submittedAt: null,
        }),
      );

      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'CYCLE_INTAKE_PAUSED' },
      });
    });

    it('blocks a draft that only carries a criteria-resubmission flag', async () => {
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'loadCycleForStudent')
        .mockResolvedValue({
          ...openCycle,
          intakePaused: true,
        } as never);
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          attemptNumber: 1,
          requiresCriteriaResubmission: true,
          status: 'DRAFT',
          submittedAt: null,
        }),
      );

      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'CYCLE_INTAKE_PAUSED' },
      });
    });

    it('keeps an already submitted record suppliable while intake is paused', async () => {
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'loadCycleForStudent')
        .mockResolvedValue({
          ...openCycle,
          intakePaused: true,
        } as never);
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          applicationForm: {},
          attemptNumber: 1,
          status: 'NEEDS_SUPPLEMENT',
          submissionMethod: 'ONLINE',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      // Past the pause gate: it fails later on the empty form, not on the pause.
      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_FORM_INCOMPLETE' },
      });
    });

    it('lets a rejected record resubmit on the same application instead of forcing re-application', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          attemptNumber: 1,
          status: 'REJECTED',
          submittedAt: new Date(),
        }),
      );

      // Vượt qua cổng quyền nộp trên cùng hồ sơ (không còn APPLICATION_NOT_SUBMITTABLE),
      // dừng ở bước validate nội dung đơn.
      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_FORM_INCOMPLETE' },
      });
    });

    it('clones a rejected record into a new draft without touching the rejected one', async () => {
      const rejected = {
        _id: 'app-1',
        applicationForm: { fullName: 'Student' },
        applicationPdfFileId: 'pdf-1',
        attemptNumber: 1,
        decisionReason: 'Không đủ điểm',
        paperFormFileId: 'paper-1',
        result: 'NOT_ADMITTED',
        scoreBreakdown: [{ criterionCode: 'GPA', score: 1 }],
        status: 'REJECTED',
        studentProfileSnapshot: { fullName: 'Student' },
        submissionMethod: 'PAPER',
        submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        totalScore: 1,
      };
      applicationModel.findOne.mockReturnValue(queryChain(rejected));
      applicationModel.countDocuments = jest.fn().mockReturnValue(queryChain(0));
      applicationModel.create = jest.fn().mockResolvedValue([{}]);
      applicationModel.updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
      (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(queryChain([]));
      (service as any).applicationAchievementModel.insertMany = jest.fn().mockResolvedValue([]);

      await service.reapplyApplication(student, 'cycle-1');

      const [[clone]] = applicationModel.create.mock.calls[0] as [Array<Record<string, unknown>>];
      expect(clone).toMatchObject({
        attemptNumber: 2,
        applicationPdfFileId: null,
        paperFormFileId: null,
        paperReceivedAt: null,
        sourceApplicationId: 'app-1',
        status: 'DRAFT',
        submissionMethod: 'PAPER',
        submittedAt: null,
      });
      expect(clone._id).not.toBe('app-1');
      expect(clone.applicationForm).toEqual(rejected.applicationForm);
      expect(clone.scoreBreakdown).toBeUndefined();
      expect(applicationModel.updateOne).not.toHaveBeenCalled();
    });

    it('clones only evidence selections that still match the current criteria', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({ _id: 'app-1', applicationForm: {}, attemptNumber: 1, status: 'REJECTED' }),
      );
      applicationModel.countDocuments = jest.fn().mockReturnValue(queryChain(0));
      applicationModel.create = jest.fn().mockResolvedValue([{}]);
      const insertMany = jest.fn().mockResolvedValue([]);
      (service as any).applicationAchievementModel.insertMany = insertMany;
      (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(
        queryChain([
          {
            _id: 'link-gpa',
            applicationId: 'app-1',
            criterionCode: 'GPA',
            reviewStatus: 'APPROVED',
            reviewerComment: 'Đạt',
            sourceAchievementId: 'ach-1',
          },
          {
            _id: 'link-retired',
            applicationId: 'app-1',
            criterionCode: 'RETIRED_CRITERION',
            reviewStatus: 'APPROVED',
            sourceAchievementId: 'ach-2',
          },
        ]),
      );
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria')
        .mockResolvedValue([{ code: 'GPA' }]);

      await service.reapplyApplication(student, 'cycle-1');

      const [[clone]] = applicationModel.create.mock.calls[0] as [Array<Record<string, unknown>>];
      const rows = insertMany.mock.calls[0][0] as Array<Record<string, unknown>>;
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        applicationId: clone._id,
        criterionCode: 'GPA',
        reviewStatus: 'PENDING',
        reviewerComment: null,
      });
      expect(rows[0]._id).not.toBe('link-gpa');
    });

    it('allows preparing the draft while intake is paused', async () => {
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'loadCycleForStudent')
        .mockResolvedValue({
          ...openCycle,
          intakePaused: true,
        } as never);
      applicationModel.findOne.mockReturnValue(
        queryChain({ _id: 'app-1', attemptNumber: 1, status: 'REJECTED' }),
      );
      applicationModel.countDocuments = jest.fn().mockReturnValue(queryChain(0));
      applicationModel.create = jest.fn().mockResolvedValue([{}]);
      (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(queryChain([]));

      await expect(service.reapplyApplication(student, 'cycle-1')).resolves.toBeDefined();
      const [lockFilter] = evaluationCycleModel.updateOne.mock.lastCall as [
        Record<string, unknown>,
      ];
      expect(lockFilter).not.toHaveProperty('intakePaused');
    });

    it('refuses a second re-application in the same cycle', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({ _id: 'app-2', attemptNumber: 2, status: 'REJECTED' }),
      );

      await expect(service.reapplyApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_REAPPLY_LIMIT_REACHED' },
      });
      expect(applicationModel.create).not.toHaveBeenCalled();
    });

    it('refuses a re-application that races another one', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({ _id: 'app-1', attemptNumber: 1, status: 'REJECTED' }),
      );
      applicationModel.countDocuments = jest.fn().mockReturnValue(queryChain(1));

      await expect(service.reapplyApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_REAPPLY_CONFLICT' },
      });
    });

    it('reports a conflict when two re-applications hit the unique attempt index', async () => {
      applicationModel.findOne.mockReturnValue(
        queryChain({ _id: 'app-1', attemptNumber: 1, status: 'REJECTED' }),
      );
      applicationModel.countDocuments = jest.fn().mockReturnValue(queryChain(0));
      applicationModel.create = jest
        .fn()
        .mockRejectedValue(Object.assign(new Error('E11000 duplicate key'), { code: 11000 }));
      (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(queryChain([]));

      await expect(service.reapplyApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_REAPPLY_CONFLICT' },
      });
    });
  });
});
