import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { scoreCriterion } from '../../scoring/criterion-scoring';
import {
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';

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
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
  ) {}

  async calculateCriterionScores(
    applicationId: string,
    versionId: string,
    mode: CriterionScoreMode,
    options?: {
      app?: any;
      cycle?: { scoringRuleSetSnapshot?: any; scoringRuleSetVersionId?: string | null };
      criteria?: any[];
      achievements?: any[];
      policy?: 'LEGACY' | 'SUBMITTED_ONLY';
    },
  ): Promise<any[]> {
    const cycleSnapshot = options?.cycle?.scoringRuleSetSnapshot;
    let policy: 'LEGACY' | 'SUBMITTED_ONLY' | undefined =
      options?.policy ?? cycleSnapshot?.scoringPolicy;
    let criteria: any[] =
      options?.criteria && options.criteria.length
        ? options.criteria
        : Array.isArray(cycleSnapshot?.criteria)
          ? cycleSnapshot.criteria
          : [];
    if (
      (!policy || !criteria.length) &&
      versionId &&
      typeof this.ruleSetVersionModel?.findById === 'function'
    ) {
      const version = await this.ruleSetVersionModel.findById(versionId).lean().exec();
      if (!policy) {
        policy = ((version as any)?.scoringPolicy ?? 'LEGACY') as 'LEGACY' | 'SUBMITTED_ONLY';
      }
      if (!criteria.length) {
        criteria = getVersionCriteria(version);
      }
    }
    if (!policy) {
      policy = 'LEGACY';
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
          ? await appQuery.select({ attachedAchievements: 1 }).lean().exec()
          : await appQuery?.exec?.();
      }

      achievements = ((app?.attachedAchievements ?? []) as any[]).filter((achievement) =>
        mode === 'FINAL' ? achievement.reviewStatus === 'APPROVED' : true,
      );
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
