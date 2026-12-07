import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { toDecimal128 } from '../../scoring/decimal-score.util';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import type { CriterionScoreBreakdownRow } from '../../scoring/scoring.types';
import { resolveCycleScoringContext } from '../../scoring/services/cycle-snapshot.util';
import { assertReviewCanProceed } from '../lib/review-guards';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ReviewScoringService } from './review-scoring.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Chấm điểm thủ công từng tiêu chí của giảng viên (ghi đè điểm auto). Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền API chấm điểm.
 */
@Injectable()
export class ReviewScoreService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly connection: Connection,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly reviewScoring: ReviewScoringService,
    private readonly applicationLocks: ApplicationLockService,
  ) {}

  async updateSingleCriterionScore(
    user: AuthUser,
    applicationId: string,
    criterionCode: string,
    dto: { score?: number; isAutoScored: boolean },
  ): Promise<any> {
    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    const isMajorHead = user.roleCodes?.includes('MAJOR_HEAD') ?? false;
    const isCoordinator = user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;
    const hasApprovePermission = Array.isArray(user.permissions)
      ? user.permissions.includes('PROGRAM_CYCLE_APPROVE')
      : isMajorHead || isCoordinator;

    if (!isSystemAdmin && !hasApprovePermission) {
      throw new ForbiddenException('Bạn không có quyền chấm điểm.');
    }

    const app = await this.applicationModel.findById(applicationId).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền chấm điểm hồ sơ này.');
    }
    assertReviewCanProceed(app, cycle);
    if (app.status !== 'PENDING') {
      throw new ConflictException({ code: 'APPLICATION_NOT_PENDING_REVIEW' });
    }

    const resolved = await resolveCycleScoringContext(
      cycle,
      { ruleSetVersionModel: this.ruleSetVersionModel },
      { includeRuleSet: false },
    );
    const criteria: any[] = resolved.criteria;

    let computedScores: any[] = [];
    if (cycle.scoringRuleSetVersionId || criteria.length > 0) {
      try {
        computedScores = await this.reviewScoring.calculateCriterionScores(
          applicationId,
          cycle.scoringRuleSetVersionId,
          'PREVIEW',
          { app, criteria, cycle, policy: resolved.scoringPolicy },
        );
      } catch {
        computedScores = [];
      }
    }
    const computedMap = new Map<string, any>(computedScores.map((c) => [c.criterionCode, c]));

    const existingBreakdown = [...(app.scoreBreakdown || [])];
    const targetCriterion = criteria.find((c) => c.code === criterionCode);
    if (!targetCriterion) {
      throw new NotFoundException(
        `Không tìm thấy tiêu chí ${criterionCode} trong bộ tiêu chí của đợt.`,
      );
    }
    const critName = targetCriterion.name || criterionCode;
    const maxScore = Number(
      targetCriterion.maxScore?.toString?.() ?? targetCriterion.maxScore ?? 0,
    );

    if (!dto.isAutoScored) {
      if (dto.score === undefined || dto.score === null || !Number.isFinite(dto.score)) {
        throw new BadRequestException('Điểm chấm thủ công không hợp lệ.');
      }
      if (dto.score < 0 || dto.score > maxScore) {
        throw new BadRequestException({
          code: 'CRITERION_SCORE_OUT_OF_RANGE',
          maxScore,
          message: `Điểm tiêu chí ${criterionCode} phải nằm trong khoảng từ 0 đến ${maxScore}.`,
          score: dto.score,
        });
      }
    }

    const autoScore = computedMap.get(criterionCode)?.score ?? 0;
    const rawFinalScore = dto.isAutoScored ? autoScore : (dto.score ?? autoScore);
    const finalScore = Math.round(rawFinalScore * 100) / 100;

    const existingIdx = existingBreakdown.findIndex((b: any) => b.criterionCode === criterionCode);
    const computedRow = computedMap.get(criterionCode);
    const baseRow: CriterionScoreBreakdownRow = (existingIdx >= 0
      ? existingBreakdown[existingIdx]
      : computedRow) ?? {
      criterionId: targetCriterion?._id?.toString() ?? '',
      criterionCode,
      criterionName: critName,
      rawScore: finalScore,
      weight: Number(targetCriterion?.weight?.toString?.() ?? targetCriterion?.weight ?? 1),
      score: finalScore,
      maxScore: Number(targetCriterion?.maxScore?.toString?.() ?? targetCriterion?.maxScore ?? 10),
      maxWeightedScore: Number(
        targetCriterion?.maxScore?.toString?.() ?? targetCriterion?.maxScore ?? 10,
      ),
      isAutoScored: dto.isAutoScored,
      fellBack: false,
      disqualified: false,
      sourceAchievementId: null,
      details: [],
    };

    const updatedRow: CriterionScoreBreakdownRow = {
      ...baseRow,
      score: finalScore,
      rawScore: dto.isAutoScored ? (computedRow?.rawScore ?? finalScore) : finalScore,
      isAutoScored: dto.isAutoScored,
    };

    if (existingIdx >= 0) {
      existingBreakdown[existingIdx] = updatedRow;
    } else {
      existingBreakdown.push(updatedRow);
    }

    let newTotal = 0;
    for (const crit of criteria) {
      const breakdownRow = existingBreakdown.find((b: any) => b.criterionCode === crit.code);
      if (breakdownRow) {
        newTotal += Number(breakdownRow.score || 0);
      } else {
        newTotal += Number(computedMap.get(crit.code)?.score || 0);
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockCycleReview(cycle._id, session);
        const updated = await this.applicationModel.updateOne(
          {
            _id: app._id,
            status: app.status,
            ...(app.updatedAt ? { updatedAt: app.updatedAt } : {}),
          },
          {
            $set: {
              scoreBreakdown: existingBreakdown,
              totalScore: toDecimal128(Math.round(newTotal * 100) / 100),
            },
          },
          { session },
        );
        if (updated.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
      });
    } finally {
      await session.endSession();
    }

    return {
      applicationId: app._id,
      criterionCode,
      score: finalScore,
      isAutoScored: dto.isAutoScored,
      totalScore: Math.round(newTotal * 100) / 100,
      scoreBreakdown: existingBreakdown,
    };
  }
}
