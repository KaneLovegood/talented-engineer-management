import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';

import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import {
  type StudentSubmissionLockDocument,
  StudentSubmissionLockEntity,
} from '../schemas/student-submission-lock.schema';

export type SubmissionLockOperation = 'SAVE_DRAFT' | 'SUBMIT' | 'REAPPLY';

/**
 * Khóa giao dịch cho luồng nộp/duyệt hồ sơ: serialize thao tác theo
 * studentId, gate đợt nhận hồ sơ và khóa review theo cycle. Được
 * AchievementsService (facade) khởi tạo nội bộ; các service nộp bài và
 * duyệt bài gọi qua facade delegate trong lúc chờ tách tiếp.
 */
@Injectable()
export class ApplicationLockService {
  constructor(
    @InjectModel(StudentSubmissionLockEntity.name)
    private readonly studentSubmissionLockModel: Model<StudentSubmissionLockDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
  ) {}

  async lockStudentSubmission(studentId: string, session: ClientSession): Promise<void> {
    await this.studentSubmissionLockModel
      .findOneAndUpdate(
        { _id: studentId },
        { $inc: { revision: 1 }, $setOnInsert: { _id: studentId } },
        { session, upsert: true },
      )
      .exec();
  }

  /**
   * The gate every student write passes through inside its transaction.
   * - Hồ sơ mới (nộp lần đầu, lưu nháp khi chưa từng nộp thành công, nộp lại
   *   sau từ chối tạo lượt mới): chỉ khi đợt đang mở nhận hồ sơ. Đợt ENDED
   *   không nhận mới nữa.
   * - Nộp lại / bổ sung minh chứng của hồ sơ đã từng nộp thành công: đợt ENDED
   *   vẫn cho qua để giảng viên duyệt tiếp.
   * A paused intake only blocks a first submission, decided by the submission evidence and
   * not by the operation the caller believes it is performing.
   */
  async lockCycleSubmission(
    cycleId: string,
    lock: { hasSubmittedSuccessfully: boolean; operation: SubmissionLockOperation },
    session: ClientSession,
  ): Promise<void> {
    const blocksPausedIntake = lock.operation === 'SUBMIT' && !lock.hasSubmittedSuccessfully;
    const isNewApplication =
      lock.operation === 'REAPPLY' ||
      (lock.operation === 'SAVE_DRAFT' && !lock.hasSubmittedSuccessfully) ||
      blocksPausedIntake;
    const strict = await this.evaluationCycleModel.updateOne(
      {
        _id: cycleId,
        status: 'IN_PROGRESS',
        applicationStartAt: { $lte: new Date() },
        applicationEndAt: { $gt: new Date() },
        ...(blocksPausedIntake ? { intakePaused: { $ne: true } } : {}),
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (strict.matchedCount === 1) {
      return;
    }
    // Đợt đã kết thúc: chỉ cho nộp lại / bổ sung minh chứng của hồ sơ cũ,
    // không nhận hồ sơ mới.
    if (!isNewApplication) {
      const relaxed = await this.evaluationCycleModel.updateOne(
        {
          _id: cycleId,
          status: 'ENDED',
          applicationStartAt: { $lte: new Date() },
        },
        { $inc: { reviewRevision: 1 } },
        { session },
      );
      if (relaxed.matchedCount === 1) {
        return;
      }
    }
    if (blocksPausedIntake) {
      const current = await this.evaluationCycleModel
        .findById(cycleId)
        .session(session)
        .select({ intakePaused: 1 })
        .lean()
        .exec();
      if (current?.intakePaused) {
        throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
      }
    }
    throw new ConflictException({ code: 'CYCLE_NOT_ACCEPTING_APPLICATIONS' });
  }

  async lockCycleReview(cycleId: string, session: ClientSession): Promise<void> {
    const result = await this.evaluationCycleModel.updateOne(
      {
        _id: cycleId,
        applicationStartAt: { $lte: new Date() },
        status: { $in: ['IN_PROGRESS', 'ENDED'] },
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (result.matchedCount !== 1) {
      throw new ConflictException({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
    }
  }

  async readCycleReviewRevision(cycleId: string, session: ClientSession): Promise<number | null> {
    const cycle = await this.evaluationCycleModel
      .findById(cycleId)
      .session(session)
      .select({ reviewRevision: 1 })
      .lean()
      .exec();
    return typeof cycle?.reviewRevision === 'number' ? cycle.reviewRevision : null;
  }
}
