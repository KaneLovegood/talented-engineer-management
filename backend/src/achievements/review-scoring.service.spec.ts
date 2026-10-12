import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';
import { ReviewScoringService } from './services/review-scoring.service';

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

describe('ReviewScoringService', () => {
  let service: ReviewScoringService;
  let mocks: AchievementsTestMocks;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    service = new ReviewScoringService(
      {} as never,
      mocks.criterionModel as never,
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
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

        const [score] = await service.calculateCriterionScores(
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

      const [score] = await service.calculateCriterionScores('application-1', 'version-1', 'FINAL');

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

      const [score] = await service.calculateCriterionScores(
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

      const scores = await service.calculateCriterionScores(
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

      const scores = await service.calculateCriterionScores('application-1', 'version-1', 'FINAL');

      expect(scores).toHaveLength(0);
    });
  });
});
