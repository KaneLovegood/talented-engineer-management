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
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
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
    // Cho phép giảng viên chấm lại tiêu chí trên hồ sơ đã chốt (đồng bộ với
    // updateApplicationStatus vốn đã cho đổi trạng thái hồ sơ đã chốt). Mỗi lần
    // chấm lại vẫn ghi audit APPLICATION_ACHIEVEMENT_REVIEWED.
    assertReviewCanProceed(app, cycle, true);
    if (app.status !== 'PENDING') {
      throw new ConflictException({ code: 'APPLICATION_NOT_PENDING_REVIEW' });
    }

    let matchedAchs: any[];
    if (isApplicationAchievementsMigrated(app)) {
      matchedAchs = ((app.attachedAchievements ?? []) as any[]).filter(
        (a: any) => a._id === achievementId || a.sourceAchievementId === achievementId,
      );
    } else {
      matchedAchs = await this.applicationAchievementModel
        .find({
          applicationId: id,
          $or: [{ _id: achievementId }, { sourceAchievementId: achievementId }],
        })
        .exec();
    }
    if (matchedAchs.some((achievement) => achievement.reviewStatus === 'APPROVED')) {
      throw new ConflictException({ code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' });
    }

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
        await this.applicationAchievementModel.updateMany(
          {
            applicationId: id,
            $or: [{ _id: achievementId }, { sourceAchievementId: achievementId }],
          },
          {
            $set: {
              reviewStatus: dto.status,
              reviewerComment: dto.comment || null,
            },
          },
          { session },
        );
        if (typeof this.applicationModel?.updateOne === 'function') {
          if (isApplicationAchievementsMigrated(currentApp)) {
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
          } else {
            // Unmigrated application: backfill attachedAchievements from legacy applicationAchievementModel
            const legacyQuery = this.applicationAchievementModel.find({ applicationId: id });
            if (typeof (legacyQuery as any).session === 'function') {
              (legacyQuery as any).session(session);
            }
            const legacyItems = ((await legacyQuery.exec()) || []) as any[];
            const attachedRows = legacyItems.map((item: any) => ({
              _id: String(item._id),
              sourceAchievementId: String(item.sourceAchievementId),
              criterionCode: String(item.criterionCode),
              achievementSnapshot: (item.achievementSnapshot ?? {}) as Record<string, unknown>,
              reviewStatus:
                item._id === achievementId || item.sourceAchievementId === achievementId
                  ? dto.status
                  : (item.reviewStatus ?? 'PENDING'),
              reviewerComment:
                item._id === achievementId || item.sourceAchievementId === achievementId
                  ? dto.comment || null
                  : (item.reviewerComment ?? null),
              createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
            }));
            await this.applicationModel.updateOne(
              { _id: id },
              {
                $set: {
                  attachedAchievements: attachedRows,
                  attachedAchievementsMigratedAt: new Date(),
                },
              },
              { session },
            );
          }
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
