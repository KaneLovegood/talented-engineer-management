import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { AchievementsService } from './achievements.service';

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
  let programModel: any;
  let session: any;

  beforeEach(() => {
    authUserModel = {
      findOne: jest.fn(),
    };
    evaluationCycleModel = {
      findById: jest.fn(),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    applicationModel = {
      countDocuments: jest.fn(),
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
    };
    applicationAchievementModel = {
      countDocuments: jest.fn().mockResolvedValue(0),
    };
    achievementFileModel = {
      countDocuments: jest.fn(),
    };
    programModel = {
      findById: jest.fn(),
    };
    fileModel = {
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
      {} as never,
      { notifyApplicationSubmitted: jest.fn(), notifyApplicationApproved: jest.fn() } as never,
      {
        reverseDecisionEffect: jest.fn(),
        findActiveEnrollment: jest.fn(),
        applyAdmissionOutcomes: jest.fn(),
        applyRosterOutcome: jest.fn(),
      } as never,
    );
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
    applicationModel.findOne.mockReturnValue({ exec: jest.fn().mockResolvedValue(existing) });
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
          status: 'SUBMITTED',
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
        status: 'SUBMITTED',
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

    it('audits a System Administrator application decision without a reason', async () => {
      const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'SUBMITTED',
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

      await service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' });

      expect(auditModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'APPLICATION_DECISION_UPDATED',
            actorRole: 'SYSTEM_ADMINISTRATOR',
            actorUserId: systemAdmin.id,
            entityId: 'application-1',
            entityType: 'APPLICATION',
            reason: null,
          }),
        ],
        { session },
      );
    });

    it('calculates FINAL scores before persisting a reviewer decision', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'SUBMITTED',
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
      const calculateCriterionScores = jest
        .spyOn(service as any, 'calculateCriterionScores')
        .mockResolvedValue([]);

      await service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' });

      expect(calculateCriterionScores).toHaveBeenCalledWith('application-1', 'version-1', 'FINAL');
    });

    it('persists manual scores instead of auto scores for the same criterion', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        scoreBreakdown: [],
        status: 'SUBMITTED',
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
      jest.spyOn(service as any, 'calculateCriterionScores').mockResolvedValue([
        { criterionCode: 'GPA', isAutoScored: true, score: 4 },
        { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
      ]);

      await service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'REJECTED',
        scoreBreakdown: [{ criterionCode: 'GPA', isAutoScored: false, score: 3 }],
      });

      expect(application.scoreBreakdown).toEqual([
        { criterionCode: 'GPA', isAutoScored: false, score: 3 },
        { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
      ]);
      expect(application.totalScore.toString()).toBe('5');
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
          status: 'SUBMITTED',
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

      await service.updateApplicationStatus(reviewer, 'application-1', { status: 'REJECTED' });

      expect(application).toMatchObject({ result: 'NOT_ADMITTED', status: 'REJECTED' });
    });

    it('rejects a Major Head outside the application program major', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        save: jest.fn().mockResolvedValue(undefined),
        status: 'SUBMITTED',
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
          { status: 'REJECTED' },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a reviewer decision after the cycle ends', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          evaluationCycleId: 'cycle-1',
          save: jest.fn().mockResolvedValue(undefined),
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'ENDED' }),
      });
      jest.spyOn(service, 'getApplicationDetails').mockResolvedValue({});

      await expect(
        service.updateApplicationStatus(reviewer, 'application-1', { status: 'APPROVED' }),
      ).rejects.toMatchObject({
        response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' },
      });
    });

    it('rejects an achievement review after the cycle ends', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ evaluationCycleId: 'cycle-1' }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'ENDED' }),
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
    const cycle = { _id: 'cycle-1', programId: 'program-1', type: 'ADMISSION' };
    const application = { _id: 'application-1', studentId: 'student-1', enrollmentId: null };

    it('assigns an admitted student to a class in the decision transaction', async () => {
      const enrollments = {
        findActiveEnrollment: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
          _id: 'enrollment-1',
          classId: 'class-1',
          entryCycleId: 'cycle-1',
        }),
        applyAdmissionOutcomes: jest.fn().mockResolvedValue([]),
      };
      (service as any).enrollmentsService = enrollments;
      const effect = await (service as any).applyDecisionEffect(
        application,
        cycle,
        'ADMITTED',
        'reviewer-1',
        session,
      );
      expect(enrollments.applyAdmissionOutcomes).toHaveBeenCalledWith(
        [expect.objectContaining({ studentId: 'student-1', programId: 'program-1' })],
        session,
      );
      expect(effect).toMatchObject({
        enrollmentId: 'enrollment-1',
        classId: 'class-1',
        beforeStatus: null,
        afterStatus: 'ACTIVE',
      });
    });

    it('does not save an approval when class capacity is exhausted', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'SUBMITTED',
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
      (service as any).enrollmentsService = {
        findActiveEnrollment: jest.fn().mockResolvedValue(null),
        applyAdmissionOutcomes: jest
          .fn()
          .mockRejectedValue({ response: { code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED' } }),
      };
      await expect(
        service.updateApplicationStatus(
          { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'APPROVED' },
        ),
      ).rejects.toMatchObject({ response: { code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED' } });
      expect(current.save).not.toHaveBeenCalled();
    });

    it('rechecks mandatory evidence after acquiring the cycle write lock', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'SUBMITTED',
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
          .mockReturnValueOnce(query([{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }])),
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

    it.each([
      ['PROMOTION', 'PROMOTED', 'ACTIVE'],
      ['COMPLETION', 'COMPLETED', 'COMPLETED'],
      ['COMPLETION', 'REMOVED', 'REMOVED'],
    ])('applies %s result %s immediately', async (type, result, afterStatus) => {
      const enrollments = { applyRosterOutcome: jest.fn().mockResolvedValue({}) };
      (service as any).enrollmentsService = enrollments;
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
      const effect = await (service as any).applyDecisionEffect(
        { ...application, enrollmentId: 'enrollment-1' },
        { ...cycle, type },
        result,
        'reviewer-1',
        session,
      );
      expect(enrollments.applyRosterOutcome).toHaveBeenCalledWith(
        expect.objectContaining({ result, enrollmentId: 'enrollment-1' }),
        session,
      );
      expect(effect).toMatchObject({
        beforeStatus: 'ACTIVE',
        afterStatus,
        progressionDecision: result,
      });
    });
  });

  it('blocks first submission while intake is paused but permits a requested supplement', async () => {
    await (service as any).lockCycleSubmission('cycle-1', false, session);
    expect(evaluationCycleModel.updateOne).toHaveBeenLastCalledWith(
      expect.objectContaining({
        intakePaused: { $ne: true },
        applicationEndAt: { $gt: expect.any(Date) },
      }),
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    await (service as any).lockCycleSubmission('cycle-1', true, session);
    expect(evaluationCycleModel.updateOne.mock.lastCall[0]).not.toHaveProperty('intakePaused');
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
      name: 'Điểm GPA',
      isMandatory: true,
      inputSchema: [
        { key: 'gpa', label: 'Điểm GPA', type: 'number', required: true, mapsTo: 'GPA' },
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
        fullName: 'Nguyễn Văn A',
        dateOfBirth: '2002-01-01',
        studentCode: 'SV12345',
        className: 'K65-CLC',
        cohortCode: 'K65',
        majorName: 'Khoa học máy tính',
        facultyName: 'Công nghệ thông tin',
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
