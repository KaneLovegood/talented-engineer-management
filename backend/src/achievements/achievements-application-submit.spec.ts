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

describe('AchievementsService - application submission', () => {
  let service: AchievementsService;
  let evaluationCycleModel: any;
  let applicationModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    session = harness.session;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('blocks a first submission while intake is paused but lets an already submitted record through', async () => {
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ intakePaused: false }),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
    });

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: false, operation: 'SUBMIT' },
      session,
    );
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({
        applicationEndAt: { $gt: expect.any(Date) },
        intakePaused: { $ne: true },
      }),
      { $inc: { reviewRevision: 1 } },
      { session },
    );

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: true, operation: 'SUBMIT' },
      session,
    );
    expect(evaluationCycleModel.updateOne.mock.lastCall[0]).not.toHaveProperty('intakePaused');
  });

  it('ignores a paused intake when saving a draft or re-applying', async () => {
    for (const operation of ['SAVE_DRAFT', 'REAPPLY']) {
      await (service as any).lockCycleSubmission(
        'cycle-1',
        { hasSubmittedSuccessfully: false, operation },
        session,
      );
      expect(evaluationCycleModel.updateOne.mock.lastCall[0]).not.toHaveProperty('intakePaused');
    }
  });

  it('reports a paused intake instead of a generic closed cycle when a first submission is blocked', async () => {
    evaluationCycleModel.updateOne.mockResolvedValueOnce({ matchedCount: 0 });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ intakePaused: true }),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
    });

    await expect(
      (service as any).lockCycleSubmission(
        'cycle-1',
        { hasSubmittedSuccessfully: false, operation: 'SUBMIT' },
        session,
      ),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_INTAKE_PAUSED' } });
  });

  it('lets a resubmission through after intake closes while review remains active', async () => {
    evaluationCycleModel.updateOne
      .mockResolvedValueOnce({ matchedCount: 0 })
      .mockResolvedValueOnce({ matchedCount: 1 });

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: true, operation: 'SUBMIT' },
      session,
    );
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: 'cycle-1', status: 'IN_PROGRESS' }),
      { $inc: { reviewRevision: 1 } },
      { session },
    );
  });

  it('lets an existing submitted record save after intake closes while review remains active', async () => {
    evaluationCycleModel.updateOne
      .mockResolvedValueOnce({ matchedCount: 0 })
      .mockResolvedValueOnce({ matchedCount: 1 });

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: true, operation: 'SAVE_DRAFT' },
      session,
    );
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: 'cycle-1', status: 'IN_PROGRESS' }),
      { $inc: { reviewRevision: 1 } },
      { session },
    );
  });

  it('still blocks brand new applications after the cycle ended', async () => {
    evaluationCycleModel.updateOne.mockResolvedValue({ matchedCount: 0 });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ intakePaused: false }),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
    });

    for (const lock of [
      { hasSubmittedSuccessfully: false, operation: 'SUBMIT' },
      { hasSubmittedSuccessfully: false, operation: 'SAVE_DRAFT' },
      { hasSubmittedSuccessfully: true, operation: 'REAPPLY' },
    ]) {
      await expect(
        (service as any).lockCycleSubmission('cycle-1', lock, session),
      ).rejects.toMatchObject({ response: { code: 'CYCLE_NOT_ACCEPTING_APPLICATIONS' } });
    }
    // Không có lượt nới lỏng nào được thử cho hồ sơ mới (mỗi lock đúng 1 lần gọi).
    expect(evaluationCycleModel.updateOne).toHaveBeenCalledTimes(3);
  });

  describe('submitApplication validation', () => {
    const studentUser = {
      id: 'student-1',
      roleCodes: ['STUDENT'],
      programIds: ['prog-1'],
    } as unknown as AuthUser;

    const makeChain = (val: any) => ({
      session: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(val),
    });

    const baseCycle = {
      _id: 'cycle-1',
      status: 'IN_PROGRESS',
      applicationStartAt: new Date(Date.now() - 86400000),
      applicationEndAt: new Date(Date.now() + 86400000),
      scoringRuleSetVersionId: 'version-1',
    };

    const mandatoryCriterion = {
      _id: 'crit-gpa',
      code: 'GPA',
      name: 'Äiá»ƒm GPA',
      isMandatory: true,
      inputSchema: [
        { key: 'gpa', label: 'Äiá»ƒm GPA', type: 'number', required: true, mapsTo: 'GPA' },
      ],
      scoring: {
        groups: [
          {
            id: 'gpa-group',
            fieldKey: 'gpa',
            method: 'LINEAR',
            linear: { threshold: 2.5, baseScore: 0, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
          },
        ],
      },
    };

    const mockApp = {
      _id: 'app-1',
      studentId: 'student-1',
      evaluationCycleId: 'cycle-1',
      status: 'DRAFT',
      submissionMethod: 'ONLINE',
      applicationForm: {
        fullName: 'Nguyá»…n VÄƒn A',
        dateOfBirth: '2002-01-01',
        studentCode: 'SV12345',
        className: 'K65-CLC',
        cohortCode: 'K65',
        majorName: 'Khoa há»c mÃ¡y tÃ­nh',
        facultyName: 'CÃ´ng nghá»‡ thÃ´ng tin',
        commitmentAccepted: true,
      },
      save: jest.fn().mockResolvedValue(true),
    };

    beforeEach(() => {
      jest
        .spyOn(ApplicationLookupService.prototype as any, 'loadCycleForStudent')
        .mockResolvedValue(baseCycle as any);
      evaluationCycleModel.findById.mockReturnValue(makeChain(baseCycle));
    });

    it('rejects submission if mandatory criteria are missing', async () => {
      applicationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockApp),
        session: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(makeChain([mandatoryCriterion])),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
      };
      (service as any).studentAchievementModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
      };

      await expect(service.submitApplication(studentUser, 'cycle-1')).rejects.toMatchObject({
        response: {
          code: 'MANDATORY_CRITERIA_MISSING',
        },
      });
    });

    it('rejects submission if a criterion holds more than one achievement', async () => {
      applicationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...mockApp,
          draftSelections: [{ achievementIds: ['ach-1', 'ach-2'], criterionCode: 'GPA' }],
        }),
        session: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(makeChain([mandatoryCriterion])),
      };

      await expect(service.submitApplication(studentUser, 'cycle-1')).rejects.toMatchObject({
        response: {
          code: 'CRITERION_SINGLE_DECLARATION_ONLY',
        },
      });
    });

    it('rejects submission if required declaration attribute is missing', async () => {
      applicationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockApp),
        session: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(makeChain([mandatoryCriterion])),
      };
      (service as any).ruleSetVersionModel = {
        findById: jest
          .fn()
          .mockReturnValue(makeChain({ _id: 'version-1', scoringPolicy: 'SUBMITTED_ONLY' })),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue(
          makeChain([
            {
              criterionCode: 'GPA',
              sourceAchievementId: 'ach-1',
              achievementSnapshot: { attributes: {} },
            },
          ]),
        ),
      };
      (service as any).studentAchievementModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
        findOne: jest.fn().mockReturnValue(
          makeChain({
            _id: 'ach-1',
            achievementTypeId: 'type-gpa',
            attributes: {},
            issuedDate: '2024-01-01',
            issuer: 'IUH',
            level: null,
            numericValue: null,
            status: 'PENDING',
            textValue: null,
            title: 'Bảng điểm',
          }),
        ),
      };

      await expect(service.submitApplication(studentUser, 'cycle-1')).rejects.toMatchObject({
        response: {
          code: 'CRITERION_DECLARATION_INVALID',
        },
      });
    });

    it('rejects submission if declaration has no valid evidence file owned by student', async () => {
      applicationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockApp),
        session: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(makeChain([mandatoryCriterion])),
      };
      (service as any).ruleSetVersionModel = {
        findById: jest
          .fn()
          .mockReturnValue(makeChain({ _id: 'version-1', scoringPolicy: 'SUBMITTED_ONLY' })),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue(
          makeChain([
            {
              criterionCode: 'GPA',
              sourceAchievementId: 'ach-1',
              achievementSnapshot: { attributes: { gpa: 3.5 } },
            },
          ]),
        ),
      };
      (service as any).studentAchievementModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
        findOne: jest.fn().mockReturnValue(
          makeChain({
            _id: 'ach-1',
            achievementTypeId: 'type-gpa',
            attributes: { gpa: 3.5 },
            issuedDate: '2024-01-01',
            issuer: 'IUH',
            level: null,
            numericValue: 3.5,
            status: 'PENDING',
            textValue: null,
            title: 'Bảng điểm',
          }),
        ),
      };
      (service as any).achievementFileModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
      };

      await expect(service.submitApplication(studentUser, 'cycle-1')).rejects.toMatchObject({
        response: {
          code: 'CRITERION_EVIDENCE_REQUIRED',
        },
      });
    });

    it('rejects submission if declaration matches no scoring rule when policy is SUBMITTED_ONLY', async () => {
      applicationModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockApp),
        session: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(makeChain([mandatoryCriterion])),
      };
      (service as any).ruleSetVersionModel = {
        findById: jest
          .fn()
          .mockReturnValue(makeChain({ _id: 'version-1', scoringPolicy: 'SUBMITTED_ONLY' })),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue(
          makeChain([
            {
              criterionCode: 'GPA',
              sourceAchievementId: 'ach-1',
              achievementSnapshot: { attributes: { gpa: 1.0 } },
            },
          ]),
        ),
      };
      (service as any).studentAchievementModel = {
        find: jest.fn().mockReturnValue(makeChain([])),
        findOne: jest.fn().mockReturnValue(
          makeChain({
            _id: 'ach-1',
            achievementTypeId: 'type-gpa',
            attributes: { gpa: 1.0 },
            issuedDate: '2024-01-01',
            issuer: 'IUH',
            level: null,
            numericValue: 1.0,
            status: 'PENDING',
            textValue: null,
            title: 'Bảng điểm',
          }),
        ),
      };
      (service as any).achievementFileModel = {
        find: jest.fn().mockReturnValue(makeChain([{ fileId: 'file-1' }])),
      };
      (service as any).fileModel = {
        find: jest.fn().mockReturnValue(makeChain([{ _id: 'file-1', uploadedBy: 'student-1' }])),
      };

      await expect(service.submitApplication(studentUser, 'cycle-1')).rejects.toMatchObject({
        response: {
          code: 'CRITERION_RULE_UNMATCHED',
        },
      });
    });
  });
});
