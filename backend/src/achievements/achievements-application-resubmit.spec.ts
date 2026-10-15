import { BadRequestException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
import { ApplicationDraftService } from './services/application-draft.service';
import { ApplicationLookupService } from './services/application-lookup.service';
import { ApplicationViewService } from './services/application-view.service';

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

describe('AchievementsService - resubmission', () => {
  let service: AchievementsService;
  let applicationAchievementModel: any;
  let evaluationCycleModel: any;
  let applicationModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    applicationAchievementModel = harness.applicationAchievementModel;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    session = harness.session;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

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

  it('prevents resubmission from changing an approved achievement', async () => {
    const validForm = {
      className: 'DHHTTT18A',
      cohortCode: 'K18',
      commitmentAccepted: true,
      dateOfBirth: '2004-01-01',
      facultyName: 'Công nghệ thông tin',
      fullName: 'Student',
      majorName: 'Kỹ thuật phần mềm',
      studentCode: '22684551',
    };
    const lockedApp = {
      _id: 'app-1',
      studentId: 'student-1',
      evaluationCycleId: 'cycle-1',
      applicationForm: validForm,
      draftApplicationForm: validForm,
      draftSelections: [{ criterionCode: 'GPA', achievementIds: ['ach-a'] }],
      attemptNumber: 1,
      status: 'REJECTED',
      submissionMethod: 'ONLINE',
      submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      submissionRevision: 1,
    };
    applicationModel.findOne.mockReturnValue(queryChain(lockedApp));
    (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(
      queryChain([
        {
          _id: 'line-a',
          applicationId: 'app-1',
          criterionCode: 'GPA',
          sourceAchievementId: 'ach-a',
          achievementSnapshot: { attributes: { gpa: 3.5 }, files: [] },
          reviewStatus: 'APPROVED',
          reviewerComment: 'Đạt',
        },
      ]),
    );
    (service as any).studentAchievementModel = {
      countDocuments: jest.fn(),
      findOne: jest.fn(() =>
        queryChain({
          _id: 'ach-a',
          title: 'Bảng điểm',
          issuer: 'IUH',
          issuedDate: '2024-01-01',
          numericValue: 3.9,
          textValue: null,
          level: null,
          attributes: { gpa: 3.9 },
          achievementTypeId: 'type-gpa',
          status: 'PENDING',
        }),
      ),
    };
    (service as any).achievementFileModel = {
      find: jest.fn(() => queryChain([{ fileId: 'file-a' }])),
    };
    (service as any).fileModel = {
      find: jest.fn(() =>
        queryChain([{ _id: 'file-a', checksum: 'x', uploadedByUserId: 'student-1' }]),
      ),
    };
    jest
      .spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria')
      .mockResolvedValue([{ code: 'GPA' }]);

    await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' },
    });
  });

  it('rejects a resubmission without changes and without explicit review requests', async () => {
    const validForm = {
      className: 'DHHTTT18A',
      cohortCode: 'K18',
      commitmentAccepted: true,
      dateOfBirth: '2004-01-01',
      facultyName: 'Công nghệ thông tin',
      fullName: 'Student',
      majorName: 'Kỹ thuật phần mềm',
      studentCode: '22684551',
    };
    const unchanged = {
      _id: 'line-a',
      applicationId: 'app-1',
      criterionCode: 'GPA',
      sourceAchievementId: 'ach-a',
      achievementSnapshot: {
        attributes: { gpa: 3.5 },
        files: [{ checksum: 'bbb', fileId: 'file-b' }],
        level: null,
        numericValue: 3.5,
        textValue: null,
      },
      reviewStatus: 'PENDING',
      reviewerComment: null,
    };
    const lockedApp = {
      _id: 'app-1',
      studentId: 'student-1',
      evaluationCycleId: 'cycle-1',
      applicationForm: validForm,
      draftApplicationForm: validForm,
      draftSelections: [{ criterionCode: 'GPA', achievementIds: ['ach-a'] }],
      attemptNumber: 1,
      status: 'PENDING',
      submissionMethod: 'ONLINE',
      submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      submissionRevision: 1,
    };
    applicationModel.findOne.mockReturnValue(queryChain(lockedApp));
    (service as any).applicationAchievementModel.find = jest
      .fn()
      .mockReturnValue(queryChain([unchanged]));
    (service as any).studentAchievementModel = {
      countDocuments: jest.fn(),
      findOne: jest.fn(() =>
        queryChain({
          _id: 'ach-a',
          title: 'Bảng điểm',
          issuer: 'IUH',
          issuedDate: '2024-01-01',
          numericValue: 3.5,
          textValue: null,
          level: null,
          attributes: { gpa: 3.5 },
          achievementTypeId: 'type-gpa',
          status: 'PENDING',
        }),
      ),
    };
    (service as any).achievementFileModel = {
      find: jest.fn(() => queryChain([{ fileId: 'file-b' }])),
    };
    (service as any).fileModel = {
      find: jest.fn(() =>
        queryChain([{ _id: 'file-b', checksum: 'bbb', uploadedByUserId: 'student-1' }]),
      ),
    };
    jest
      .spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria')
      .mockResolvedValue([{ code: 'GPA' }]);

    await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_NO_CHANGES' },
    });
  });

  it('keeps an in-review record in its own status and preserves the submitted mark', async () => {
    const updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
    applicationModel.findOne.mockReturnValue(
      queryChain({
        _id: 'app-1',
        applicationForm: {},
        attemptNumber: 1,
        requiresCriteriaResubmission: true,
        status: 'PENDING',
        submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        studyPlan: null,
        submissionMethod: 'ONLINE',
      }),
    );
    applicationModel.updateOne = updateOne;
    jest
      .spyOn(ApplicationDraftService.prototype as any, 'validateSelections')
      .mockResolvedValue({ profile: [], selections: [] });
    jest
      .spyOn(ApplicationDraftService.prototype, 'replaceApplicationSelections')
      .mockResolvedValue(undefined);
    jest.spyOn(ApplicationViewService.prototype as any, 'mapApplication').mockResolvedValue({});

    await service.saveApplicationDraft(student, 'cycle-1', { selections: [] });

    const [, update] = updateOne.mock.calls[0] as [unknown, { $set: Record<string, unknown> }];
    expect(update.$set.status).toBe('PENDING');
    expect(update.$set).not.toHaveProperty('submittedAt');
  });

  it('persists currentStepId and updates lastSavedAt when saving draft', async () => {
    const updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
    applicationModel.findOne.mockReturnValue(
      queryChain({
        _id: 'app-1',
        applicationForm: {},
        attemptNumber: 1,
        status: 'DRAFT',
        studyPlan: null,
        submissionMethod: 'ONLINE',
      }),
    );
    applicationModel.updateOne = updateOne;
    jest
      .spyOn(ApplicationDraftService.prototype as any, 'validateSelections')
      .mockResolvedValue({ profile: [], selections: [] });
    jest
      .spyOn(ApplicationDraftService.prototype, 'replaceApplicationSelections')
      .mockResolvedValue(undefined);
    jest.spyOn(ApplicationViewService.prototype as any, 'mapApplication').mockResolvedValue({});

    await service.saveApplicationDraft(student, 'cycle-1', {
      currentStepId: 'study-plan',
      selections: [],
    });

    const [, update] = updateOne.mock.calls[0] as [unknown, { $set: Record<string, unknown> }];
    expect(update.$set.currentStepId).toBe('study-plan');
    expect(update.$set.lastSavedAt).toBeInstanceOf(Date);
  });

  it('resets review state when rebuilding selections and dual-writes embedded rows', async () => {
    applicationModel.findById.mockReturnValue(queryChain(null));
    (service as any).applicationAchievementModel.find = jest.fn().mockReturnValue(
      queryChain([
        {
          criterionCode: 'ENG',
          sourceAchievementId: 'ach-old',
          reviewStatus: 'NEEDS_SUPPLEMENT',
          reviewerComment: 'minh chứng mờ',
        },
      ]),
    );
    const deleteMany = jest.fn().mockResolvedValue({ deletedCount: 1 });
    (service as any).applicationAchievementModel.deleteMany = deleteMany;
    const inserted: Array<Record<string, unknown>> = [];
    (service as any).applicationAchievementModel.insertMany = jest
      .fn()
      .mockImplementation(async (rows: Array<Record<string, unknown>>) => {
        inserted.push(...rows);
        return rows;
      });
    const achievementsById: Record<string, any> = {
      'ach-old': {
        _id: 'ach-old',
        title: 'Chứng chỉ tiếng Anh',
        issuer: 'IELTS',
        issuedDate: '2024-01-01',
        numericValue: 6,
        textValue: null,
        level: null,
        attributes: {},
        attributesSchemaVersion: 1,
        achievementTypeId: 'type-eng',
        status: 'PENDING',
      },
      'ach-new': {
        _id: 'ach-new',
        title: 'Chứng chỉ tiếng Anh',
        issuer: 'IELTS',
        issuedDate: '2025-01-01',
        numericValue: 9,
        textValue: null,
        level: null,
        attributes: {},
        attributesSchemaVersion: 1,
        achievementTypeId: 'type-eng',
        status: 'PENDING',
      },
    };
    (service as any).studentAchievementModel = {
      findOne: jest.fn((filter: { _id: string }) =>
        queryChain(achievementsById[filter._id] ?? null),
      ),
    };
    (service as any).achievementFileModel = {
      find: jest.fn().mockReturnValue(queryChain([])),
    };
    (service as any).fileModel = {
      find: jest.fn().mockReturnValue(queryChain([])),
    };

    await (service as any).applicationDrafts.replaceApplicationSelections(
      'app-1',
      'student-1',
      [{ code: 'ENG', inputSchema: [] }],
      [{ criterionCode: 'ENG', achievementIds: ['ach-old', 'ach-new'] }],
      session,
    );

    expect(deleteMany).toHaveBeenCalledWith({ applicationId: 'app-1' }, { session });
    expect(inserted).toHaveLength(2);
    expect(inserted.find((row) => row.sourceAchievementId === 'ach-old')).toMatchObject({
      reviewStatus: 'PENDING',
      reviewerComment: null,
    });
    expect(inserted.find((row) => row.sourceAchievementId === 'ach-new')).toMatchObject({
      reviewStatus: 'PENDING',
      reviewerComment: null,
    });
  });

  it('rejects submission when study plan has startDate after endDate', async () => {
    applicationModel.findOne.mockReturnValue(
      queryChain({
        _id: 'app-1',
        applicationForm: {
          confirmCommitment: true,
          fullName: 'Nguyen Van A',
          studentCode: '20012345',
        },
        attemptNumber: 1,
        status: 'DRAFT',
        studyPlan: {
          items: [
            {
              id: '1',
              title: 'Học kỳ 1',
              startDate: '2026-12-31',
              endDate: '2026-01-01',
            },
          ],
        },
        submissionMethod: 'ONLINE',
      }),
    );
    jest.spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria').mockResolvedValue([]);
    (applicationAchievementModel.find as jest.Mock).mockReturnValue(queryChain([]));

    await expect(service.submitApplication(student, 'cycle-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
