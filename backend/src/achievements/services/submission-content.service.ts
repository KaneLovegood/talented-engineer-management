import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { APPLICATION_SUBMISSION_CHANGED } from '../application-submission';
import { isDuplicateKeyError } from '../lib/achievement-utils';
import { fingerprintOfPreviousLink, submissionLineKey } from '../lib/resubmission-diff';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type ApplicationSubmissionDocument,
  ApplicationSubmissionEntity,
} from '../schemas/application-submission.schema';
import type { SubmissionLine } from './submission-lines.service';

/**
 * Persist bản nộp trong transaction: snapshot revision bất biến, thay dòng
 * nộp (giữ ID dòng không đổi) và dual-write attachedAchievements. Được
 * ApplicationSubmitService gọi.
 */
@Injectable()
export class SubmissionContentService {
  constructor(
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationSubmissionEntity.name)
    private readonly applicationSubmissionModel: Model<ApplicationSubmissionDocument>,
  ) {}

  // Lưu revision snapshot bất biến trước khi thay thế (form, selections,
  // minh chứng và quyết định). Nộp lần đầu chưa có bản đã nộp nên caller bỏ qua.
  async saveRevisionSnapshot(input: {
    currentLinks: any[];
    currentRevision: number;
    lockedApplication: Record<string, any>;
    session: ClientSession;
    userId: string;
  }): Promise<void> {
    const { currentLinks, currentRevision, lockedApplication, session, userId } = input;
    try {
      await this.applicationSubmissionModel.create(
        [
          {
            _id: uuidv7(),
            applicationId: lockedApplication._id,
            submissionRevision: currentRevision,
            isBaseline: false,
            applicationForm: lockedApplication.applicationForm ?? null,
            selections: (() => {
              const grouped = new Map<string, string[]>();
              for (const link of currentLinks) {
                const items = grouped.get(link.criterionCode) ?? [];
                items.push(link.sourceAchievementId);
                grouped.set(link.criterionCode, items);
              }
              return [...grouped].map(([criterionCode, achievementIds]) => ({
                achievementIds,
                criterionCode,
              }));
            })(),
            achievements: currentLinks.map((link) => ({
              lineId: String(link._id),
              sourceAchievementId: link.sourceAchievementId,
              criterionCode: link.criterionCode,
              achievementSnapshot: link.achievementSnapshot ?? {},
              contentFingerprint: fingerprintOfPreviousLink(link as Record<string, any>) ?? null,
              reviewStatus: link.reviewStatus,
              reviewerComment: link.reviewerComment ?? null,
            })),
            applicationStatus: lockedApplication.status,
            decisionReason: (lockedApplication as any).decisionReason ?? null,
            submittedAt: lockedApplication.submittedAt ?? null,
            submittedByUserId: userId,
          },
        ],
        { session },
      );
    } catch (error) {
      // Hai request nộp đồng thời: bên thua báo bản mới để tải lại thay
      // vì tạo revision/thông báo trùng.
      if (isDuplicateKeyError(error)) {
        throw new ConflictException({
          code: APPLICATION_SUBMISSION_CHANGED,
          message: 'Hồ sơ vừa có bản nộp mới. Vui lòng tải lại trước khi nộp.',
        });
      }
      throw error;
    }
  }

  // Thay bản đã nộp hiện hành bằng nội dung vừa nộp; giữ ID dòng cho
  // thành tích không đổi.
  async replaceSubmittedContent(input: {
    changedKeys: Set<string>;
    currentRevision: number;
    explicitKeys: Set<string>;
    lockedAlreadySubmitted: boolean;
    lockedApplication: Record<string, any>;
    nextRevision: number;
    previousByKey: Map<string, any>;
    session: ClientSession;
    submissionLines: SubmissionLine[];
  }): Promise<void> {
    const {
      changedKeys,
      currentRevision,
      explicitKeys,
      lockedAlreadySubmitted,
      lockedApplication,
      nextRevision,
      previousByKey,
      session,
      submissionLines,
    } = input;
    await this.applicationAchievementModel.deleteMany(
      { applicationId: lockedApplication._id },
      { session },
    );
    const nextRows = submissionLines.map((line) => {
      const key = submissionLineKey(line.criterionCode, line.sourceAchievementId);
      const previous = previousByKey.get(key);
      const resetForReview = !previous || changedKeys.has(key) || explicitKeys.has(key);
      if (!previous) {
        return {
          _id: uuidv7(),
          applicationId: lockedApplication._id,
          sourceAchievementId: line.sourceAchievementId,
          criterionCode: line.criterionCode,
          achievementSnapshot: line.achievementSnapshot,
          contentFingerprint: line.contentFingerprint,
          reviewStatus: 'PENDING',
          reviewerComment: null,
          isResubmitted: lockedAlreadySubmitted,
          lastChangedSubmissionRevision: lockedAlreadySubmitted ? nextRevision : null,
          reviewedSubmissionRevision: null,
        };
      }
      if (resetForReview) {
        return {
          _id: previous._id,
          applicationId: lockedApplication._id,
          sourceAchievementId: line.sourceAchievementId,
          criterionCode: line.criterionCode,
          achievementSnapshot: line.achievementSnapshot,
          contentFingerprint: line.contentFingerprint,
          reviewStatus: 'PENDING',
          reviewerComment: null,
          isResubmitted: lockedAlreadySubmitted ? true : (previous as any).isResubmitted === true,
          lastChangedSubmissionRevision: lockedAlreadySubmitted
            ? nextRevision
            : ((previous as any).lastChangedSubmissionRevision ?? null),
          reviewedSubmissionRevision: null,
        };
      }
      return {
        _id: previous._id,
        applicationId: lockedApplication._id,
        sourceAchievementId: line.sourceAchievementId,
        criterionCode: line.criterionCode,
        achievementSnapshot: line.achievementSnapshot,
        contentFingerprint: line.contentFingerprint,
        reviewStatus: previous.reviewStatus,
        reviewerComment: previous.reviewerComment ?? null,
        isResubmitted: (previous as any).isResubmitted === true,
        lastChangedSubmissionRevision: (previous as any).lastChangedSubmissionRevision ?? null,
        reviewedSubmissionRevision:
          previous.reviewStatus !== 'PENDING'
            ? ((previous as any).reviewedSubmissionRevision ?? currentRevision)
            : ((previous as any).reviewedSubmissionRevision ?? null),
      };
    });
    if (nextRows.length) {
      await this.applicationAchievementModel.insertMany(nextRows, { session });
    }
    // Dual-write biểu diễn nhúng (dev): đồng bộ attachedAchievements để
    // các đường đọc migrated thấy đúng bản vừa nộp; backfill luôn cho hồ
    // sơ chưa migrate để hai biểu diễn hội tụ (nội dung đồng nhất).
    {
      const attachedRows = nextRows.map((row) => {
        const { applicationId: _applicationId, ...rest } = row as Record<string, unknown>;
        const key = submissionLineKey(
          String((rest as any).criterionCode),
          String((rest as any).sourceAchievementId),
        );
        const previous = previousByKey.get(key) as { createdAt?: unknown } | undefined;
        return {
          ...rest,
          createdAt: previous?.createdAt instanceof Date ? previous.createdAt : new Date(),
        };
      });
      await this.applicationModel.updateOne(
        { _id: lockedApplication._id },
        {
          $set: {
            attachedAchievements: attachedRows,
            attachedAchievementsMigratedAt:
              (lockedApplication as any).attachedAchievementsMigratedAt ?? new Date(),
          },
        },
        { session },
      );
    }
  }
}
