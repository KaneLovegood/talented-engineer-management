import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { NotificationsService } from '../../notifications/notifications.service';
import { normalizeScoreInput, toDecimal128 } from '../../scoring/decimal-score.util';
import {
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import type { CriterionScoreBreakdownRow } from '../../scoring/scoring.types';
import { resolveCycleScoringContext } from '../../scoring/services/cycle-snapshot.util';
import { APPLICATION_REVIEW_CHANGED } from '../application-submission';
import { allowedDecisionsFrom, isConfirmedApplicationStatus } from '../application-transitions';
import type {
  ApplicationReviewDecision,
  ScoreBreakdownRowDto,
} from '../dto/update-application-decision.dto';
import {
  assertMandatoryAndScoreDecision,
  assertReviewCanProceed,
  assertReviewCompletionForDecision,
  assertReviewRevisionMatch,
  readCycleMinimumScore,
} from '../lib/review-guards';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewScoringService } from './review-scoring.service';
import { ReviewerApplicationsService } from './reviewer-applications.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Chốt quyết định hồ sơ của giảng viên (đạt / cần bổ sung / không đạt) kèm
 * tính điểm FINAL, guard revision nguyên tử và thông báo. Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền API chốt.
 */
@Injectable()
export class ReviewDecisionService {
  private readonly logger = new Logger(ReviewDecisionService.name);

  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly connection: Connection,
    private readonly notificationsService: NotificationsService,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly reviewScoring: ReviewScoringService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly transitionHistory: ApplicationTransitionHistoryService,
    private readonly reviewerApplications: ReviewerApplicationsService,
  ) {}

  async updateApplicationStatus(
    user: AuthUser,
    id: string,
    dto: {
      status: ApplicationReviewDecision;
      reason?: string;
      decisionReason?: string;
      /** @deprecated Legacy alias, use `totalScore`. */
      score?: number;
      /** Canonical total score, service resolves `totalScore ?? score`. */
      totalScore?: number;
      scoreBreakdown?: ScoreBreakdownRowDto[];
      expectedSubmissionRevision?: number;
      expectedReviewRevision?: number;
      sendEmail?: boolean;
    },
  ): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    if (app.outcomeStatus || isConfirmedApplicationStatus(app.status)) {
      throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST' });
    }

    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền cập nhật hồ sơ này.');
    }
    assertReviewRevisionMatch(app as unknown as Record<string, any>, {
      expectedReviewRevision: dto.expectedReviewRevision,
      expectedSubmissionRevision: dto.expectedSubmissionRevision,
    });
    assertReviewCanProceed(app, cycle, true);

    const decisionReason = (dto.decisionReason ?? dto.reason)?.trim() || null;
    if ((dto.status === 'REJECTED' || dto.status === 'NEEDS_SUPPLEMENT') && !decisionReason) {
      throw new BadRequestException({
        code: 'APPLICATION_DECISION_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do cho quyết định không đạt hoặc yêu cầu bổ sung.',
      });
    }

    const minScore = readCycleMinimumScore(cycle);
    if (dto.status === 'APPROVED' && app.status === 'DRAFT') {
      throw new BadRequestException({
        code: 'APPLICATION_NOT_SUBMITTED',
        message: 'Không thể duyệt đạt hồ sơ chưa được nộp.',
      });
    }
    const preTxAchievements = await this.readAchievements(app, undefined, id);
    await this.assertDecisionConstraints({
      app,
      applicationId: id,
      achievements: preTxAchievements,
      cycle,
      dto,
      minScore,
    });

    let scoreBreakdown: Array<ScoreBreakdownRowDto | CriterionScoreBreakdownRow> = [];
    let decisionChanged = false;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        // Guard bản cũ: giảng viên tải revision 1, SV nộp revision 2 rồi GV
        // duyệt/chốt revision 1 phải bị 409 và không ghi quyết định.
        assertReviewRevisionMatch(current as unknown as Record<string, any>, {
          expectedReviewRevision: dto.expectedReviewRevision,
          expectedSubmissionRevision: dto.expectedSubmissionRevision,
        });
        assertReviewCanProceed(current, cycle, true);
        const seenSubmissionRevision = (current as any).submissionRevision ?? 0;
        const seenReviewRevision = (current as any).reviewRevision ?? 0;
        // Gửi trùng quyết định giống hệt thì no-op (chống bấm lặp), kể cả khi
        // bảng chuyển trạng thái không cho "chuyển" sang chính nó.
        if (current.status === dto.status && (current.decisionReason ?? null) === decisionReason) {
          return;
        }
        const reviewRows = await this.readAchievements(current, session, id);
        assertReviewCompletionForDecision({
          achievements: reviewRows,
          decision: dto.status,
          mandatoryCriterionCodes:
            dto.status === 'REJECTED'
              ? await this.readMandatoryCriterionCodes(cycle, session)
              : undefined,
        });
        const allowed = allowedDecisionsFrom(current.status);
        if (!allowed) {
          throw new ConflictException({
            code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST',
            message: 'Hồ sơ đã xác nhận. Hãy hoàn tác bước xác nhận trước khi sửa kết luận.',
          });
        }
        if (!allowed.includes(dto.status)) {
          throw new ConflictException({
            code: 'APPLICATION_TRANSITION_NOT_ALLOWED',
            fromStatus: current.status,
            message: `Không thể chuyển hồ sơ từ ${current.status} sang ${dto.status}.`,
            toStatus: dto.status,
          });
        }
        if (current.status === 'DRAFT' && dto.status === 'APPROVED') {
          throw new ConflictException({ code: 'APPLICATION_NOT_SUBMITTED' });
        }
        const computed = await this.computeScores(id, current, cycle, dto);
        scoreBreakdown = computed.scoreBreakdown;
        const finalScore = computed.finalScore;
        await this.assertDecisionConstraints({
          app: current,
          applicationId: id,
          achievements: reviewRows,
          asConflict: true,
          cycle,
          dto,
          finalScore,
          minScore,
          session,
        });
        const beforeState = {
          status: current.status,
          decisionEffect: current.decisionEffect,
        };
        if (current.status !== dto.status) {
          decisionChanged = true;
          // Quyết định duyệt không tự tạo tác động enrollment/progression nữa:
          // từ chối không loại sinh viên khỏi chương trình, duyệt đạt chờ bước
          // xác nhận riêng. Lịch sử tác động cũ (nếu có) được giữ trong snapshot
          // transition và audit, enrollment giữ nguyên hiện trạng.
          current.decisionEffect = null;
        }
        current.status = dto.status;
        current.decisionReason = decisionReason;
        current.scoreBreakdown = scoreBreakdown as any;
        current.totalScore = toDecimal128(finalScore);
        // Ghi bằng điều kiện nguyên tử trên revision: hai giảng viên cùng chốt
        // hoặc sinh viên nộp lại xen giữa thì bên sau bị 409, không ghi đè
        // bản mới. reviewRevision tăng khi kết quả duyệt thay đổi.
        const persisted = await this.applicationModel.updateOne(
          {
            _id: id,
            reviewRevision: seenReviewRevision,
            submissionRevision: seenSubmissionRevision,
          },
          {
            $set: {
              decisionEffect: current.decisionEffect,
              decisionReason: current.decisionReason,
              scoreBreakdown: current.scoreBreakdown,
              status: current.status,
              totalScore: current.totalScore,
            },
            $inc: { reviewRevision: decisionChanged ? 1 : 0 },
          },
          { session },
        );
        if (persisted.matchedCount !== 1) {
          throw new ConflictException({
            code: APPLICATION_REVIEW_CHANGED,
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải bản mới trước khi chốt.',
          });
        }
        if (decisionChanged) {
          await this.transitionHistory.recordApplicationTransition(
            {
              action: 'DECISION',
              actorUserId: user.id,
              applicationId: id,
              applicationVersion: await this.applicationLocks.readCycleReviewRevision(
                cycle._id,
                session,
              ),
              fromStatus: beforeState.status,
              reason: decisionReason,
              snapshot: {
                after: {
                  ...this.transitionHistory.snapshotApplicationState(current),
                  submissionRevision: seenSubmissionRevision,
                },
                before: {
                  decisionEffect: beforeState.decisionEffect ?? null,
                  decisionReason: null,
                  status: beforeState.status,
                  submissionRevision: seenSubmissionRevision,
                },
              },
              toStatus: current.status,
            },
            session,
          );
        }
        await this.transitionHistory.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_DECISION_UPDATED',
            afterState: {
              reason: decisionReason,
              status: current.status,
              decisionEffect: current.decisionEffect,
            },
            beforeState,
            entityId: id,
            entityType: 'APPLICATION',
            metadata: {
              reviewRevision: seenReviewRevision + (decisionChanged ? 1 : 0),
              submissionRevision: seenSubmissionRevision,
            },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const notifyOptions = dto.sendEmail ? { sendEmail: true } : undefined;

    if (decisionChanged && dto.status === 'APPROVED') {
      const score = scoreBreakdown.reduce((total, item) => total + (Number(item.score) || 0), 0);
      const notifyApproved =
        notifyOptions !== undefined
          ? this.notificationsService?.notifyApplicationApproved(id, score, notifyOptions)
          : this.notificationsService?.notifyApplicationApproved(id, score);
      notifyApproved?.catch((error) => {
        this.logger.error(
          `Failed to send application-approved notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'NEEDS_SUPPLEMENT') {
      // Thông báo nền: mặc định in-app, gửi kèm email khi giảng viên chọn sendEmail.
      // Không chặn response; lỗi chỉ log, không làm fail request chốt hồ sơ.
      void this.sendSupplementNotificationInBackground(
        (cycle as { scoringRuleSetVersionId?: string } | null)?.scoringRuleSetVersionId,
        id,
        notifyOptions,
      ).catch((error) => {
        this.logger.error(
          `Failed to send supplement notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'REJECTED') {
      const notifyRejected =
        notifyOptions !== undefined
          ? this.notificationsService?.notifyApplicationRejected(
              id,
              decisionReason ?? undefined,
              notifyOptions,
            )
          : this.notificationsService?.notifyApplicationRejected(id, decisionReason ?? undefined);
      notifyRejected?.catch((error) => {
        this.logger.error(
          `Failed to send application-rejected notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    return this.reviewerApplications.getApplicationDetails(user, id);
  }

  private async assertDecisionConstraints(input: {
    achievements: any[];
    app: ApplicationDocument;
    applicationId: string;
    asConflict?: boolean;
    cycle: EvaluationCycleDocument;
    dto: {
      score?: number;
      scoreBreakdown?: ScoreBreakdownRowDto[];
      status: ApplicationReviewDecision;
      totalScore?: number;
    };
    finalScore?: number;
    minScore: number | null;
    session?: ClientSession;
  }): Promise<void> {
    const { achievements, app, applicationId, asConflict, cycle, dto, minScore, session } = input;
    if (dto.status === 'NEEDS_SUPPLEMENT') {
      return;
    }
    const resolved = await resolveCycleScoringContext(
      cycle,
      { ruleSetVersionModel: this.ruleSetVersionModel },
      { includeRuleSet: false, session },
    );
    const mandatoryCriteria = resolved.criteria.filter((c) => c.isMandatory);
    const needsScore =
      minScore !== null &&
      (dto.status === 'APPROVED' ||
        (dto.status === 'REJECTED' &&
          mandatoryCriteria.every((c) => {
            const m = achievements.find((a) => a.criterionCode === c.code);
            return m && m.reviewStatus === 'APPROVED';
          })));
    const score =
      input.finalScore ??
      (needsScore ? (await this.computeScores(applicationId, app, cycle, dto)).finalScore : null);
    assertMandatoryAndScoreDecision({
      achievements,
      asConflict,
      mandatoryCriteria,
      minScore,
      score,
      status: dto.status,
    });
  }

  private async readMandatoryCriterionCodes(
    cycle: EvaluationCycleDocument,
    session: ClientSession,
  ): Promise<ReadonlySet<string>> {
    const resolved = await resolveCycleScoringContext(
      cycle,
      { ruleSetVersionModel: this.ruleSetVersionModel },
      { includeRuleSet: false, session },
    );
    return new Set(
      resolved.criteria
        .filter((criterion) => criterion.isMandatory)
        .map((criterion) => criterion.code),
    );
  }

  private async readAchievements(
    app: ApplicationDocument,
    _session?: ClientSession,
    _fallbackApplicationId?: string,
  ): Promise<any[]> {
    return (app.attachedAchievements ?? []) as any[];
  }

  private async computeScores(
    applicationId: string,
    app: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    dto: { score?: number; totalScore?: number; scoreBreakdown?: ScoreBreakdownRowDto[] },
  ): Promise<{
    finalScore: number;
    scoreBreakdown: Array<ScoreBreakdownRowDto | CriterionScoreBreakdownRow>;
  }> {
    const calculatedScores =
      cycle.scoringRuleSetVersionId || cycle.scoringRuleSetSnapshot?.criteria?.length
        ? await this.reviewScoring.calculateCriterionScores(
            String(app._id ?? applicationId),
            cycle.scoringRuleSetVersionId,
            'FINAL',
            { app, cycle },
          )
        : [];
    const sourceBreakdown =
      dto.scoreBreakdown ?? ((app.scoreBreakdown ?? []) as ScoreBreakdownRowDto[]);
    const attached = (app.attachedAchievements ?? []) as Array<{
      criterionCode?: string;
      reviewStatus?: string;
    }>;
    const submittedCodes = new Set(attached.map((item) => item.criterionCode).filter(Boolean));
    const approvedCodes = new Set(
      attached
        .filter((item) => item.reviewStatus === 'APPROVED' && item.criterionCode)
        .map((item) => item.criterionCode),
    );
    const manualScores = sourceBreakdown
      .filter((item) => item.isAutoScored === false)
      .map((item) =>
        submittedCodes.has(item.criterionCode) && !approvedCodes.has(item.criterionCode)
          ? { ...item, rawScore: 0, score: 0 }
          : item,
      );
    const manualCriterionCodes = new Set(manualScores.map((item) => item.criterionCode));
    const scoreBreakdown = [
      ...manualScores,
      ...calculatedScores.filter((item) => !manualCriterionCodes.has(item.criterionCode)),
    ];
    const explicitTotal = normalizeScoreInput({
      score: dto.score,
      totalScore: dto.totalScore,
    });
    const derivedTotal = scoreBreakdown.reduce(
      (total, item) => total + (Number(item.score) || 0),
      0,
    );
    return {
      finalScore: explicitTotal ?? derivedTotal,
      scoreBreakdown,
    };
  }

  private async sendSupplementNotificationInBackground(
    ruleSetVersionId: string | undefined,
    applicationId: string,
    options?: { sendEmail?: boolean },
  ): Promise<void> {
    const appQuery = this.applicationModel?.findById?.(applicationId);
    const app = appQuery?.select
      ? await appQuery.select({ attachedAchievements: 1 }).lean().exec()
      : await appQuery?.exec?.();
    const supplementAchievements: Array<{
      criterionCode: string;
      reviewerComment?: string | null;
    }> = ((app?.attachedAchievements ?? []) as any[])
      .filter((item) => item.reviewStatus === 'NEEDS_SUPPLEMENT')
      .map((item) => ({
        criterionCode: item.criterionCode,
        reviewerComment: item.reviewerComment,
      }));
    const nameByCode = new Map<string, string>();
    if (ruleSetVersionId && supplementAchievements.length > 0) {
      const version = await this.ruleSetVersionModel
        .findById(ruleSetVersionId)
        .select({ 'criteria.code': 1, 'criteria.name': 1 })
        .lean()
        .exec();
      const neededCodes = new Set(supplementAchievements.map((item) => item.criterionCode));
      for (const criterion of getVersionCriteria(version)) {
        if (neededCodes.has(criterion.code)) {
          nameByCode.set(criterion.code, criterion.name);
        }
      }
    }
    const items = supplementAchievements.map((item) => ({
      comment: item.reviewerComment ?? null,
      criterionCode: item.criterionCode,
      criterionName: nameByCode.get(item.criterionCode) ?? item.criterionCode,
    }));
    if (options !== undefined) {
      await this.notificationsService.notifyApplicationNeedsSupplement(
        applicationId,
        items,
        options,
      );
      return;
    }
    await this.notificationsService.notifyApplicationNeedsSupplement(applicationId, items);
  }
}
