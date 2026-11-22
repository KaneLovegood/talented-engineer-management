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
import { APPLICATION_REVIEW_CHANGED } from '../application-submission';
import type { ReviewAchievementDto } from '../dto/review-achievement.dto';
import { assertReviewCanProceed, assertReviewRevisionMatch } from '../lib/review-guards';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Thẩm định từng minh chứng của giảng viên (đạt / cần bổ sung / không đạt)
 * kèm ghi audit và tăng reviewRevision có guard. Được AchievementsService
 * (facade) khởi tạo nội bộ và ủy quyền API thẩm định.
 */
@Injectable()
export class ReviewAchievementService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly connection: Connection,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly transitionHistory: ApplicationTransitionHistoryService,
  ) {}

  async updateAchievementReviewStatus(
    user: AuthUser,
    id: string,
    achievementId: string,
    dto: ReviewAchievementDto & {
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
      comment?: string;
    },
  ): Promise<any> {
    if (['REJECTED', 'NEEDS_SUPPLEMENT'].includes(dto.status) && !dto.comment?.trim()) {
      throw new BadRequestException({
        code: 'ACHIEVEMENT_REVIEW_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do từ chối hoặc yêu cầu bổ sung.',
      });
    }
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền đánh giá hồ sơ này.');
    }
    assertReviewRevisionMatch(app as Record<string, any>, {
      expectedReviewRevision: dto.expectedReviewRevision,
      expectedSubmissionRevision: dto.expectedSubmissionRevision,
    });
    // Cho phép chấm lại tiêu chí đã đạt khi hồ sơ còn chờ duyệt. Mỗi lần
    // chấm lại vẫn ghi audit APPLICATION_ACHIEVEMENT_REVIEWED.
    assertReviewCanProceed(app, cycle, true);
    if (app.status !== 'PENDING') {
      throw new ConflictException({ code: 'APPLICATION_NOT_PENDING_REVIEW' });
    }

    const matchedAchs = ((app.attachedAchievements ?? []) as any[]).filter(
      (a: any) => a._id === achievementId || a.sourceAchievementId === achievementId,
    );
    if (!matchedAchs || matchedAchs.length === 0) {
      throw new NotFoundException('Không tìm thấy thành tích trong hồ sơ.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockCycleReview(cycle._id, session);
        const currentApp = await this.applicationModel.findById(id).session(session).exec();
        if (!currentApp) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        // So revision client đã xem với revision hiện tại; không tự retry
        // quyết định trên bản mới. Ghi bằng điều kiện nguyên tử: nếu có người
        // khác (SV nộp lại / GV khác duyệt) thay đổi revision thì update bên
        // dưới khớp 0 dòng và báo 409.
        assertReviewRevisionMatch(currentApp as unknown as Record<string, any>, {
          expectedReviewRevision: dto.expectedReviewRevision,
          expectedSubmissionRevision: dto.expectedSubmissionRevision,
        });
        assertReviewCanProceed(currentApp, cycle, true);
        const seenSubmissionRevision = (currentApp as any).submissionRevision ?? 0;
        const seenReviewRevision = (currentApp as any).reviewRevision ?? 0;
        if (typeof this.applicationModel?.updateOne === 'function') {
          await this.applicationModel.updateOne(
            { _id: id },
            {
              $set: {
                'attachedAchievements.$[elem].reviewStatus': dto.status,
                'attachedAchievements.$[elem].reviewerComment': dto.comment || null,
              },
            },
            {
              arrayFilters: [
                {
                  $or: [
                    { 'elem._id': achievementId },
                    { 'elem.sourceAchievementId': achievementId },
                  ],
                },
              ],
              session,
            },
          );
        }

        const reviewChanged = matchedAchs.some(
          (ach) =>
            ach.reviewStatus !== dto.status ||
            (ach.reviewerComment ?? null) !== (dto.comment || null),
        );
        if (reviewChanged) {
          const guarded = await this.applicationModel.updateOne(
            {
              _id: id,
              reviewRevision: seenReviewRevision,
              submissionRevision: seenSubmissionRevision,
            },
            { $inc: { reviewRevision: 1 } },
            { session },
          );
          if (guarded.matchedCount !== 1) {
            throw new ConflictException({
              code: APPLICATION_REVIEW_CHANGED,
              message: 'Hồ sơ vừa thay đổi. Vui lòng tải bản mới trước khi duyệt.',
            });
          }
        }

        for (const ach of matchedAchs) {
          await this.transitionHistory.createSystemAdminReviewAudit(
            user,
            {
              action: 'APPLICATION_ACHIEVEMENT_REVIEWED',
              afterState: { reviewerComment: dto.comment || null, reviewStatus: dto.status },
              beforeState: { reviewerComment: ach.reviewerComment, reviewStatus: ach.reviewStatus },
              entityId: ach._id,
              entityType: 'APPLICATION_ACHIEVEMENT',
              metadata: {
                achievementId,
                applicationId: id,
                reviewRevision: seenReviewRevision + (reviewChanged ? 1 : 0),
                submissionRevision: seenSubmissionRevision,
              },
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }

    return {
      achievementId,
      status: dto.status,
      comment: dto.comment || null,
      updatedCount: matchedAchs.length,
    };
  }
}
