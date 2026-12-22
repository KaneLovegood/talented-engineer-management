import { ConflictException } from '@nestjs/common';

import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ApplicationLookupService } from '../../../src/achievements/services/application-lookup.service';
import { ApplicationViewService } from '../../../src/achievements/services/application-view.service';
import type { AuthUser } from '../../../src/auth/auth.types';
import { createFacadeHarness } from './achievements-facade-test-setup';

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
  let evaluationCycleModel: any;
  let applicationModel: any;
  let applicationSubmissionModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    applicationSubmissionModel = harness.applicationSubmissionModel;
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
    const deleteOne = jest.fn().mockResolvedValue({ deletedCount: 1 });
    applicationModel.deleteOne = deleteOne;

    await service.withdrawApplication(student, 'cycle-1');

    expect(deleteOne).toHaveBeenCalledWith(
      { _id: 'app-2', status: 'DRAFT', studentId: 'student-1' },
      { session },
    );
  });

  it('throws status conflict when the draft status changes before the conditional delete', async () => {
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-2', attemptNumber: 2, status: 'DRAFT' }),
    );
    applicationModel.deleteOne = jest.fn().mockResolvedValue({ deletedCount: 0 });

    await expect(service.withdrawApplication(student, 'cycle-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_STATUS_CONFLICT' },
    });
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
    const deleteOne = jest.fn().mockResolvedValue({ deletedCount: 0 });
    applicationModel.findOne.mockReturnValue(
      queryChain({ _id: 'app-1', attemptNumber: 1, status }),
    );
    applicationModel.deleteOne = deleteOne;

    await expect(service.withdrawApplication(student, 'cycle-1')).rejects.toThrow(
      ConflictException,
    );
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
      attachedAchievements: submittedLinks,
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
        files: [
          {
            _id: 'af-a',
            fileId: 'file-a',
            documentType: 'EVIDENCE',
            slot: 0,
            verificationStatus: 'PENDING',
            deletedAt: null,
          },
        ],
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
        files: [
          {
            _id: 'af-b',
            fileId: 'file-b',
            documentType: 'EVIDENCE',
            slot: 0,
            verificationStatus: 'PENDING',
            deletedAt: null,
          },
        ],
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
        files: [
          {
            _id: 'af-c',
            fileId: 'file-c',
            documentType: 'EVIDENCE',
            slot: 0,
            verificationStatus: 'PENDING',
            deletedAt: null,
          },
        ],
      },
    };
    applicationModel.findOne.mockReturnValue(queryChain(lockedApp));
    const updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
    applicationModel.updateOne = updateOne;
    (service as any).studentAchievementModel = {
      countDocuments: jest.fn(),
      find: jest.fn((filter: { _id?: { $in?: string[] } }) =>
        queryChain(
          (filter._id?.$in ?? []).map((id: string) => draftAchievements[id]).filter(Boolean),
        ),
      ),
      findOne: jest.fn((filter: { _id: string }) => queryChain(draftAchievements[filter._id])),
    };
    const fileDocs: Record<string, Record<string, unknown>> = {
      'file-a': { _id: 'file-a', checksum: 'aaa', uploadedByUserId: 'student-1' },
      'file-b': { _id: 'file-b', checksum: 'bbb', uploadedByUserId: 'student-1' },
      'file-c': { _id: 'file-c', checksum: 'ccc', uploadedByUserId: 'student-1' },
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

    // Revision 1 đã có lịch sử từ trước khi giảng viên yêu cầu bổ sung.
    applicationSubmissionModel.updateOne.mockResolvedValueOnce({
      matchedCount: 1,
      modifiedCount: 0,
      upsertedCount: 0,
    });
    await service.submitApplication(student, 'cycle-1', {
      acknowledgeInvalidation: true,
      expectedSubmissionRevision: 1,
    });

    expect(applicationSubmissionModel.updateOne).toHaveBeenCalledWith(
      { applicationId: 'app-1', submissionRevision: 1 },
      { $setOnInsert: expect.objectContaining({ achievements: expect.any(Array) }) },
      { session, upsert: true, timestamps: false },
    );
    expect(updateOne).toHaveBeenCalledWith(
      { _id: 'app-1' },
      { $set: { attachedAchievements: expect.any(Array) } },
      { session },
    );
    const inserted = updateOne.mock.calls[0][1].$set.attachedAchievements as Array<
      Record<string, any>
    >;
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
