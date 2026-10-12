import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
import { ApplicationDraftService } from './services/application-draft.service';
import { ApplicationLookupService } from './services/application-lookup.service';
import { ApplicationViewService } from './services/application-view.service';
import { StudentAchievementService } from './services/student-achievement.service';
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

describe('AchievementsService Logic', () => {
  let service: AchievementsService;
  let achievementFileModel: any;
  let applicationAchievementModel: any;
  let evaluationCycleModel: any;
  let fileModel: any;
  let applicationModel: any;
  let programModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    achievementFileModel = harness.achievementFileModel;
    applicationAchievementModel = harness.applicationAchievementModel;
    evaluationCycleModel = harness.evaluationCycleModel;
    fileModel = harness.fileModel;
    applicationModel = harness.applicationModel;
    programModel = harness.programModel;
    session = harness.session;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const chain = (value: unknown) => ({
    exec: jest.fn().mockResolvedValue(value),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  });

  describe('review write protection', () => {
    it('does not change a source achievement approved in a submitted application', async () => {
      applicationAchievementModel.find.mockReturnValue(
        chain([
          {
            applicationId: 'app-1',
            reviewStatus: 'APPROVED',
            sourceAchievementId: 'achievement-1',
          },
        ]),
      );
      applicationModel.find.mockReturnValue(
        chain([
          {
            _id: 'app-1',
            attachedAchievements: [],
            status: 'PENDING',
          },
        ]),
      );
      await expect(
        (
          StudentAchievementService.prototype as any
        ).assertAchievementLinkedApplicationsWritable.call(service, 'achievement-1', session),
      ).rejects.toMatchObject({ response: { code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' } });
    });
  });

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

  describe('removeUnreferencedFiles', () => {
    it('keeps a paper file still linked by an application', async () => {
      achievementFileModel.countDocuments.mockResolvedValue(0);
      applicationModel.countDocuments.mockResolvedValue(1);
      await service.removeUnreferencedFiles(['file-1']);

      expect(fileModel.findById).not.toHaveBeenCalled();
    });
  });

  it('keeps a roster application in NEEDS_SUPPLEMENT while saving corrections', async () => {
    const draftSession = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (callback: () => Promise<void>) => callback()),
    };
    const existing = {
      _id: 'application-1',
      applicationForm: null,
      status: 'NEEDS_SUPPLEMENT',
      submissionMethod: 'ONLINE',
    };
    const cycle = {
      _id: 'cycle-1',
      allowPaperSubmission: false,
      scoringRuleSetVersionId: 'version-1',
      status: 'IN_PROGRESS',
      type: 'PROMOTION',
    };
    (service as any).connection = { startSession: jest.fn().mockResolvedValue(draftSession) };
    jest
      .spyOn(ApplicationLookupService.prototype, 'loadCycleForStudent')
      .mockResolvedValue(cycle as never);
    jest
      .spyOn(ApplicationDraftService.prototype as any, 'validateSelections')
      .mockResolvedValue({ profile: {}, selections: [] });
    jest
      .spyOn(ApplicationDraftService.prototype, 'replaceApplicationSelections')
      .mockResolvedValue(undefined);
    jest.spyOn(ApplicationViewService.prototype as any, 'mapApplication').mockResolvedValue({});
    applicationModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue(existing),
      session: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
    });
    evaluationCycleModel.findById.mockReturnValue({
      session: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(cycle) }),
    });
    applicationModel.updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });
    applicationModel.findById.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          ...existing,
          evaluationCycleId: 'cycle-1',
          studentId: 'student-1',
        }),
      }),
    });

    await service.saveApplicationDraft(
      {
        createdAt: null,
        email: 'student@example.com',
        facultyCodes: [],
        id: 'student-1',
        institutionalCode: 'student-1',
        majorCodes: [],
        name: 'Student',
        programIds: ['program-1'],
        roleCodes: ['STUDENT'],
      },
      'cycle-1',
      { selections: [] },
    );

    expect(applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'application-1', status: 'NEEDS_SUPPLEMENT' },
      expect.objectContaining({ $set: expect.objectContaining({ status: 'NEEDS_SUPPLEMENT' }) }),
      { session: draftSession },
    );
  });

  it('throws BadRequestException when student profile is incomplete while saving draft', async () => {
    (service as any).connection.collection = jest.fn().mockReturnValue({
      findOne: jest.fn().mockResolvedValue({
        accountId: 'student-1',
        phone: '',
        dateOfBirth: null,
        className: '',
      }),
    });

    await expect(
      service.saveApplicationDraft(
        {
          createdAt: null,
          email: 'student@example.com',
          facultyCodes: [],
          id: 'student-1',
          institutionalCode: 'student-1',
          majorCodes: [],
          name: 'Student',
          programIds: ['program-1'],
          roleCodes: ['STUDENT'],
        },
        'cycle-1',
        { selections: [] },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
