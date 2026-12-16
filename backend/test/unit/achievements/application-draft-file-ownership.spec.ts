import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AchievementsService } from '../../../src/achievements/achievements.service';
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

describe('ApplicationDraftService - applicationPdfFileId ownership validation', () => {
  let service: AchievementsService;
  let draftService: any;

  const studentUser: AuthUser = {
    avatarUrl: null,
    createdAt: null,
    email: 'student@student.iuh.edu.vn',
    facultyCodes: ['CNTT'],
    id: 'student-victim-id',
    institutionalCode: '22684551',
    majorCodes: ['KTPM'],
    name: 'Sinh viên A',
    permissions: [],
    programIds: [],
    roleCodes: ['STUDENT'],
  };

  const cycleId = 'cycle-123';
  const fileId = 'file-uploaded-by-other-user';

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    draftService = (service as any).applicationDrafts;

    // Mock student profile lookup
    draftService.authUserModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: studentUser.id,
          studentProfile: {
            phone: '0901234567',
            dateOfBirth: new Date(),
            className: 'DHKTPM18A',
          },
        }),
      }),
    };
    draftService.connection = {
      startSession: jest.fn().mockReturnValue({
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        abortTransaction: jest.fn(),
        endSession: jest.fn(),
        withTransaction: jest.fn().mockImplementation((fn: any) => fn()),
      }),
    };

    // Mock cycle lookup
    draftService.applicationLookups = {
      ...draftService.applicationLookups,
      loadCycleForStudent: jest.fn().mockResolvedValue({
        _id: cycleId,
        type: 'ADMISSION',
        scoringRuleSetVersionId: 'v1',
      }),
      findCurrentClassAssignment: jest.fn().mockResolvedValue(null),
      findCurrentApplication: jest.fn().mockResolvedValue(null),
      isApplicationEditable: jest.fn().mockReturnValue(true),
    };

    draftService.validateSelections = jest.fn().mockResolvedValue({
      profile: [],
      selections: [],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('throws NotFoundException when applicationPdfFileId does not exist', async () => {
    draftService.fileModel = {
      findOne: jest.fn().mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue(null),
        }),
      }),
    };

    await expect(
      draftService.saveApplicationDraft(studentUser, cycleId, {
        selections: [],
        applicationPdfFileId: fileId,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws ForbiddenException when applicationPdfFileId belongs to another user', async () => {
    draftService.fileModel = {
      findOne: jest.fn().mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: fileId,
            uploadedByUserId: 'another-user-id',
          }),
        }),
      }),
    };

    await expect(
      draftService.saveApplicationDraft(studentUser, cycleId, {
        selections: [],
        applicationPdfFileId: fileId,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('permits saving draft when applicationPdfFileId belongs to the current student', async () => {
    draftService.fileModel = {
      findOne: jest.fn().mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: fileId,
            uploadedByUserId: studentUser.id,
          }),
        }),
      }),
    };

    draftService.applicationLocks = {
      lockStudentSubmission: jest.fn().mockResolvedValue(undefined),
      lockCycleSubmission: jest.fn().mockResolvedValue(undefined),
    };
    draftService.evaluationCycleModel = {
      findById: jest.fn().mockReturnValue({
        session: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: cycleId,
            scoringRuleSetVersionId: 'v1',
          }),
        }),
      }),
    };
    draftService.applicationModel = {
      create: jest.fn().mockResolvedValue([]),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
      findById: jest.fn().mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: 'app-1',
            studentId: studentUser.id,
          }),
        }),
      }),
    };
    draftService.applicationViews = {
      mapApplication: jest.fn().mockResolvedValue({ id: 'app-1' } as any),
    };

    const result = await draftService.saveApplicationDraft(studentUser, cycleId, {
      selections: [],
      applicationPdfFileId: fileId,
    });

    expect(result).toBeDefined();
  });
});
