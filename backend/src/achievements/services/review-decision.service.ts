import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { NotificationsService } from '../../notifications/notifications.service';
import { normalizeScoreInput, toDecimal128 } from '../../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import type { CriterionScoreBreakdownRow } from '../../scoring/scoring.types';
import { APPLICATION_REVIEW_CHANGED } from '../application-submission';
import { allowedDecisionsFrom, isConfirmedApplicationStatus } from '../application-transitions';
import type {
  ApplicationReviewDecision,
  ScoreBreakdownRowDto,
} from '../dto/update-application-decision.dto';
import { assertReviewCanProceed, assertReviewRevisionMatch } from '../lib/review-guards';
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
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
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

    if (dto.status === 'APPROVED') {
      if (app.status === 'DRAFT') {
        throw new BadRequestException({
          code: 'APPLICATION_NOT_SUBMITTED',
          message: 'Không thể duyệt đạt hồ sơ chưa được nộp.',
        });
      }
      if (cycle?.scoringRuleSetVersionId) {
        const mandatoryCriteria = await this.criterionModel
          .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
          .lean()
          .exec();

        if (mandatoryCriteria.length > 0) {
          const achievements = isApplicationAchievementsMigrated(app)
            ? ((app.attachedAchievements ?? []) as any[])
            : await this.applicationAchievementModel.find({ applicationId: id }).lean().exec();

          for (const crit of mandatoryCriteria) {
            const matched = achievements.find((a) => a.criterionCode === crit.code);
            if (!matched) {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ: Tiêu chí bắt buộc "${crit.name}" chưa nộp minh chứng.`,
              );
            }
            if (matched.reviewStatus === 'REJECTED') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ do tiêu chí bắt buộc "${crit.name}" không đạt.`,
              );
            }
            if (matched.reviewStatus === 'NEEDS_SUPPLEMENT') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ do tiêu chí bắt buộc "${crit.name}" cần bổ sung minh chứng.`,
              );
            }
            if (matched.reviewStatus !== 'APPROVED') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ: Tiêu chí bắt buộc "${crit.name}" chưa được thẩm định đạt.`,
              );
            }
          }
        }
      }
    }

    // Chỉ được từ chối cả hồ sơ khi có tiêu chí BẮT BUỘC không đạt (fail).
    // Tiêu chí tùy chọn không đạt chỉ bị trừ điểm (0đ ở FINAL), hồ sơ vẫn đạt.
    if (dto.status === 'REJECTED' && cycle?.scoringRuleSetVersionId) {
      const mandatoryCriteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
        .lean()
        .exec();

      if (mandatoryCriteria.length > 0) {
        const achievements = await this.applicationAchievementModel
          .find({ applicationId: id })
          .lean()
          .exec();

        const hasMandatoryFailure = mandatoryCriteria.some((crit) => {
          const matched = achievements.find((a) => a.criterionCode === crit.code);
          return !matched || matched.reviewStatus !== 'APPROVED';
        });

        if (!hasMandatoryFailure) {
          throw new BadRequestException({
            code: 'REJECTED_REQUIRES_MANDATORY_FAILURE',
            message:
              'Chỉ được từ chối hồ sơ khi có tiêu chí bắt buộc không đạt. Tiêu chí tùy chọn không đạt chỉ bị trừ điểm.',
          });
        }
      }
    }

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
        const reviewRows = isApplicationAchievementsMigrated(current)
          ? (current.attachedAchievements ?? [])
          : await this.applicationAchievementModel
              .find({ applicationId: id })
              .session(session)
              .lean()
              .exec();
        if (reviewRows.some((row) => row.reviewStatus === 'PENDING')) {
          throw new ConflictException({
            code: 'APPLICATION_REVIEW_INCOMPLETE',
            message: 'Còn thành tích chưa được thẩm định.',
          });
        }
        const seenSubmissionRevision = (current as any).submissionRevision ?? 0;
        const seenReviewRevision = (current as any).reviewRevision ?? 0;
        // Gửi trùng quyết định giống hệt thì no-op (chống bấm lặp), kể cả khi
        // bảng chuyển trạng thái không cho "chuyển" sang chính nó.
        if (current.status === dto.status && (current.decisionReason ?? null) === decisionReason) {
          return;
        }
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
        if (dto.status === 'APPROVED' && cycle.scoringRuleSetVersionId) {
          const mandatory = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
            .session(session)
            .lean()
            .exec();
          const reviewed = isApplicationAchievementsMigrated(current)
            ? ((current.attachedAchievements ?? []) as any[])
            : await this.applicationAchievementModel
                .find({ applicationId: id })
                .session(session)
                .lean()
                .exec();
          const unapproved = mandatory.find(
            (criterion) =>
              !reviewed.some(
                (achievement) =>
                  achievement.criterionCode === criterion.code &&
                  achievement.reviewStatus === 'APPROVED',
              ),
          );
          if (unapproved) {
            throw new ConflictException({
              code: 'MANDATORY_CRITERION_NOT_APPROVED',
              criterionCode: unapproved.code,
            });
          }
        }
        if (dto.status === 'REJECTED' && cycle.scoringRuleSetVersionId) {
          const mandatory = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
            .session(session)
            .lean()
            .exec();
          if (mandatory.length > 0) {
            const reviewed = await this.applicationAchievementModel
              .find({ applicationId: id })
              .session(session)
              .lean()
              .exec();
            const hasMandatoryFailure = mandatory.some(
              (criterion) =>
                !reviewed.some(
                  (achievement) =>
                    achievement.criterionCode === criterion.code &&
                    achievement.reviewStatus === 'APPROVED',
                ),
            );
            if (!hasMandatoryFailure) {
              throw new ConflictException({
                code: 'REJECTED_REQUIRES_MANDATORY_FAILURE',
                message:
                  'Chỉ được từ chối hồ sơ khi có tiêu chí bắt buộc không đạt. Tiêu chí tùy chọn không đạt chỉ bị trừ điểm.',
              });
            }
          }
        }
        const calculatedScores = cycle.scoringRuleSetVersionId
          ? await this.reviewScoring.calculateCriterionScores(
              id,
              cycle.scoringRuleSetVersionId,
              'FINAL',
              {
                app: current,
              },
            )
          : [];
        const manualScores = (dto.scoreBreakdown ?? []).filter(
          (item) => item.isAutoScored === false,
        );
        const manualCriterionCodes = new Set(manualScores.map((item) => item.criterionCode));
        scoreBreakdown = [
          ...manualScores,
          ...calculatedScores.filter((item) => !manualCriterionCodes.has(item.criterionCode)),
        ];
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
        // Canonical `totalScore`, fallback legacy `score`; breakdown sum when absent.
        const explicitTotal = normalizeScoreInput({
          score: dto.score,
          totalScore: dto.totalScore,
        });
        const derivedTotal = scoreBreakdown.reduce(
          (total, item) => total + (Number(item.score) || 0),
          0,
        );
        current.totalScore = toDecimal128(explicitTotal ?? derivedTotal);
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

    if (decisionChanged && dto.status === 'APPROVED') {
      const score = scoreBreakdown.reduce((total, item) => total + (Number(item.score) || 0), 0);
      this.notificationsService?.notifyApplicationApproved(id, score)?.catch((error) => {
        this.logger.error(
          `Failed to send application-approved notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'NEEDS_SUPPLEMENT') {
      // Thông báo nền (chỉ in-app, không gửi mail trong khâu duyệt):
      // không chặn response, lỗi chỉ log, không làm fail request chốt hồ sơ.
      void this.sendSupplementNotificationInBackground(
        (cycle as { scoringRuleSetVersionId?: string } | null)?.scoringRuleSetVersionId,
        id,
      ).catch((error) => {
        this.logger.error(
          `Failed to send supplement notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'REJECTED') {
      this.notificationsService
        ?.notifyApplicationRejected(id, dto.decisionReason)
        ?.catch((error) => {
          this.logger.error(
            `Failed to send application-rejected notification for application ${id}`,
            error instanceof Error ? error.stack : String(error),
          );
        });
    }

    return this.reviewerApplications.getApplicationDetails(user, id);
  }

  private async sendSupplementNotificationInBackground(
    ruleSetVersionId: string | undefined,
    applicationId: string,
  ): Promise<void> {
    const appQuery = this.applicationModel?.findById?.(applicationId);
    const app = appQuery?.select
      ? await appQuery
          .select({ attachedAchievements: 1, attachedAchievementsMigratedAt: 1 })
          .lean()
          .exec()
      : null;
    let supplementAchievements: Array<{ criterionCode: string; reviewerComment?: string | null }>;
    if (isApplicationAchievementsMigrated(app)) {
      supplementAchievements = ((app?.attachedAchievements ?? []) as any[])
        .filter((item) => item.reviewStatus === 'NEEDS_SUPPLEMENT')
        .map((item) => ({
          criterionCode: item.criterionCode,
          reviewerComment: item.reviewerComment,
        }));
    } else {
      supplementAchievements = await this.applicationAchievementModel
        .find({ applicationId, reviewStatus: 'NEEDS_SUPPLEMENT' })
        .select({ criterionCode: 1, reviewerComment: 1 })
        .lean()
        .exec();
    }
    const nameByCode = new Map<string, string>();
    if (ruleSetVersionId && supplementAchievements.length > 0) {
      const criteria = await this.criterionModel
        .find({
          code: {
            $in: [...new Set(supplementAchievements.map((item) => item.criterionCode))],
          },
          scoringRuleSetVersionId: ruleSetVersionId,
        })
        .select({ code: 1, name: 1 })
        .lean()
        .exec();
      for (const criterion of criteria) {
        nameByCode.set(criterion.code, criterion.name);
      }
    }
    await this.notificationsService.notifyApplicationNeedsSupplement(
      applicationId,
      supplementAchievements.map((item) => ({
        comment: item.reviewerComment ?? null,
        criterionCode: item.criterionCode,
        criterionName: nameByCode.get(item.criterionCode) ?? item.criterionCode,
      })),
    );
  }
}
