import { ConflictException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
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

describe('AchievementsService - re-application', () => {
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

  it('withdraws only the current draft and leaves earlier attempts alone', async () => {
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-2', attemptNumber: 2, status: 'DRAFT' }),
    );
    const deleteMany = jest.fn().mockResolvedValue({});
    const deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });
    applicationAchievementModel.deleteMany = deleteMany;
    applicationModel.deleteOne = deleteOne;

    await service.withdrawApplication(student, 'cycle-1');

    expect(deleteMany).toHaveBeenCalledWith({ applicationId: 'app-2' }, { session });
    expect(deleteOne).toHaveBeenCalledWith(
      { _id: 'app-2', status: 'DRAFT', studentId: 'student-1' },
      { session },
    );
  });

  it('does not delete evidence when the draft status changes before the conditional delete', async () => {
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-2', attemptNumber: 2, status: 'DRAFT' }),
    );
    const deleteMany = jest.fn().mockResolvedValue({ deletedCount: 0 });
    applicationAchievementModel.deleteMany = deleteMany;
    applicationModel.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 0 });

    await expect(service.withdrawApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_STATUS_CONFLICT' },
    });
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('refuses to withdraw a record that already reached intake', async () => {
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-1', attemptNumber: 1, status: 'PENDING' }),
    );

    await expect(service.withdrawApplication(student, 'cycle-1')).rejects.toThrow(
      ConflictException,
    );
  });

  it.each([
    'NEEDS_SUPPLEMENT',
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CLASS_ASSIGNED',
    'CONTINUED',
    'COMPLETED',
  ])('never withdraws the submitted status %s as a draft', async (status) => {
    const deleteMany = jest.fn().mockResolvedValue({ deletedCount: 0 });
    const deleteOne = jest.fn().mockResolvedValue({ deletedCount: 0 });
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-1', attemptNumber: 1, status }),
    );
    applicationAchievementModel.deleteMany = deleteMany;
    applicationModel.deleteOne = deleteOne;

    await expect(service.withdrawApplication(student, 'cycle-1')).rejects.toThrow(
      ConflictException,
    );
    expect(deleteMany).not.toHaveBeenCalled();
    expect(deleteOne).not.toHaveBeenCalled();
  });

  it.each(['REJECTED'])(
    'lets a decided %s record resubmit on the same application',
    async (status) => {
      applicationModel.findOneAndUpdate = jest.fn();
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          applicationForm: {},
          attemptNumber: 1,
          requiresCriteriaResubmission: false,
          status,
          submissionMethod: 'ONLINE',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      // Vượt qua cổng quyền nộp, dừng ở validate nội dung đơn.
      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_FORM_INCOMPLETE' },
      });
      expect(applicationModel.findOneAndUpdate).not.toHaveBeenCalled();
    },
  );

  it('does not resubmit an approved application', async () => {
    applicationModel.findOne.mockReturnValue(queryChain({ _id: 'app-1', status: 'APPROVED' }));
    await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_NOT_SUBMITTABLE' },
    });
  });

  it.each(['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'])(
    'does not submit a confirmed %s record',
    async (status) => {
      applicationModel.findOneAndUpdate = jest.fn();
      applicationModel.findOne.mockReturnValue(
        queryChain({
          _id: 'app-1',
          applicationForm: {},
          attemptNumber: 1,
          requiresCriteriaResubmission: false,
          status,
          submissionMethod: 'ONLINE',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        }),
      );

      await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
        response: { code: 'APPLICATION_NOT_SUBMITTABLE' },
      });
      expect(applicationModel.findOneAndUpdate).not.toHaveBeenCalled();
    },
  );

  it('lets a submitted record awaiting review be corrected and resubmitted', async () => {
    applicationModel.findOneAndUpdate = jest.fn();
    applicationModel.findOne.mockReturnValue(
      queryChain({
        _id: 'app-1',
        applicationForm: {},
        attemptNumber: 1,
        requiresCriteriaResubmission: false,
        status: 'PENDING',
        submissionMethod: 'ONLINE',
        submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      }),
    );

    // Vượt qua cổng quyền nộp (không còn APPLICATION_NOT_SUBMITTABLE),
    // dừng ở bước validate nội dung đơn.
    await expect(service.submitApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_FORM_INCOMPLETE' },
    });
    expect(applicationModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('counts a corrected resubmission and resets only the changed lines', async () => {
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
    const submittedLinks = [
      {
        _id: 'line-a',
        applicationId: 'app-1',
        criterionCode: 'GPA',
        sourceAchievementId: 'ach-a',
        achievementSnapshot: {
          attributes: { gpa: 3.5 },
          files: [{ checksum: 'aaa', fileId: 'file-a' }],
          level: null,
          numericValue: 3.5,
          textValue: null,
        },
        contentFingerprint: null,
        reviewStatus: 'REJECTED',
        reviewerComment: 'Không đạt',
      },
      {
        _id: 'line-b',
        applicationId: 'app-1',
        criterionCode: 'ENG',
        sourceAchievementId: 'ach-b',
        achievementSnapshot: {
          attributes: {},
          files: [{ checksum: 'bbb', fileId: 'file-b' }],
          level: null,
          numericValue: null,
          textValue: null,
        },
        contentFingerprint: null,
        reviewStatus: 'PENDING',
        reviewerComment: null,
      },
    ];
    const lockedApp = {
      _id: 'app-1',
      studentId: 'student-1',
      evaluationCycleId: 'cycle-1',
      applicationForm: validForm,
      draftApplicationForm: validForm,
      // Bản nháp sửa nội dung dòng A (gpa đổi) và thêm dòng C.
      draftSelections: [
        { criterionCode: 'GPA', achievementIds: ['ach-a'] },
        { criterionCode: 'ENG', achievementIds: ['ach-b'] },
        { criterionCode: 'RES', achievementIds: ['ach-c'] },
      ],
      attemptNumber: 1,
      requiresCriteriaResubmission: false,
      status: 'PENDING',
      submissionMethod: 'ONLINE',
      submittedAt: new Date('2026-01-01T00:00:00.000Z'),
      resubmitCount: 0,
      submissionRevision: 1,
    };
    const draftAchievements: Record<string, any> = {
      'ach-a': {
        _id: 'ach-a',
        title: 'Bảng điểm',
        issuer: 'IUH',
        issuedDate: '2024-01-01',
        numericValue: 3.7,
        textValue: null,
        level: null,
        attributes: { gpa: 3.7 },
        attributesSchemaVersion: 1,
        achievementTypeId: 'type-gpa',
        status: 'PENDING',
      },
      'ach-b': {
        _id: 'ach-b',
        title: 'Chứng chỉ',
        issuer: 'IELTS',
        issuedDate: '2024-01-01',
        numericValue: null,
        textValue: null,
        level: null,
        attributes: {},
        attributesSchemaVersion: 1,
        achievementTypeId: 'type-eng',
        status: 'PENDING',
      },
      'ach-c': {
        _id: 'ach-c',
        title: 'Giải thưởng',
        issuer: 'BTC',
        issuedDate: '2024-01-01',
        numericValue: null,
        textValue: null,
        level: null,
        attributes: {},
        attributesSchemaVersion: 1,
        achievementTypeId: 'type-res',
        status: 'PENDING',
      },
    };
    applicationModel.findOne.mockReturnValue(queryChain(lockedApp));
    (service as any).applicationAchievementModel.find = jest
      .fn()
      .mockReturnValue(queryChain(submittedLinks));
    const deleteMany = jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) });
    (service as any).applicationAchievementModel.deleteMany = deleteMany;
    const inserted: Array<Record<string, any>> = [];
    (service as any).applicationAchievementModel.insertMany = jest
      .fn()
      .mockImplementation(async (rows: Array<Record<string, unknown>>) => {
        inserted.push(...rows);
        return rows;
      });
    (service as any).studentAchievementModel = {
      countDocuments: jest.fn(),
      findOne: jest.fn((filter: { _id: string }) => queryChain(draftAchievements[filter._id])),
    };
    const filesByAchievement: Record<string, Array<Record<string, unknown>>> = {
      'ach-a': [{ fileId: 'file-a' }],
      'ach-b': [{ fileId: 'file-b' }],
      'ach-c': [{ fileId: 'file-c' }],
    };
    const fileDocs: Record<string, Record<string, unknown>> = {
      'file-a': { _id: 'file-a', checksum: 'aaa', uploadedByUserId: 'student-1' },
      'file-b': { _id: 'file-b', checksum: 'bbb', uploadedByUserId: 'student-1' },
      'file-c': { _id: 'file-c', checksum: 'ccc', uploadedByUserId: 'student-1' },
    };
    (service as any).achievementFileModel = {
      find: jest.fn((filter: { achievementId: string }) =>
        queryChain(filesByAchievement[filter.achievementId] ?? []),
      ),
    };
    (service as any).fileModel = {
      find: jest.fn((filter: { _id: { $in: string[] } }) =>
        queryChain((filter._id?.$in ?? []).map((id: string) => fileDocs[id]).filter(Boolean)),
      ),
    };
    jest
      .spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria')
      .mockResolvedValue([{ code: 'ENG' }, { code: 'GPA' }, { code: 'RES' }]);
    const findOneAndUpdate = jest
      .fn()
      .mockResolvedValue({ ...lockedApp, status: 'PENDING', resubmitCount: 1 });
    applicationModel.findOneAndUpdate = findOneAndUpdate;
    (service as any).ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue(queryChain(null)),
    };
    const notifyResubmitted = jest.fn().mockResolvedValue(undefined);
    const notifySubmitted = jest.fn().mockResolvedValue(undefined);
    (service as any).notificationsService.notifyApplicationResubmitted = notifyResubmitted;
    (service as any).notificationsService.notifyApplicationSubmitted = notifySubmitted;
    applicationModel.findById.mockReturnValue(
      queryChain({ ...lockedApp, status: 'PENDING', submissionRevision: 2 }),
    );
    jest
      .spyOn(ApplicationViewService.prototype as any, 'mapApplication')
      .mockResolvedValue({ id: 'app-1' });

    await service.submitApplication(student, 'cycle-1', { acknowledgeInvalidation: true });

    // Dòng A đổi nội dung: reset PENDING + nhãn Nộp lại, giữ ID dòng.
    const lineA = inserted.find((row) => row.sourceAchievementId === 'ach-a');
    expect(lineA).toMatchObject({
      _id: 'line-a',
      reviewStatus: 'PENDING',
      reviewerComment: null,
      isResubmitted: true,
    });
    // Dòng B không đổi: giữ kết quả và nhận xét (PENDING sẵn có).
    const lineB = inserted.find((row) => row.sourceAchievementId === 'ach-b');
    expect(lineB).toMatchObject({ _id: 'line-b', reviewStatus: 'PENDING' });
    // Dòng C mới: PENDING.
    const lineC = inserted.find((row) => row.sourceAchievementId === 'ach-c');
    expect(lineC).toMatchObject({ reviewStatus: 'PENDING', isResubmitted: true });
    expect(deleteMany).toHaveBeenCalledWith({ applicationId: 'app-1' }, { session });
    const [, update] = findOneAndUpdate.mock.calls[0] as [
      unknown,
      { $set: Record<string, unknown>; $inc: Record<string, number> },
    ];
    expect(update.$set.status).toBe('PENDING');
    expect(update.$inc).toEqual({ resubmitCount: 1, submissionRevision: 1 });
    expect(update.$set.lastResubmittedAt).toBeInstanceOf(Date);
    expect(notifyResubmitted).toHaveBeenCalledWith('app-1', 2);
    expect(notifySubmitted).not.toHaveBeenCalled();
  });
});
