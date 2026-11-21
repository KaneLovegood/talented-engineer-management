import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { ADMIN_ROLE_CODES } from '../../auth/admin-roles.constants';
import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import {
  allowedActionsForApplication,
  type ApplicationAllowedAction,
} from '../application-transitions';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
  isApplicationAchievementsMigrated,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewScoringService } from './review-scoring.service';
import { ReviewerListEnrichService } from './reviewer-list-enrich.service';
import { type ReviewerListQuery, ReviewerListQueryService } from './reviewer-list-query.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Đọc hồ sơ cho cán bộ duyệt: danh sách phân trang, chi tiết kèm điểm tính
 * lại và revision polling. Được AchievementsService (facade) khởi tạo nội bộ
 * và ủy quyền toàn bộ API đọc reviewer.
 */
@Injectable()
export class ReviewerApplicationsService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly listQuery: ReviewerListQueryService,
    private readonly listEnrich: ReviewerListEnrichService,
    private readonly reviewScoring: ReviewScoringService,
    private readonly transitionHistory: ApplicationTransitionHistoryService,
  ) {}

  async listApplicationsForReviewer(
    user: AuthUser,
    query: ReviewerListQuery,
  ): Promise<any[] | { items: any[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    const resolved = await this.listQuery.buildListFilter(user, query);
    if (resolved.kind === 'empty-list') {
      return [];
    }
    if (resolved.kind === 'empty-page') {
      return this.listQuery.getEmptyPage();
    }
    const { applications, pagination } = await this.listQuery.fetchSortedPage(resolved, query);
    const resultList = await this.listEnrich.enrichApplications(applications, {
      criterionCode: resolved.criterionCode,
      criterionDetailsByAppId: resolved.criterionDetailsByAppId,
      criterionScores: resolved.criterionScores,
    });
    if (pagination) {
      return {
        hasMore: pagination.hasMore,
        items: resultList,
        nextCursor: pagination.nextCursor,
        total: pagination.total,
      };
    }
    return resultList;
  }

  async getApplicationDetails(user: AuthUser, id: string): Promise<any> {
    const isSystemAdmin =
      user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes?.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes?.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes?.includes(r));

    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem chi tiết hồ sơ.');
    }

    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    if (app.status === 'DRAFT') {
      throw new NotFoundException('Hồ sơ không tồn tại.');
    }

    let scopedCycle: any = null;
    if (!isSystemAdmin) {
      scopedCycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
      if (
        !scopedCycle ||
        !(await this.reviewerScope.canReviewProgram(user, scopedCycle.programId))
      ) {
        throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ này.');
      }
    }

    const student = await this.authUserModel.findById(app.studentId).exec();
    const achievements = isApplicationAchievementsMigrated(app)
      ? ([...(app.attachedAchievements ?? [])] as any[])
      : await this.applicationAchievementModel.find({ applicationId: id }).exec();
    const cycle =
      scopedCycle ?? (await this.evaluationCycleModel.findById(app.evaluationCycleId).exec());
    let criteria: any[] = [];
    if (cycle?.scoringRuleSetVersionId) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
        .sort({ code: 1 })
        .lean()
        .exec();
    }
    const achievementTypeIds = achievements
      .map((achievement) => (achievement.achievementSnapshot as any)?.achievementTypeId)
      .filter(Boolean);
    const types = await this.achievementTypeModel
      .find({ _id: { $in: achievementTypeIds } })
      .lean()
      .exec();
    const typeMap = new Map(types.map((type) => [type._id.toString(), type]));

    // Hồ sơ chưa có điểm thủ công/quyết định đã lưu nhưng stored totalScore = 0
    // (nộp trước khi hệ thống tự lưu điểm lúc nộp) thì tính lại live giống list view,
    // tránh sidebar hiển thị 0đ trong khi computedBreakdown có điểm.
    const storedBreakdown = Array.isArray(app.scoreBreakdown) ? app.scoreBreakdown : [];
    const hasManualScore = storedBreakdown.some((row: any) => row.isAutoScored === false);
    const storedTotal = fromDecimal128(app.totalScore as never);
    const computedBreakdown: any[] = cycle?.scoringRuleSetVersionId
      ? await this.reviewScoring.calculateCriterionScores(
          id,
          cycle.scoringRuleSetVersionId,
          'PREVIEW',
          {
            app,
            criteria,
            achievements,
          },
        )
      : [];
    let displayTotalScore = storedTotal;
    if (!hasManualScore && !(storedTotal > 0) && computedBreakdown.length > 0) {
      const liveTotal = computedBreakdown.reduce((sum, row) => sum + (Number(row?.score) || 0), 0);
      displayTotalScore = Math.round(liveTotal * 100) / 100;
    }

    // Hành động cán bộ được phép + thao tác hoàn tác được, do backend suy ra
    // để giao diện không tự suy đoán (kể cả khi đợt đã hết hạn/ENDED).
    const undoableTransitionDoc = await this.transitionHistory.getUndoableTransition(id);
    const allowedActions: ApplicationAllowedAction[] = allowedActionsForApplication({
      cycleType: cycle?.type ?? '',
      hasUndoableTransition: Boolean(undoableTransitionDoc),
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
    });

    return {
      id: app._id,
      studentId: app.studentId,
      applicationForm: app.applicationForm ?? null,
      studentProfileSnapshot: app.studentProfileSnapshot ?? null,
      studyPlan: app.studyPlan ?? null,
      applicationPdfFileId: app.applicationPdfFileId ?? null,
      studentName: student?.name ?? 'Sinh viên',
      studentCode: student?.institutionalCode ?? 'N/A',
      evaluationCycleId: app.evaluationCycleId,
      cycleName: cycle?.name ?? 'Đợt xét tuyển KSTN',
      cycleStatus: cycle?.status ?? null,
      cycleType: cycle?.type ?? null,
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
      allowedActions: cycle?.status === 'IN_PROGRESS' ? allowedActions : [],
      undoableTransition: this.transitionHistory.presentUndoableTransition(undoableTransitionDoc),
      totalScore: displayTotalScore,
      scoreBreakdown: app.scoreBreakdown ?? [],
      computedBreakdown,
      rank: app.rank,
      decisionReason: app.decisionReason ?? null,
      decisionEffect: app.decisionEffect ?? null,
      requiresCriteriaResubmission: app.requiresCriteriaResubmission === true,
      submittedAt: app.submittedAt?.toISOString() ?? null,
      submissionRevision: (app as any).submissionRevision ?? 0,
      reviewRevision: (app as any).reviewRevision ?? 0,
      resubmitCount: app.resubmitCount ?? 0,
      lastResubmittedAt: app.lastResubmittedAt?.toISOString() ?? null,
      updatedAt: app.updatedAt?.toISOString() ?? null,
      criteria: criteria.map((c) => ({
        id: c._id,
        code: c.code,
        name: c.name,
        description: c.description,
        maxScore: Number(c.maxScore?.toString?.() ?? c.maxScore ?? 10),
        weight: Number(c.weight?.toString?.() ?? c.weight ?? 1),
        isMandatory: c.isMandatory ?? false,
        inputSchema: c.inputSchema ?? [],
        scoring: c.scoring ?? { groups: [] },
      })),
      achievements: achievements.map((ach) => {
        const snap = (ach.achievementSnapshot || {}) as any;
        const typeInfo = typeMap.get(snap.achievementTypeId?.toString());
        return {
          id: ach._id,
          sourceAchievementId: ach.sourceAchievementId,
          criterionCode: ach.criterionCode,
          reviewStatus: ach.reviewStatus,
          reviewerComment: ach.reviewerComment ?? null,
          isResubmitted: (ach as any).isResubmitted === true,
          contentFingerprint: (ach as any).contentFingerprint ?? null,
          lastChangedSubmissionRevision: (ach as any).lastChangedSubmissionRevision ?? null,
          reviewedSubmissionRevision: (ach as any).reviewedSubmissionRevision ?? null,
          achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          snapshot: {
            ...snap,
            achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          },
        };
      }),
    };
  }

  async getApplicationRevision(
    user: AuthUser,
    id: string,
  ): Promise<{ reviewRevision: number; submissionRevision: number; submittedAt: string | null }> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app || app.status === 'DRAFT') {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ này.');
    }
    return {
      reviewRevision: (app as any).reviewRevision ?? 0,
      submissionRevision: (app as any).submissionRevision ?? 0,
      submittedAt: app.submittedAt ? new Date(app.submittedAt).toISOString() : null,
    };
  }
}
