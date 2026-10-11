import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';
import { isApplicationAchievementsMigrated } from './schemas/application.schema';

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
  let authUserModel: any;
  let achievementFileModel: any;
  let applicationAchievementModel: any;
  let evaluationCycleModel: any;
  let fileModel: any;
  let applicationModel: any;
  let applicationTransitionModel: any;
  let programModel: any;
  let programEnrollmentModel: any;
  let studentSubmissionLockModel: any;
  let applicationSubmissionModel: any;
  let session: any;

  const chain = (value: unknown) => ({
    exec: jest.fn().mockResolvedValue(value),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  });

  beforeEach(() => {
    authUserModel = {
      findOne: jest.fn(),
    };
    evaluationCycleModel = {
      findById: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    programEnrollmentModel = {
      aggregate: jest.fn().mockReturnValue(chain([])),
      find: jest.fn().mockReturnValue(chain([])),
      findById: jest.fn().mockReturnValue(chain(null)),
      findOne: jest.fn().mockReturnValue(chain(null)),
      updateOne: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue({ matchedCount: 1 }) }),
    };
    studentSubmissionLockModel = {
      findOneAndUpdate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'student-1', revision: 1 }),
      }),
    };
    applicationSubmissionModel = {
      create: jest.fn().mockResolvedValue([]),
    };
    applicationModel = {
      countDocuments: jest.fn(),
      create: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn(),
      deleteOne: jest.fn(),
      distinct: jest.fn().mockResolvedValue([]),
      exists: jest.fn().mockResolvedValue(false),
      find: jest.fn().mockReturnValue({
        distinct: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
        }),
      }),
      findById: jest.fn(),
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn().mockReturnValue(chain(null)),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    applicationAchievementModel = {
      countDocuments: jest.fn().mockResolvedValue(0),
      deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
      find: jest.fn().mockReturnValue(chain([])),
      insertMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    applicationTransitionModel = {
      create: jest.fn().mockResolvedValue([{ _id: 'transition-1' }]),
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
      findOne: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      }),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ matchedCount: 1 }),
      }),
    };
    achievementFileModel = {
      countDocuments: jest.fn(),
      exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(true) }),
      find: jest.fn().mockReturnValue(chain([])),
    };
    programModel = {
      findById: jest.fn(),
    };
    fileModel = {
      find: jest.fn().mockReturnValue(chain([])),
      findById: jest.fn(),
    };

    const configService = {
      get: jest.fn().mockReturnValue('test-uploads'),
    };
    session = {
      endSession: jest.fn(),
      withTransaction: jest.fn(async (callback: () => Promise<void>) => callback()),
    };
    const connection = {
      collection: jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue(null),
      }),
      model: jest.fn().mockReturnValue(authUserModel),
      startSession: jest.fn().mockResolvedValue(session),
    };

    service = new AchievementsService(
      connection as never,
      {} as never,
      {} as never,
      fileModel as never,
      achievementFileModel as never,
      {} as never,
      applicationModel as never,
      applicationAchievementModel as never,
      applicationSubmissionModel as never,
      studentSubmissionLockModel as never,
      applicationTransitionModel as never,
      evaluationCycleModel as never,
      programModel as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {
        isEnabled: jest.fn().mockReturnValue(false),
        uploadFile: jest.fn(),
        getFileStream: jest.fn(),
        deleteFile: jest.fn(),
      } as never,
      configService as never,
      authUserModel as never,
      {} as never,
      {} as never,
      {} as never,
      programEnrollmentModel as never,
      {
        notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
        notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
        notifyApplicationResubmitted: jest.fn().mockResolvedValue(undefined),
        notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
        notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
      } as never,
      {
        reverseDecisionEffect: jest.fn(),
        findActiveEnrollment: jest.fn(),
        applyAdmissionOutcomes: jest.fn(),
        applyRosterOutcome: jest.fn(),
        assignClassToUnassignedEnrollment: jest.fn(),
        linkAdmissionApplication: jest.fn(),
        relinkAdmissionSource: jest.fn(),
      } as never,
    );
    jest.spyOn(service as any, 'readCycleReviewRevision').mockResolvedValue(1);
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
        (AchievementsService.prototype as any).assertAchievementLinkedApplicationsWritable.call(
          service,
          'achievement-1',
          session,
        ),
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

      jest.spyOn(service, 'getAdmissionCycle').mockResolvedValue({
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

  describe('calculateCriterionScores', () => {
    const criterion = {
      _id: 'criterion-gpa',
      code: 'GPA',
      name: 'GPA',
      maxScore: 10,
      weight: 1,
      inputSchema: [{ key: 'GPA', type: 'number' }],
      scoring: {
        groups: [
          {
            id: 'gpa-linear',
            fieldKey: 'GPA',
            method: 'LINEAR',
            linear: { threshold: 3, baseScore: 1, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
          },
        ],
      },
    };

    it.each(['PENDING', 'REJECTED', 'NEEDS_SUPPLEMENT', 'APPROVED'])(
      'includes %s evidence in PREVIEW scoring',
      async (reviewStatus) => {
        const findCriteria = jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
        });
        const findAchievements = jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                criterionCode: 'GPA',
                sourceAchievementId: 'achievement-gpa',
                achievementSnapshot: { attributes: { GPA: 3.2 } },
                reviewStatus,
              },
            ]),
          }),
        });
        (service as any).criterionModel = { find: findCriteria };
        (service as any).applicationAchievementModel = { find: findAchievements };

        const [score] = await (service as any).calculateCriterionScores(
          'application-1',
          'version-1',
          'PREVIEW',
        );

        expect(findAchievements).toHaveBeenCalledWith({ applicationId: 'application-1' });
        expect(score).toMatchObject({
          criterionCode: 'GPA',
          evidenceReviewStatus: reviewStatus,
          score: 3,
          sourceAchievementId: 'achievement-gpa',
        });
      },
    );

    it('scores only approved evidence in FINAL without preview metadata', async () => {
      const findAchievements = jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
        }),
      };
      (service as any).applicationAchievementModel = { find: findAchievements };

      const [score] = await (service as any).calculateCriterionScores(
        'application-1',
        'version-1',
        'FINAL',
      );

      expect(findAchievements).toHaveBeenCalledWith({
        applicationId: 'application-1',
        reviewStatus: 'APPROVED',
      });
      expect(score.score).toBe(0);
      expect(score).not.toHaveProperty('evidenceReviewStatus');
    });

    it('uses the evidence selected for a preview score to expose its review status', async () => {
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
        }),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                criterionCode: 'GPA',
                sourceAchievementId: 'achievement-pending',
                achievementSnapshot: { attributes: { GPA: 3.2 } },
                reviewStatus: 'PENDING',
              },
              {
                criterionCode: 'GPA',
                sourceAchievementId: 'achievement-approved',
                achievementSnapshot: { attributes: { GPA: 3.4 } },
                reviewStatus: 'APPROVED',
              },
            ]),
          }),
        }),
      };

      const [score] = await (service as any).calculateCriterionScores(
        'application-1',
        'version-1',
        'PREVIEW',
      );

      expect(score).toMatchObject({
        evidenceReviewStatus: 'APPROVED',
        score: 5,
        sourceAchievementId: 'achievement-approved',
      });
    });

    it('omits undeclared criteria when policy is SUBMITTED_ONLY', async () => {
      const criterion2 = {
        ...criterion,
        _id: 'criterion-eng',
        code: 'ENGLISH',
        name: 'English Proficiency',
      };
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue({ _id: 'version-1', scoringPolicy: 'SUBMITTED_ONLY' }),
          }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest
            .fn()
            .mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion, criterion2]) }),
        }),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                criterionCode: 'GPA',
                sourceAchievementId: 'achievement-gpa',
                achievementSnapshot: { attributes: { GPA: 3.2 } },
                reviewStatus: 'PENDING',
              },
            ]),
          }),
        }),
      };

      const scores = await (service as any).calculateCriterionScores(
        'application-1',
        'version-1',
        'PREVIEW',
      );

      expect(scores).toHaveLength(1);
      expect(scores[0].criterionCode).toBe('GPA');
    });

    it('omits unapproved evidence in FINAL mode when policy is SUBMITTED_ONLY', async () => {
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest
              .fn()
              .mockResolvedValue({ _id: 'version-1', scoringPolicy: 'SUBMITTED_ONLY' }),
          }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
        }),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      };

      const scores = await (service as any).calculateCriterionScores(
        'application-1',
        'version-1',
        'FINAL',
      );

      expect(scores).toHaveLength(0);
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
    jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue(cycle as never);
    jest
      .spyOn(service as any, 'validateSelections')
      .mockResolvedValue({ profile: {}, selections: [] });
    jest.spyOn(service as any, 'replaceApplicationSelections').mockResolvedValue(undefined);
    jest.spyOn(service as any, 'mapApplication').mockResolvedValue({});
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

  describe('updateApplicationStatus', () => {
    const reviewer: AuthUser = {
      createdAt: null,
      email: 'reviewer@example.com',
      facultyCodes: [],
      id: 'reviewer-1',
      institutionalCode: 'reviewer',
      majorCodes: [],
      name: 'Reviewer',
      programIds: ['program-1'],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    };

    const systemAdmin: AuthUser = {
      ...reviewer,
      programIds: [],
      roleCodes: ['SYSTEM_ADMINISTRATOR'],
    };

    it('does not list draft applications for a reviewer draft filter', async () => {
      await expect(
        service.listApplicationsForReviewer(systemAdmin, { status: 'DRAFT' }),
      ).resolves.toEqual([]);
    });

    describe('server-side filter/sort/cursor pagination', () => {
      const makeApp = (id: string, overrides: Record<string, unknown> = {}) => ({
        _id: id,
        evaluationCycleId: 'cycle-1',
        paperReceivedAt: null,
        requiresCriteriaResubmission: false,
        scoreBreakdown: [],
        status: 'PENDING',
        studentId: `student-${id}`,
        submissionMethod: 'ONLINE',
        submittedAt: new Date('2026-01-01T00:00:00.000Z'),
        totalScore: { toString: () => '8' },
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        ...overrides,
      });

      const mockListModels = (options: {
        candidates?: any[];
        docs?: any[];
        limitDocs?: any[];
        total?: number;
        users?: any[];
      }) => {
        const captured: { filter?: any; limit?: number; sort?: any } = {};
        const docs = options.limitDocs ?? options.docs ?? [];
        applicationModel.find = jest.fn().mockImplementation((filter: any) => ({
          lean: () => ({ exec: () => Promise.resolve(docs) }),
          select: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve(options.candidates ?? []) }),
          }),
          sort: jest.fn().mockImplementation((sort: any) => ({
            lean: () => ({ exec: () => Promise.resolve(docs) }),
            limit: jest.fn().mockImplementation((limit: number) => {
              captured.filter = filter;
              captured.limit = limit;
              captured.sort = sort;
              return { lean: () => ({ exec: () => Promise.resolve(docs) }) };
            }),
          })),
        }));
        applicationModel.countDocuments = jest
          .fn()
          .mockReturnValue({ exec: () => Promise.resolve(options.total ?? docs.length) });
        const users = options.users ?? [];
        authUserModel.find = jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(users) }),
          select: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve(users) }),
            limit: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve(users) }),
            }),
          }),
        });
        evaluationCycleModel.find = jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'cycle-1', programId: 'program-1' }]),
          }),
          select: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          }),
        });
        programModel.find = jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([{ _id: 'program-1' }]) }),
        });
        (service as any).facultyModel = {
          find: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          }),
        };
        (service as any).applicationAchievementModel = {
          find: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          }),
        };
        return captured;
      };

      it('returns a keyset envelope with stable sort when limit is set', async () => {
        const apps = [makeApp('app-1'), makeApp('app-2'), makeApp('app-3')];
        const captured = mockListModels({ docs: apps, total: 3 });
        const users = apps.map((app) => ({
          _id: app.studentId,
          institutionalCode: `MSSV-${app._id}`,
          name: `Student ${app._id}`,
        }));
        authUserModel.find = jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(users) }),
          select: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve(users) }),
            limit: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve(users) }),
            }),
          }),
        });

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 2,
        })) as any;

        expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
        expect(captured.limit).toBe(3);
        expect(result.items).toHaveLength(2);
        expect(result.hasMore).toBe(true);
        expect(result.total).toBe(3);
        expect(typeof result.nextCursor).toBe('string');
        expect(result.items[0].studentName).toBe('Student app-1');
      });

      it('maps PENDING decision group to a $nin status filter', async () => {
        const captured = mockListModels({ docs: [], total: 0 });

        await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          decisionGroup: 'PENDING',
          limit: 20,
        });

        expect(captured.filter.status).toEqual({
          $nin: expect.arrayContaining(['APPROVED', 'REJECTED', 'DRAFT']),
        });
      });

      it('sorts by status in the database with an _id tie-breaker', async () => {
        const captured = mockListModels({ docs: [makeApp('app-1')], total: 1 });

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 20,
          order: 'asc',
          sortBy: 'status',
        })) as any;

        expect(captured.sort).toEqual({ status: 1, _id: 1 });
        expect(result.items).toHaveLength(1);
      });

      it('ignores a malformed cursor instead of throwing', async () => {
        mockListModels({ docs: [makeApp('app-1')], total: 1 });

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cursor: 'not-a-valid-cursor!!!',
          cycleId: 'cycle-1',
          limit: 20,
        })) as any;

        expect(result.hasMore).toBe(false);
        expect(result.nextCursor).toBeNull();
        expect(result.items).toHaveLength(1);
      });

      it('sorts by Vietnamese given name with _id tie-breaker', async () => {
        const candidates = [
          { _id: 'app-1', studentId: 'student-1' },
          { _id: 'app-2', studentId: 'student-2' },
        ];
        const docs = [
          makeApp('app-1', { studentId: 'student-1' }),
          makeApp('app-2', { studentId: 'student-2' }),
        ];
        const users = [
          { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
          { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
        ];
        mockListModels({ candidates, docs, total: 2, users });

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 10,
          order: 'asc',
          sortBy: 'name',
        })) as any;

        expect(result.items.map((item: any) => item.studentName)).toEqual([
          'Nguyen Van An',
          'Tran Thi Binh',
        ]);
      });

      it('searches users without an _id condition for plain text', async () => {
        mockListModels({ docs: [], total: 0 });

        await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 20,
          q: 'khang',
        });

        const userFilter = authUserModel.find.mock.calls[0][0];
        expect(userFilter.$or).toHaveLength(2);
        expect(JSON.stringify(userFilter)).not.toContain('_id');
      });

      it('includes an _id condition when the keyword is an ObjectId', async () => {
        mockListModels({ docs: [], total: 0 });
        const objectId = '507f1f77bcf86cd799439011';

        await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 20,
          q: objectId,
        });

        const userFilter = authUserModel.find.mock.calls[0][0];
        expect(userFilter.$or).toHaveLength(3);
        expect(userFilter.$or).toContainEqual({ _id: objectId });
      });

      it('skips the faculties $in query when programs have no facultyId', async () => {
        mockListModels({ docs: [makeApp('app-1')], total: 1 });

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 20,
        })) as any;

        const facultyFind = (service as any).facultyModel.find as jest.Mock;
        expect(facultyFind).not.toHaveBeenCalled();
        expect(result.items).toHaveLength(1);
        expect(result.items[0].facultyName).toBe('Khoa đào tạo');
      });

      it('queries faculties by real ids only, without an "undefined" entry', async () => {
        mockListModels({ docs: [makeApp('app-1')], total: 1 });
        programModel.find = jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'program-1', facultyId: 'faculty-1' }]),
          }),
        });
        (service as any).facultyModel = {
          find: jest.fn().mockReturnValue({
            lean: () => ({
              exec: () => Promise.resolve([{ _id: 'faculty-1', name: 'Khoa CNTT' }]),
            }),
          }),
        };

        const result = (await service.listApplicationsForReviewer(systemAdmin, {
          cycleId: 'cycle-1',
          limit: 20,
        })) as any;

        const facultyFind = (service as any).facultyModel.find as jest.Mock;
        expect(facultyFind).toHaveBeenCalledTimes(1);
        expect(facultyFind).toHaveBeenCalledWith({ _id: { $in: ['faculty-1'] } });
        expect(result.items[0].facultyName).toBe('Khoa CNTT');
      });

      describe('criterion filter/sort (server-side)', () => {
        const gpaCriterion = {
          _id: 'criterion-gpa',
          code: 'GPA',
          name: 'GPA',
          maxScore: 10,
          weight: 1,
          scoringRuleSetVersionId: 'version-1',
          inputSchema: [{ key: 'GPA', type: 'number' }],
          scoring: {
            groups: [
              {
                id: 'gpa-linear',
                fieldKey: 'GPA',
                method: 'LINEAR',
                linear: { threshold: 3, baseScore: 1, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
              },
            ],
          },
        };

        const mockCriterionModels = (links: any[]) => {
          (service as any).applicationAchievementModel = {
            find: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve(links) }),
            }),
          };
          const versionCycle = {
            _id: 'cycle-1',
            programId: 'program-1',
            scoringRuleSetVersionId: 'version-1',
          };
          evaluationCycleModel.find = jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([versionCycle]) }),
            select: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([versionCycle]) }),
            }),
          });
          (service as any).criterionModel = {
            find: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
            }),
          };
          (service as any).programEnrollmentModel = {
            find: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                lean: () => ({ exec: () => Promise.resolve([]) }),
              }),
            }),
          };
        };

        it('scopes the DB filter to applications matching the criterion status', async () => {
          const candidates = [
            {
              _id: 'app-1',
              studentId: 'student-1',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [],
            },
            {
              _id: 'app-2',
              studentId: 'student-2',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [],
            },
          ];
          const captured = mockListModels({
            candidates,
            docs: [makeApp('app-1', { studentId: 'student-1' })],
            total: 1,
          });
          mockCriterionModels([
            {
              applicationId: 'app-1',
              criterionCode: 'GPA',
              reviewStatus: 'APPROVED',
              achievementSnapshot: { attributes: { GPA: 3.2 } },
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
            },
          ]);

          const result = (await service.listApplicationsForReviewer(systemAdmin, {
            criterionCode: 'gpa',
            criterionStatus: 'APPROVED',
            cycleId: 'cycle-1',
            limit: 20,
          })) as any;

          expect((service as any).applicationAchievementModel.find).toHaveBeenCalledWith({
            applicationId: { $in: ['app-1', 'app-2'] },
            criterionCode: 'GPA',
          });
          expect(captured.filter._id).toEqual({ $in: ['app-1'] });
          expect(result.items).toHaveLength(1);
          expect(result.total).toBe(1);
        });

        it('returns an empty page without touching the collection when nothing matches', async () => {
          const findSpy = jest.fn().mockImplementation(() => ({
            lean: () => ({ exec: () => Promise.resolve([]) }),
            select: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([]) }),
            }),
            sort: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([]) }),
              limit: jest.fn().mockReturnValue({
                lean: () => ({ exec: () => Promise.resolve([]) }),
              }),
            }),
          }));
          applicationModel.find = findSpy;
          applicationModel.countDocuments = jest
            .fn()
            .mockReturnValue({ exec: () => Promise.resolve(0) });
          mockCriterionModels([]);

          const result = (await service.listApplicationsForReviewer(systemAdmin, {
            criterionCode: 'GPA',
            criterionStatus: 'APPROVED',
            cycleId: 'cycle-1',
            limit: 20,
          })) as any;

          expect(result).toEqual({ hasMore: false, items: [], nextCursor: null, total: 0 });
          // 1 call: candidate projection. Không có query page/count tiếp theo.
          expect(findSpy).toHaveBeenCalledTimes(1);
        });

        it('sorts by computed criterion score with a keyset cursor', async () => {
          const candidates = [
            {
              _id: 'app-1',
              studentId: 'student-1',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [],
            },
            {
              _id: 'app-2',
              studentId: 'student-2',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [],
            },
          ];
          mockListModels({
            candidates,
            docs: [
              makeApp('app-2', { studentId: 'student-2' }),
              makeApp('app-1', { studentId: 'student-1' }),
            ],
          });
          mockCriterionModels([
            {
              applicationId: 'app-1',
              criterionCode: 'GPA',
              reviewStatus: 'PENDING',
              achievementSnapshot: { attributes: { GPA: 3.2 } },
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
            },
            {
              applicationId: 'app-2',
              criterionCode: 'GPA',
              reviewStatus: 'PENDING',
              achievementSnapshot: { attributes: { GPA: 3.4 } },
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
            },
          ]);

          const result = (await service.listApplicationsForReviewer(systemAdmin, {
            criterionCode: 'GPA',
            cycleId: 'cycle-1',
            limit: 10,
            order: 'desc',
            sortBy: 'criterionScore',
          })) as any;

          expect(result.total).toBe(2);
          expect(result.items.map((item: any) => item.id)).toEqual(['app-2', 'app-1']);
          expect(result.hasMore).toBe(false);
        });

        it('prefers a manual criterion override over the auto score', async () => {
          const candidates = [
            {
              _id: 'app-1',
              studentId: 'student-1',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [{ criterionCode: 'GPA', isAutoScored: false, score: 9.5 }],
            },
            {
              _id: 'app-2',
              studentId: 'student-2',
              evaluationCycleId: 'cycle-1',
              submittedAt: new Date('2026-01-01T00:00:00.000Z'),
              scoreBreakdown: [],
            },
          ];
          mockListModels({
            candidates,
            docs: [
              makeApp('app-1', { studentId: 'student-1' }),
              makeApp('app-2', { studentId: 'student-2' }),
            ],
          });
          mockCriterionModels([
            {
              applicationId: 'app-1',
              criterionCode: 'GPA',
              reviewStatus: 'APPROVED',
              achievementSnapshot: { attributes: { GPA: 3.2 } },
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
            },
            {
              applicationId: 'app-2',
              criterionCode: 'GPA',
              reviewStatus: 'APPROVED',
              achievementSnapshot: { attributes: { GPA: 3.4 } },
              createdAt: new Date('2026-01-01T00:00:00.000Z'),
            },
          ]);

          const result = (await service.listApplicationsForReviewer(systemAdmin, {
            criterionCode: 'GPA',
            cycleId: 'cycle-1',
            limit: 10,
            order: 'desc',
            sortBy: 'criterionScore',
          })) as any;

          // app-1 thắng nhờ điểm chấm tay 9.5 dù điểm auto (3) thấp hơn app-2 (5).
          expect(result.items.map((item: any) => item.id)).toEqual(['app-1', 'app-2']);
        });

        it('ignores an invalid criterion code and falls back to submittedAt sort', async () => {
          const captured = mockListModels({ docs: [makeApp('app-1')], total: 1 });
          const linksFind = jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          });
          (service as any).applicationAchievementModel = { find: linksFind };

          const result = (await service.listApplicationsForReviewer(systemAdmin, {
            criterionCode: 'GPA!!!',
            criterionStatus: 'APPROVED',
            cycleId: 'cycle-1',
            limit: 20,
            sortBy: 'criterionScore',
          })) as any;

          // Không có query resolve tiêu chí nào (filter chứa criterionCode);
          // query links còn lại (nếu có) chỉ là enrichment theo applicationId.
          expect(
            linksFind.mock.calls.every(([calledFilter]) => !('criterionCode' in calledFilter)),
          ).toBe(true);
          expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
          expect(result.items).toHaveLength(1);
        });
      });

      describe('reviewer application stats', () => {
        it('aggregates counts on the database without loading the list', async () => {
          applicationModel.countDocuments = jest
            .fn()
            .mockReturnValue({ exec: () => Promise.resolve(5) });
          applicationModel.aggregate = jest
            .fn()
            .mockReturnValueOnce({
              exec: () =>
                Promise.resolve([
                  { _id: 'PENDING', count: 3 },
                  { _id: 'APPROVED', count: 2 },
                ]),
            })
            .mockReturnValueOnce({
              exec: () => Promise.resolve([{ _id: 'cycle-1', count: 5 }]),
            });

          const result = await service.getReviewerApplicationStats(systemAdmin, {});

          expect(result).toEqual({
            byCycle: [{ count: 5, cycleId: 'cycle-1' }],
            byStatus: { APPROVED: 2, PENDING: 3 },
            total: 5,
          });
          expect(applicationModel.countDocuments).toHaveBeenCalledWith({
            status: { $ne: 'DRAFT' },
          });
        });

        it('rejects stats access without an admin role', async () => {
          await expect(
            service.getReviewerApplicationStats({ ...systemAdmin, roleCodes: ['STUDENT'] }, {}),
          ).rejects.toThrow(ForbiddenException);
        });
      });

      describe('criteria appraisal pagination (server-side)', () => {
        const appraisalAdmin: AuthUser = {
          createdAt: null,
          email: 'admin@example.com',
          facultyCodes: [],
          id: 'admin-1',
          institutionalCode: 'admin',
          majorCodes: [],
          name: 'Admin',
          programIds: [],
          roleCodes: ['SYSTEM_ADMINISTRATOR'],
        };

        const gpaCriterion = {
          _id: 'criterion-gpa',
          code: 'GPA',
          name: 'GPA',
          maxScore: 10,
          weight: 1,
          scoringRuleSetVersionId: 'version-1',
          inputSchema: [{ key: 'GPA', type: 'number' }],
          scoring: {
            groups: [
              {
                id: 'gpa-linear',
                fieldKey: 'GPA',
                method: 'LINEAR',
                linear: { threshold: 3, baseScore: 1, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
              },
            ],
          },
        };

        const mockAppraisalModels = (pageDocs: any[], candidates: any[], links: any[]) => {
          evaluationCycleModel.findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({
              _id: 'cycle-1',
              academicYear: '2026',
              applicationEndAt: new Date('2026-12-31T00:00:00.000Z'),
              intakePaused: false,
              name: 'Cycle 1',
              programId: 'program-1',
              scoringRuleSetVersionId: 'version-1',
              status: 'IN_PROGRESS',
            }),
          });
          (service as any).criterionModel = {
            find: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
              sort: jest.fn().mockReturnValue({
                lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
              }),
            }),
          };
          applicationModel.find = jest.fn().mockImplementation(() => ({
            lean: () => ({ exec: () => Promise.resolve(pageDocs) }),
            select: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve(candidates) }),
            }),
          }));
          applicationModel.countDocuments = jest
            .fn()
            .mockReturnValue({ exec: () => Promise.resolve(2) });
          (service as any).applicationAchievementModel = {
            find: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve(links) }),
            }),
          };
          evaluationCycleModel.find = jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
            select: jest.fn().mockReturnValue({
              lean: () => ({
                exec: () =>
                  Promise.resolve([
                    {
                      _id: 'cycle-1',
                      scoringRuleSetVersionId: 'version-1',
                    },
                  ]),
              }),
            }),
          });
          authUserModel.find = jest.fn().mockReturnValue({
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
                  { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
                ]),
            }),
            select: jest.fn().mockReturnValue({
              lean: () => ({
                exec: () =>
                  Promise.resolve([
                    { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
                    { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
                  ]),
              }),
            }),
          });
          (service as any).achievementTypeModel = {
            find: jest.fn().mockReturnValue({
              lean: () => ({ exec: () => Promise.resolve([]) }),
            }),
          };
          jest.spyOn(service as any, 'calculateCriterionScores').mockResolvedValue([]);
        };

        const fullAppDoc = (id: string, studentId: string) => ({
          _id: id,
          applicationForm: {},
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          status: 'PENDING',
          studentId,
          studyPlan: {},
          submissionMethod: 'ONLINE',
          submittedAt: null,
          totalScore: { toString: () => '0' },
          updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        });

        it('scores only the requested page instead of the whole cycle', async () => {
          const candidates = [
            {
              _id: 'app-1',
              evaluationCycleId: 'cycle-1',
              scoreBreakdown: [],
              studentId: 'student-1',
              submittedAt: null,
            },
            {
              _id: 'app-2',
              evaluationCycleId: 'cycle-1',
              scoreBreakdown: [],
              studentId: 'student-2',
              submittedAt: null,
            },
          ];
          const links = candidates.map((candidate, index) => ({
            applicationId: candidate._id,
            achievementSnapshot: { attributes: { GPA: index === 0 ? 3.2 : 3.4 } },
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
            criterionCode: 'GPA',
            reviewStatus: 'PENDING',
          }));
          mockAppraisalModels([fullAppDoc('app-2', 'student-2')], candidates, links);
          const calculateSpy = jest.spyOn(service as any, 'calculateCriterionScores');

          const result = await service.getCriteriaAppraisalForReviewer(
            appraisalAdmin,
            'cycle-1',
            undefined,
            { criterionCode: 'GPA', limit: 1, sortBy: 'score' },
          );

          expect(result.total).toBe(2);
          expect(result.submittedTotal).toBe(2);
          expect(result.cycleTotal).toBe(2);
          expect(result.hasMore).toBe(true);
          expect(typeof result.nextCursor).toBe('string');
          // Trang 1 (limit 1, sort điểm giảm dần): app-2 (5đ) trước app-1 (3đ).
          expect(result.rows.map((row: any) => row.applicationId)).toEqual(['app-2']);
          // Chỉ chấm chi tiết đúng hồ sơ trong trang, không chấm cả đợt.
          expect(calculateSpy).toHaveBeenCalledTimes(1);
          expect(calculateSpy).toHaveBeenCalledWith(
            'app-2',
            'version-1',
            'PREVIEW',
            expect.any(Object),
          );
        });

        it('rejects a paged appraisal without a valid criterion code', async () => {
          evaluationCycleModel.findById = jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({
              _id: 'cycle-1',
              applicationEndAt: new Date('2026-12-31T00:00:00.000Z'),
              programId: 'program-1',
              scoringRuleSetVersionId: 'version-1',
              status: 'IN_PROGRESS',
            }),
          });
          (service as any).criterionModel = {
            find: jest.fn().mockReturnValue({
              sort: jest.fn().mockReturnValue({
                lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
              }),
            }),
          };
          await expect(
            service.getCriteriaAppraisalForReviewer(appraisalAdmin, 'cycle-1', undefined, {
              criterionCode: '!!!',
              limit: 20,
            }),
          ).rejects.toThrow(BadRequestException);
        });
      });
    });

    it('does not return a draft application through reviewer details', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ status: 'DRAFT' }),
      });

      await expect(service.getApplicationDetails(systemAdmin, 'application-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('calculates a PREVIEW breakdown for reviewer details', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          status: 'PENDING',
          studentId: 'student-1',
          totalScore: { toString: () => '0' },
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ scoringRuleSetVersionId: 'version-1' }),
      });
      authUserModel.findById = jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
          }),
        }),
      };
      (service as any).achievementTypeModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      };
      const calculateCriterionScores = jest
        .spyOn(service as any, 'calculateCriterionScores')
        .mockResolvedValue([]);

      await service.getApplicationDetails(systemAdmin, 'application-1');

      expect(calculateCriterionScores).toHaveBeenCalledWith(
        'application-1',
        'version-1',
        'PREVIEW',
        expect.objectContaining({
          app: expect.anything(),
          criteria: expect.any(Array),
          achievements: expect.any(Array),
        }),
      );
    });

    it('rejects a System Administrator decision for a draft application', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'DRAFT',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_NOT_SUBMITTED' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });

    it('rejects a System Administrator decision before review starts', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'PENDING',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'DRAFT' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
      ).rejects.toMatchObject({
        response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });

    it('requires a reason before a System Administrator rejects an application', async () => {
      const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'PENDING',
      };
      (service as any).auditModel = auditModel;
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_DECISION_REASON_REQUIRED' } });
      expect(auditModel.create).not.toHaveBeenCalled();
    });

    it('calculates FINAL scores before persisting a reviewer decision', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'PENDING',
      };
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});
      // Đợt không có tiêu chí bắt buộc: REJECTED vẫn được phép.
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
          session: jest.fn().mockReturnThis(),
        }),
      };
      const calculateCriterionScores = jest
        .spyOn(service as any, 'calculateCriterionScores')
        .mockResolvedValue([]);

      await service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      });

      expect(calculateCriterionScores).toHaveBeenCalledWith(
        'application-1',
        'version-1',
        'FINAL',
        expect.objectContaining({
          app: expect.anything(),
        }),
      );
    });

    it('persists manual scores instead of auto scores for the same criterion', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        scoreBreakdown: [],
        status: 'PENDING',
        totalScore: { toString: () => '0' },
      };
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});
      // Đợt không có tiêu chí bắt buộc: REJECTED vẫn được phép.
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
          session: jest.fn().mockReturnThis(),
        }),
      };
      jest.spyOn(service as any, 'calculateCriterionScores').mockResolvedValue([
        { criterionCode: 'GPA', isAutoScored: true, score: 4 },
        { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
      ]);

      await service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
        scoreBreakdown: [{ criterionCode: 'GPA', isAutoScored: false, score: 3 }],
      });

      expect(application.scoreBreakdown).toEqual([
        { criterionCode: 'GPA', isAutoScored: false, score: 3 },
        { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
      ]);
      expect(application.totalScore.toString()).toBe('5');
    });

    it('blocks REJECTED when every mandatory criterion is approved (optional-only failure)', async () => {
      const query = (result: unknown) => ({
        session: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(result),
      });
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'PENDING',
      };
      applicationModel.findById.mockReturnValue(query(application));
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(query([{ code: 'GPA', name: 'GPA' }])),
      };
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue(
          query([
            { criterionCode: 'GPA', reviewStatus: 'APPROVED' },
            { criterionCode: 'LANG', reviewStatus: 'REJECTED' },
          ]),
        ),
      };

      await expect(
        service.updateApplicationStatus(systemAdmin, 'application-1', {
          status: 'REJECTED',
          reason: 'Không đạt',
        }),
      ).rejects.toMatchObject({
        response: { code: 'REJECTED_REQUIRES_MANDATORY_FAILURE' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });

    it('allows REJECTED when a mandatory criterion is rejected', async () => {
      const query = (result: unknown) => ({
        session: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(result),
      });
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'PENDING',
      };
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      applicationModel.findById.mockReturnValue(query(application));
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(query([{ code: 'GPA', name: 'GPA' }])),
      };
      (service as any).applicationAchievementModel = {
        find: jest
          .fn()
          .mockReturnValue(query([{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }])),
      };
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});
      jest.spyOn(service as any, 'calculateCriterionScores').mockResolvedValue([]);

      await service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      });

      expect(applicationModel.updateOne).toHaveBeenCalled();
      expect(application.status).toBe('REJECTED');
    });

    it('audits each matched achievement review with its prior state', async () => {
      const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      const achievements = [
        { _id: 'application-achievement-1', reviewStatus: 'PENDING', reviewerComment: null },
        {
          _id: 'application-achievement-2',
          reviewStatus: 'REJECTED',
          reviewerComment: 'Missing proof',
        },
      ];
      (service as any).auditModel = auditModel;
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          evaluationCycleId: 'cycle-1',
          status: 'PENDING',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
      });
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(achievements) }),
        updateMany: jest.fn().mockResolvedValue(undefined),
      };
      (service as any).studentAchievementModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(null),
        }),
      };

      await service.updateAchievementReviewStatus(systemAdmin, 'application-1', 'achievement-1', {
        status: 'APPROVED',
      });

      expect(auditModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'APPLICATION_ACHIEVEMENT_REVIEWED',
            actorRole: 'SYSTEM_ADMINISTRATOR',
            actorUserId: systemAdmin.id,
            entityId: 'application-achievement-1',
            entityType: 'APPLICATION_ACHIEVEMENT',
            reason: null,
          }),
        ],
        { session },
      );
      expect(auditModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            entityId: 'application-achievement-2',
            beforeState: { reviewerComment: 'Missing proof', reviewStatus: 'REJECTED' },
            afterState: { reviewerComment: null, reviewStatus: 'APPROVED' },
          }),
        ],
        { session },
      );
    });

    it('overwrites an admitted result when the reviewer changes the decision to rejected', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'ADMITTED',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'APPROVED',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await service.updateApplicationStatus(reviewer, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      });

      expect(application).toMatchObject({ status: 'REJECTED' });
    });

    it('rejects a Major Head outside the application program major', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'PENDING',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-2', status: 'IN_PROGRESS' }),
      });
      programModel.findById.mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ majorCode: 'CS' }),
        }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(
          { ...reviewer, majorCodes: ['SE'], programIds: [], roleCodes: ['MAJOR_HEAD'] },
          'application-1',
          { status: 'REJECTED', reason: 'Không đạt' },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a reviewer decision after the cycle ends', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'PENDING',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          programId: 'program-1',
          scoringRuleSetVersionId: null,
          status: 'ENDED',
        }),
      });
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await service.updateApplicationStatus(reviewer, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      });

      expect(applicationModel.updateOne).toHaveBeenCalled();
      expect(application).toMatchObject({ status: 'REJECTED' });
    });

    it('rejects an achievement review for an unopened cycle', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ evaluationCycleId: 'cycle-1' }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'DRAFT' }),
      });

      (service as any).applicationAchievementModel = {
        findOne: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ reviewStatus: 'PENDING', save: jest.fn() }),
        }),
      };
      (service as any).studentAchievementModel = {
        findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      };

      await expect(
        service.updateAchievementReviewStatus(reviewer, 'application-1', 'achievement-1', {
          status: 'APPROVED',
        }),
      ).rejects.toMatchObject({
        response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' },
      });
    });
  });

  describe('immediate decision effects', () => {
    it('does not enroll on approval: admitting is a separate explicit step', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = {
        findActiveEnrollment: jest.fn(),
        applyAdmissionOutcomes: jest.fn(),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      (service as any).notificationsService = {
        notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
        notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
        notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
        notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
      };
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED' },
      );

      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(current.decisionEffect).toBeNull();
      expect(applicationTransitionModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'DECISION',
            fromStatus: 'PENDING',
            toStatus: 'APPROVED',
          }),
        ],
        { session },
      );
    });

    it('saves an approval without attempting enrollment (capacity is checked at enroll time)', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = {
        findActiveEnrollment: jest.fn().mockResolvedValue(null),
        applyAdmissionOutcomes: jest.fn(),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      (service as any).notificationsService = {
        notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
        notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
        notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
        notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
      };
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});
      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED' },
      );
      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(applicationModel.updateOne).toHaveBeenCalled();
    });

    it('enrolls an approved application through the explicit enroll step', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          result: 'ADMITTED',
          status: 'APPROVED',
          studentId: 'student-1',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
        }),
      });
      const enrollments = {
        applyAdmissionOutcomes: jest.fn().mockResolvedValue([]),
        assignClassToUnassignedEnrollment: jest.fn(),
        findActiveEnrollment: jest.fn().mockResolvedValue(null),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      const result = await service.enrollApplication(
        { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
      );
      expect(enrollments.applyAdmissionOutcomes).toHaveBeenCalledWith(
        [expect.objectContaining({ studentId: 'student-1', programId: 'program-1' })],
        expect.anything(),
      );
      expect(result).toMatchObject({ applicationId: 'application-1', enrolled: true });
    });

    it('reassigns a class instead of silently skipping when the enrollment has no class', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          result: 'ADMITTED',
          status: 'APPROVED',
          studentId: 'student-1',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
        }),
      });
      const enrollments = {
        applyAdmissionOutcomes: jest.fn(),
        assignClassToUnassignedEnrollment: jest.fn().mockResolvedValue({ classId: 'class-1' }),
        findActiveEnrollment: jest
          .fn()
          .mockResolvedValue({ _id: 'enrollment-1', classId: null, status: 'ACTIVE' }),
        relinkAdmissionSource: jest.fn().mockResolvedValue(null),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      const result = await service.enrollApplication(
        { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
      );
      expect(enrollments.assignClassToUnassignedEnrollment).toHaveBeenCalledWith(
        'enrollment-1',
        'program-1',
        expect.anything(),
      );
      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(result).toMatchObject({ applicationId: 'application-1', enrolled: true });
    });

    it('refuses to enroll an application that is not approved', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          result: 'PENDING',
          status: 'PENDING',
          studentId: 'student-1',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
        }),
      });
      (service as any).enrollmentsService = { applyAdmissionOutcomes: jest.fn() };
      await expect(
        service.enrollApplication(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_NOT_APPROVED_FOR_ENROLLMENT' },
      });
      expect((service as any).enrollmentsService.applyAdmissionOutcomes).not.toHaveBeenCalled();
    });

    it('rechecks mandatory evidence after acquiring the cycle write lock', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      const query = (result: unknown) => ({
        session: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(result),
      });
      applicationModel.findById.mockReturnValue(query(current));
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: 'version-1',
        }),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue(query([{ code: 'GPA', name: 'GPA' }])),
      };
      (service as any).applicationAchievementModel = {
        find: jest
          .fn()
          .mockReturnValueOnce(query([{ criterionCode: 'GPA', reviewStatus: 'APPROVED' }]))
          .mockReturnValue(query([{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }])),
      };
      await expect(
        service.updateApplicationStatus(
          { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'APPROVED' },
        ),
      ).rejects.toMatchObject({ response: { code: 'MANDATORY_CRITERION_NOT_APPROVED' } });
      expect(current.save).not.toHaveBeenCalled();
    });

    it('does not apply or audit the same decision twice', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        result: 'ADMITTED',
        decisionReason: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = { applyAdmissionOutcomes: jest.fn() };
      const auditModel = { create: jest.fn() };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = auditModel;
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});
      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED' },
      );
      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(auditModel.create).not.toHaveBeenCalled();
      expect(current.save).not.toHaveBeenCalled();
    });
  });

  describe('confirmation outcomes', () => {
    const confirmCycle = (type: string) => ({
      _id: 'cycle-1',
      programId: 'program-1',
      type,
      status: 'IN_PROGRESS',
      applicationEndAt: new Date(Date.now() + 86400000),
      scoringRuleSetVersionId: null,
    });

    it.each([
      ['PROMOTION', 'PROMOTED', 'CONTINUED', 'ACTIVE'],
      ['COMPLETION', 'COMPLETED', 'COMPLETED', 'COMPLETED'],
    ])(
      'confirms %s with roster outcome %s without deciding twice',
      async (type, outcome, status, afterStatus) => {
        const current: any = {
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          studentId: 'student-1',
          status: 'APPROVED',
          result: outcome,
          decisionReason: null,
          decisionEffect: null,
          enrollmentId: 'enrollment-1',
          save: jest.fn(),
        };
        applicationModel.findById.mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(current),
        });
        evaluationCycleModel.findById.mockReturnValue({
          exec: jest.fn().mockResolvedValue(confirmCycle(type)),
        });
        (service as any).programEnrollmentModel = {
          findById: jest.fn().mockReturnValue({
            session: jest.fn().mockReturnThis(),
            exec: jest.fn().mockResolvedValue({
              _id: 'enrollment-1',
              classId: 'class-1',
              programId: 'program-1',
              studentId: 'student-1',
              status: 'ACTIVE',
            }),
          }),
        };
        const enrollments = {
          applyRosterOutcome: jest.fn().mockResolvedValue({}),
          findProgression: jest.fn().mockResolvedValue(null),
        };
        (service as any).enrollmentsService = enrollments;
        (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
        jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

        await service.confirmApplicationOutcome(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
        );

        expect(enrollments.applyRosterOutcome).toHaveBeenCalledWith(
          expect.objectContaining({ enrollmentId: 'enrollment-1', result: outcome }),
          session,
        );
        expect(current.status).toBe('APPROVED');
        expect(current.outcomeStatus).toBe(status);
        expect(applicationTransitionModel.create).toHaveBeenCalledWith(
          [
            expect.objectContaining({
              action: 'CONFIRM_OUTCOME',
              fromStatus: 'APPROVED',
              toStatus: 'APPROVED',
            }),
          ],
          { session },
        );
        void afterStatus;
      },
    );

    it('refuses to confirm an application that is not approved', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          status: 'PENDING',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.confirmApplicationOutcome(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_NOT_APPROVED_FOR_CONFIRMATION' },
      });
    });

    it('requires undoing the confirmation before editing the conclusion', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'CLASS_ASSIGNED',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.updateApplicationStatus(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'REJECTED' },
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });

    it('rejects a conclusion change that the transition table does not allow', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'REJECTED',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.updateApplicationStatus(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'NEEDS_SUPPLEMENT', reason: 'Cần bổ sung' },
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_TRANSITION_NOT_ALLOWED' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });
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

  it('lets a resubmission through after the cycle ended via the relaxed lock', async () => {
    evaluationCycleModel.updateOne
      .mockResolvedValueOnce({ matchedCount: 0 })
      .mockResolvedValueOnce({ matchedCount: 1 });

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: true, operation: 'SUBMIT' },
      session,
    );
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: 'cycle-1', status: 'ENDED' }),
      { $inc: { reviewRevision: 1 } },
      { session },
    );
  });

  it('lets a draft save through after the cycle ended only for an already submitted record', async () => {
    evaluationCycleModel.updateOne
      .mockResolvedValueOnce({ matchedCount: 0 })
      .mockResolvedValueOnce({ matchedCount: 1 });

    await (service as any).lockCycleSubmission(
      'cycle-1',
      { hasSubmittedSuccessfully: true, operation: 'SAVE_DRAFT' },
      session,
    );
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ _id: 'cycle-1', status: 'ENDED' }),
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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue(baseCycle as any);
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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue(openCycle as never);
      jest.spyOn(service as any, 'getCycleCriteria').mockResolvedValue([]);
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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue({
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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue({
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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue({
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
      jest.spyOn(service as any, 'getCycleCriteria').mockResolvedValue([{ code: 'GPA' }]);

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
      jest.spyOn(service, 'loadCycleForStudent').mockResolvedValue({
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
        .spyOn(service as any, 'getCycleCriteria')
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
      jest.spyOn(service as any, 'mapApplication').mockResolvedValue({ id: 'app-1' });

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
      jest.spyOn(service as any, 'getCycleCriteria').mockResolvedValue([{ code: 'GPA' }]);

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
      jest.spyOn(service as any, 'getCycleCriteria').mockResolvedValue([{ code: 'GPA' }]);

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
        .spyOn(service as any, 'validateSelections')
        .mockResolvedValue({ profile: [], selections: [] });
      jest.spyOn(service as any, 'replaceApplicationSelections').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'mapApplication').mockResolvedValue({});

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
        .spyOn(service as any, 'validateSelections')
        .mockResolvedValue({ profile: [], selections: [] });
      jest.spyOn(service as any, 'replaceApplicationSelections').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'mapApplication').mockResolvedValue({});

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

      await (service as any).replaceApplicationSelections(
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
      jest.spyOn(service as any, 'getCycleCriteria').mockResolvedValue([]);
      (applicationAchievementModel.find as jest.Mock).mockReturnValue(queryChain([]));

      await expect(service.submitApplication(student, 'cycle-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('undoApplicationTransition', () => {
    const staff: AuthUser = {
      createdAt: null,
      email: 'reviewer@example.com',
      facultyCodes: [],
      id: 'reviewer-1',
      institutionalCode: 'reviewer',
      majorCodes: [],
      name: 'Reviewer',
      programIds: ['program-1'],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    };
    const undoCycle = {
      _id: 'cycle-1',
      programId: 'program-1',
      status: 'IN_PROGRESS',
      type: 'ADMISSION',
    };

    function mockUndoWiring(current: any, transition: any, latest: any = transition) {
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(undoCycle),
      });
      applicationTransitionModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(transition),
      });
      applicationTransitionModel.findOne.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(latest) }),
      });
      applicationTransitionModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ matchedCount: 1 }),
      });
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({ id: 'app-1' });
    }

    it('restores the source status of a decision instead of forcing APPROVED', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'NEEDS_SUPPLEMENT',
        result: 'NEEDS_SUPPLEMENT',
        decisionReason: 'Missing pages',
        totalScore: { toString: () => '4' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: null,
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'PENDING',
            result: 'PENDING',
            decisionReason: null,
            totalScore: '0',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: null,
          },
        },
      };
      mockUndoWiring(current, transition);

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' });

      expect(current).toMatchObject({ status: 'PENDING' });
      expect(current.decisionReason).toBeNull();
      expect(current.save).toHaveBeenCalled();
      expect(applicationTransitionModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'UNDO',
            fromStatus: 'NEEDS_SUPPLEMENT',
            toStatus: 'PENDING',
            revertsTransitionId: 'transition-1',
          }),
        ],
        { session },
      );
      expect(applicationTransitionModel.updateOne).toHaveBeenCalledWith(
        { _id: 'transition-1', revertedByTransitionId: null },
        expect.objectContaining({ $set: expect.objectContaining({}) }),
        { session },
      );
    });

    it('rejects undo for an unknown transition', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'app-1', evaluationCycleId: 'cycle-1' }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(undoCycle),
      });
      applicationTransitionModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'missing' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_TRANSITION_NOT_FOUND' } });
    });

    it('rejects undo of an already undone transition', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'APPROVED' };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'APPROVED',
        revertedByTransitionId: 'undo-1',
      };
      mockUndoWiring(current, transition);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_TRANSITION_ALREADY_UNDONE' },
      });
      expect(applicationTransitionModel.create).not.toHaveBeenCalled();
    });

    it('rejects undo of a stale transition when a newer one is still effective', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'APPROVED' };
      const stale = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {},
      };
      const newer = {
        _id: 'transition-2',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
      };
      mockUndoWiring(current, stale, newer);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_TRANSITION_NOT_LATEST' } });
    });

    it('rejects undo when the application moved on after the transition', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'PENDING' };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {},
      };
      mockUndoWiring(current, transition);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_UNDO_STATE_CONFLICT' } });
    });

    it('undoes an admission confirmation by removing the created enrollment', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'CLASS_ASSIGNED',
        result: 'ADMITTED',
        decisionReason: null,
        totalScore: { toString: () => '8' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-2',
        applicationId: 'app-1',
        action: 'CONFIRM_OUTCOME',
        fromStatus: 'APPROVED',
        toStatus: 'CLASS_ASSIGNED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'APPROVED',
            result: 'ADMITTED',
            decisionReason: null,
            totalScore: '8',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: null,
          },
          effect: { kind: 'ADMISSION_ENROLLMENT', created: true, enrollmentId: 'enrollment-1' },
        },
      };
      mockUndoWiring(current, transition);
      const enrollments = { deleteCreatedEnrollment: jest.fn().mockResolvedValue(undefined) };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-2' });

      expect(enrollments.deleteCreatedEnrollment).toHaveBeenCalledWith(
        'enrollment-1',
        'app-1',
        session,
      );
      expect(current).toMatchObject({ status: 'APPROVED', enrollmentId: null });
    });

    it('undoes a completion confirmation by reopening the enrollment', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'COMPLETED',
        result: 'COMPLETED',
        decisionReason: null,
        totalScore: { toString: () => '9' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-3',
        applicationId: 'app-1',
        action: 'CONFIRM_OUTCOME',
        fromStatus: 'APPROVED',
        toStatus: 'COMPLETED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'APPROVED',
            result: 'COMPLETED',
            decisionReason: null,
            totalScore: '9',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: 'enrollment-1',
          },
          effect: { kind: 'ROSTER_OUTCOME', outcome: 'COMPLETED', enrollmentId: 'enrollment-1' },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({ _id: 'enrollment-1', status: 'COMPLETED' }),
        }),
      };
      const enrollments = {
        reopenCompletedEnrollment: jest.fn().mockResolvedValue({}),
        findProgression: jest.fn().mockResolvedValue({ _id: 'progression-1' }),
        deleteProgression: jest.fn().mockResolvedValue(undefined),
      };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-3' });

      expect(enrollments.reopenCompletedEnrollment).toHaveBeenCalledWith('enrollment-1', session);
      expect(enrollments.deleteProgression).toHaveBeenCalledWith(
        'enrollment-1',
        'cycle-1',
        'COMPLETED',
        session,
      );
      expect(current.status).toBe('APPROVED');
    });

    it('undoes a class removal by restoring the previous class', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        result: 'ADMITTED',
        decisionReason: null,
        totalScore: { toString: () => '8' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-4',
        applicationId: 'app-1',
        action: 'UNASSIGN_CLASS',
        fromStatus: 'CLASS_ASSIGNED',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'CLASS_ASSIGNED',
            result: 'ADMITTED',
            decisionReason: null,
            totalScore: '8',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: 'enrollment-1',
          },
          effect: {
            kind: 'UNASSIGN_CLASS',
            enrollmentId: 'enrollment-1',
            beforeClassId: 'class-1',
          },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({
            _id: 'enrollment-1',
            classId: null,
            programId: 'program-1',
            studentId: 'student-1',
            status: 'ACTIVE',
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(null),
        }),
      };
      const enrollments = {
        restoreClassAssignment: jest.fn().mockResolvedValue({}),
      };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-4' });

      expect(enrollments.restoreClassAssignment).toHaveBeenCalledWith(
        'enrollment-1',
        'program-1',
        'class-1',
        session,
      );
      expect(current.status).toBe('CLASS_ASSIGNED');
    });

    it('propagates capacity errors when the previous class is full', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-4',
        applicationId: 'app-1',
        action: 'UNASSIGN_CLASS',
        fromStatus: 'CLASS_ASSIGNED',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
        snapshot: {
          before: { status: 'CLASS_ASSIGNED' },
          effect: {
            kind: 'UNASSIGN_CLASS',
            enrollmentId: 'enrollment-1',
            beforeClassId: 'class-1',
          },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({
            _id: 'enrollment-1',
            classId: null,
            programId: 'program-1',
            studentId: 'student-1',
            status: 'ACTIVE',
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(null),
        }),
      };
      const capacityError = new ConflictException({
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
      });
      (service as any).enrollmentsService = {
        restoreClassAssignment: jest.fn().mockRejectedValue(capacityError),
      };

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-4' }),
      ).rejects.toMatchObject({
        response: { code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED' },
      });
      expect(current.save).not.toHaveBeenCalled();
    });
  });

  describe('Stage 2 — Application Attached Achievements Snapshot Optimization', () => {
    it('isApplicationAchievementsMigrated correctly distinguishes migrated from legacy applications', () => {
      expect(isApplicationAchievementsMigrated(null)).toBe(false);
      expect(isApplicationAchievementsMigrated(undefined)).toBe(false);
      expect(isApplicationAchievementsMigrated({})).toBe(false);
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [],
          attachedAchievementsMigratedAt: null,
        }),
      ).toBe(false);
      // Legitimate empty attached achievements on migrated app
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [],
          attachedAchievementsMigratedAt: new Date(),
        }),
      ).toBe(true);
      expect(
        isApplicationAchievementsMigrated({
          attachedAchievements: [{ _id: '1', sourceAchievementId: 'ach-1', criterionCode: 'C1' }],
          attachedAchievementsMigratedAt: new Date(),
        }),
      ).toBe(true);
    });

    it('replaceApplicationSelections populates attachedAchievements, preserves IDs on updates, and dual-writes', async () => {
      const existingAttached = [
        {
          _id: 'existing-row-1',
          sourceAchievementId: 'ach-1',
          criterionCode: 'ENG',
          achievementSnapshot: { title: 'TOEFL 100' },
          reviewStatus: 'PENDING',
          reviewerComment: null,
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ];

      const applicationDoc = {
        _id: 'app-1',
        attachedAchievements: existingAttached,
        attachedAchievementsMigratedAt: new Date('2026-01-01T00:00:00Z'),
      };

      const updatedApplicationModel: Record<string, any> = {};
      const mockAppModel = {
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            session: jest.fn().mockReturnValue({
              lean: jest.fn().mockReturnValue({
                exec: jest.fn().mockResolvedValue(applicationDoc),
              }),
            }),
          }),
        }),
        updateOne: jest.fn().mockImplementation((filter, update) => {
          updatedApplicationModel[filter._id] = update.$set;
          return Promise.resolve({ matchedCount: 1 });
        }),
      };

      let insertedRows: any[] = [];
      let deletedAppId: string | null = null;
      const mockAppAchievementModel = {
        deleteMany: jest.fn().mockImplementation((filter) => {
          deletedAppId = filter.applicationId;
          return Promise.resolve({ deletedCount: 1 });
        }),
        insertMany: jest.fn().mockImplementation((rows) => {
          insertedRows = rows;
          return Promise.resolve(rows);
        }),
      };

      const mockStudentAchModel = {
        findOne: jest.fn().mockImplementation((filter) => ({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue({
                _id: filter._id,
                title: filter._id === 'ach-1' ? 'TOEFL 100' : 'Math Olympiad Gold',
                issuer: 'ETS',
                attributes: {},
                achievementTypeId: 'type-1',
                status: 'ACTIVE',
              }),
            }),
          }),
        })),
      };

      const mockAchFileModel = {
        find: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      };

      const mockFileModel = {
        find: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue([]),
            }),
          }),
        }),
      };

      (service as any).applicationModel = mockAppModel;
      (service as any).applicationAchievementModel = mockAppAchievementModel;
      (service as any).studentAchievementModel = mockStudentAchModel;
      (service as any).achievementFileModel = mockAchFileModel;
      (service as any).fileModel = mockFileModel;

      const profile = [
        { code: 'ENG', name: 'English', inputSchema: [] },
        { code: 'MATH', name: 'Mathematics', inputSchema: [] },
      ] as any[];

      // Update selections: keep ach-1 under ENG, add ach-2 under MATH
      const selections = [
        { criterionCode: 'ENG', achievementIds: ['ach-1'] },
        { criterionCode: 'MATH', achievementIds: ['ach-2'] },
      ];

      const mockSession = {} as any;

      await (service as any).replaceApplicationSelections(
        'app-1',
        'student-1',
        profile,
        selections,
        mockSession,
      );

      // Verify dual-write to application_achievements
      expect(deletedAppId).toBe('app-1');
      expect(insertedRows).toHaveLength(2);
      expect(insertedRows[0]._id).toBe('existing-row-1'); // ID preserved
      expect(insertedRows[0].criterionCode).toBe('ENG');
      expect(insertedRows[1].criterionCode).toBe('MATH');
      expect(insertedRows[1]._id).toBeDefined();

      // Verify embedded update on applicationModel
      expect(updatedApplicationModel['app-1']).toBeDefined();
      expect(updatedApplicationModel['app-1'].attachedAchievements).toHaveLength(2);
      expect(updatedApplicationModel['app-1'].attachedAchievements[0]._id).toBe('existing-row-1');
      expect(updatedApplicationModel['app-1'].attachedAchievements[0].createdAt).toEqual(
        existingAttached[0].createdAt,
      );
      expect(updatedApplicationModel['app-1'].attachedAchievements[1].criterionCode).toBe('MATH');
      expect(updatedApplicationModel['app-1'].attachedAchievementsMigratedAt).toBeInstanceOf(Date);
    });

    it('mapApplication reads embedded attachedAchievements directly when application is migrated', async () => {
      const mockCycle = {
        _id: 'cycle-1',
        name: 'Đợt KSTN 2026',
        programId: 'prog-1',
      };
      (service as any).evaluationCycleModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockCycle),
        }),
      };
      (service as any).programModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'prog-1', name: 'CNTT KSTN', facultyId: null }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      };

      const legacyFindSpy = jest.fn();
      (service as any).applicationAchievementModel = {
        find: legacyFindSpy,
      };

      const migratedApp = {
        _id: 'app-migrated',
        studentId: 'student-1',
        evaluationCycleId: 'cycle-1',
        status: 'DRAFT',
        attachedAchievements: [
          {
            _id: 'att-1',
            sourceAchievementId: 'ach-1',
            criterionCode: 'ENG',
            achievementSnapshot: { title: 'IELTS 8.0' },
            reviewStatus: 'PENDING',
            createdAt: new Date(),
          },
        ],
        attachedAchievementsMigratedAt: new Date(),
      };

      const res = await (service as any).mapApplication(migratedApp);
      expect(legacyFindSpy).not.toHaveBeenCalled();
      expect(res.selections).toBeDefined();
      expect(res.selections).toHaveLength(1);
      expect(res.selections[0].criterionCode).toBe('ENG');
      expect(res.selections[0].items[0].sourceAchievementId).toBe('ach-1');
    });

    it('mapApplication falls back to applicationAchievementModel for unmigrated applications', async () => {
      const mockCycle = {
        _id: 'cycle-1',
        name: 'Đợt KSTN 2026',
        programId: 'prog-1',
      };
      (service as any).evaluationCycleModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockCycle),
        }),
      };
      (service as any).programModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: 'prog-1', name: 'CNTT KSTN', facultyId: null }),
        }),
      };
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([]),
          }),
        }),
      };

      const legacyItems = [
        {
          _id: 'leg-1',
          applicationId: 'app-legacy',
          sourceAchievementId: 'ach-legacy',
          criterionCode: 'LEGACY_CRIT',
          achievementSnapshot: { title: 'Legacy Paper' },
          reviewStatus: 'PENDING',
          createdAt: new Date(),
        },
      ];

      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue(legacyItems),
            }),
          }),
        }),
      };

      const legacyApp = {
        _id: 'app-legacy',
        studentId: 'student-2',
        evaluationCycleId: 'cycle-1',
        status: 'DRAFT',
      };

      const res = await (service as any).mapApplication(legacyApp);
      expect((service as any).applicationAchievementModel.find).toHaveBeenCalledWith({
        applicationId: 'app-legacy',
      });
      expect(res.selections).toHaveLength(1);
      expect(res.selections[0].criterionCode).toBe('LEGACY_CRIT');
      expect(res.selections[0].items[0].sourceAchievementId).toBe('ach-legacy');
    });
  });
});
