import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { scoreCriterion } from '../../scoring/criterion-scoring';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
  isApplicationAchievementsMigrated,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';

export type CriterionScoreMode = 'PREVIEW' | 'FINAL';

/**
 * Tính điểm tiêu chí cho luồng duyệt (preview/final) bằng cùng scoring
 * engine với luồng nộp. Được các service reviewer-detail/appraisal/review
 * gọi để hiển thị và chốt điểm.
 */
@Injectable()
export class ReviewScoringService {
  constructor(
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
  ) {}

  async calculateCriterionScores(
    applicationId: string,
    versionId: string,
    mode: CriterionScoreMode,
    options?: {
      app?: any;
      criteria?: any[];
      achievements?: any[];
      policy?: 'LEGACY' | 'SUBMITTED_ONLY';
    },
  ): Promise<any[]> {
    let policy: 'LEGACY' | 'SUBMITTED_ONLY' | undefined = options?.policy;
    if (!policy) {
      const version =
        versionId && typeof this.ruleSetVersionModel?.findById === 'function'
          ? await this.ruleSetVersionModel.findById(versionId).lean().exec()
          : null;
      policy = ((version as any)?.scoringPolicy ?? 'LEGACY') as 'LEGACY' | 'SUBMITTED_ONLY';
    }

    let criteria: any[] = options?.criteria ?? [];
    if (!criteria.length) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: versionId })
        .lean()
        .exec();
    }
    if (!criteria.length) {
      return [];
    }

    let achievements: any[];
    if (options?.achievements && Array.isArray(options.achievements)) {
      achievements =
        mode === 'FINAL'
          ? options.achievements.filter((a) => a.reviewStatus === 'APPROVED')
          : options.achievements;
    } else {
      let app = options?.app;
      if (!app && typeof this.applicationModel?.findById === 'function') {
        const appQuery = this.applicationModel.findById(applicationId);
        app = appQuery?.select
          ? await appQuery
              .select({ attachedAchievements: 1, attachedAchievementsMigratedAt: 1 })
              .lean()
              .exec()
          : null;
      }

      if (isApplicationAchievementsMigrated(app)) {
        achievements = ((app?.attachedAchievements ?? []) as any[]).filter((achievement) =>
          mode === 'FINAL' ? achievement.reviewStatus === 'APPROVED' : true,
        );
      } else {
        achievements = await this.applicationAchievementModel
          .find(
            mode === 'FINAL'
              ? { applicationId, reviewStatus: 'APPROVED' as const }
              : { applicationId },
          )
          .lean()
          .exec();
      }
    }

    const targetCriteria =
      policy === 'SUBMITTED_ONLY'
        ? criteria.filter((criterion) =>
            achievements.some((achievement) => achievement.criterionCode === criterion.code),
          )
        : criteria;

    return targetCriteria.map((criterion) => {
      const matches = achievements.filter(
        (achievement) => achievement.criterionCode === criterion.code,
      );
      const score = scoreCriterion(criterion as any, matches as any, policy);
      if (mode === 'FINAL') {
        return score;
      }
      const selectedEvidence = matches.find(
        (achievement) => achievement.sourceAchievementId === score.sourceAchievementId,
      );
      return { ...score, evidenceReviewStatus: selectedEvidence?.reviewStatus ?? null };
    });
  }
}
