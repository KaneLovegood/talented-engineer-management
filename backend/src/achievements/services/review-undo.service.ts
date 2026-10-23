import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { EnrollmentsService } from '../../enrollments/enrollments.service';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { toDecimal128 } from '../../scoring/decimal-score.util';
import { assertReviewCanProceed } from '../lib/review-guards';
import {
  type ApplicationDocument,
  ApplicationEntity,
  type ApplicationStatus,
} from '../schemas/application.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
} from '../schemas/application-status-transition.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewerApplicationsService } from './reviewer-applications.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Hoàn tác thao tác mới nhất còn hiệu lực: khôi phục trạng thái/kết quả/
 * enrollment/progression, chặn khi dữ liệu đã đổi sau thao tác. Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền API hoàn tác.
 */
@Injectable()
export class ReviewUndoService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly applicationTransitionModel: Model<ApplicationStatusTransitionDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly connection: Connection,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly transitionHistory: ApplicationTransitionHistoryService,
    private readonly reviewerApplications: ReviewerApplicationsService,
  ) {}

  /**
   * Hoàn tác thao tác mới nhất còn hiệu lực của hồ sơ: khôi phục đúng trạng
   * thái trước thao tác (không cố định về APPROVED) cùng kết quả, điểm,
   * enrollment và progression liên quan. Lý do tùy chọn, lịch sử luôn ghi.
   *
   * Chặn 409 khi sinh viên đã nộp bổ sung, có lần nộp mới hoặc có quyết định
   * tiếp theo phụ thuộc (trạng thái hiện tại lệch khỏi trạng thái sau thao
   * tác, hoặc dữ liệu phụ thuộc đã đổi); không ghi đè dữ liệu mới.
   */
  async undoApplicationTransition(
    user: AuthUser,
    id: string,
    dto?: { reason?: string; transitionId?: string },
  ): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền hoàn tác hồ sơ này.');
    }
    // Hoàn tác yêu cầu quyền thực hiện thao tác gốc (cùng quyền duyệt chu trình).
    const transition = dto?.transitionId
      ? await this.applicationTransitionModel.findById(dto.transitionId).exec()
      : await this.transitionHistory.getUndoableTransition(id);
    if (!transition || String(transition.applicationId) !== String(id)) {
      if (app.status === 'APPROVED' && !app.outcomeStatus) {
        app.status = 'PENDING';
        await app.save();
        return this.reviewerApplications.getApplicationDetails(user, id);
      }
      throw new NotFoundException({
        code: 'APPLICATION_TRANSITION_NOT_FOUND',
        message: 'Không tìm thấy thao tác cần hoàn tác.',
      });
    }
    if (!['DECISION', 'CONFIRM_OUTCOME', 'UNASSIGN_CLASS'].includes(transition.action)) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_NOT_UNDOABLE',
        message: 'Thao tác này không thuộc cơ chế hoàn tác.',
      });
    }
    if (transition.revertedByTransitionId) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_ALREADY_UNDONE',
        message: 'Thao tác này đã được hoàn tác.',
      });
    }
    const latest = await this.transitionHistory.getUndoableTransition(id);
    if (!latest || String(latest._id) !== String(transition._id)) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_NOT_LATEST',
        message: 'Chỉ hoàn tác thao tác mới nhất còn hiệu lực của hồ sơ.',
      });
    }
    const matchesTransitionState = (
      status: string,
      outcomeStatus: string | null | undefined,
    ): boolean =>
      status === transition.toStatus ||
      (transition.action === 'CONFIRM_OUTCOME' &&
        status === 'APPROVED' &&
        outcomeStatus === transition.toStatus);
    if (!matchesTransitionState(app.status, app.outcomeStatus)) {
      throw new ConflictException({
        code: 'APPLICATION_UNDO_STATE_CONFLICT',
        message:
          'Hồ sơ đã phát sinh thay đổi sau thao tác (nộp bổ sung hoặc quyết định tiếp theo). Không thể hoàn tác thao tác cũ.',
      });
    }
    if (
      transition.action === 'CONFIRM_OUTCOME' &&
      app.status === 'APPROVED' &&
      !app.outcomeStatus
    ) {
      throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
    }
    assertReviewCanProceed(app, cycle, true);
    const reason = dto?.reason?.trim() || null;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current || !matchesTransitionState(current.status, current.outcomeStatus)) {
          throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
        }
        if (
          transition.action === 'CONFIRM_OUTCOME' &&
          current.status === 'APPROVED' &&
          !current.outcomeStatus
        ) {
          throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
        }
        const snapshot = (transition.snapshot ?? {}) as Record<string, unknown>;
        const before = (snapshot.before ?? {}) as Record<string, unknown>;
        // Undo quyết định trước lần nộp lại bị từ chối: không phục hồi kết quả
        // của bản cũ vào bản mới.
        const decidedSubmissionRevision =
          typeof before.submissionRevision === 'number' ? before.submissionRevision : null;
        if (
          transition.action === 'DECISION' &&
          decidedSubmissionRevision !== null &&
          (current as any).submissionRevision !== undefined &&
          (current as any).submissionRevision !== decidedSubmissionRevision
        ) {
          throw new ConflictException({
            code: 'APPLICATION_UNDO_STATE_CONFLICT',
            message:
              'Hồ sơ đã có bản nộp mới sau quyết định này. Không thể hoàn tác quyết định của bản cũ.',
          });
        }
        if (transition.action === 'CONFIRM_OUTCOME') {
          await this.reverseConfirmEffect(current, cycle, snapshot, session);
        } else if (transition.action === 'UNASSIGN_CLASS') {
          await this.reverseUnassignEffect(current, cycle, snapshot, session);
        }
        current.status = String(before.status ?? transition.fromStatus) as ApplicationStatus;
        current.outcomeStatus =
          (before.outcomeStatus as ApplicationEntity['outcomeStatus']) ?? null;
        current.decisionReason = (before.decisionReason as string | null) ?? null;
        if (before.totalScore !== undefined) {
          current.totalScore = toDecimal128(Number(before.totalScore));
        }
        if (before.scoreBreakdown !== undefined) {
          current.scoreBreakdown = before.scoreBreakdown as any;
        }
        if (before.decisionEffect !== undefined) {
          current.decisionEffect = (before.decisionEffect as any) ?? null;
        }
        if (before.enrollmentId !== undefined) {
          current.enrollmentId = (before.enrollmentId as string | null) ?? null;
        }
        await current.save({ session });
        const [undoRecord] = await this.applicationTransitionModel.create(
          [
            {
              _id: uuidv7(),
              action: 'UNDO',
              actorUserId: user.id,
              applicationId: id,
              applicationVersion: await this.applicationLocks.readCycleReviewRevision(
                cycle._id,
                session,
              ),
              fromStatus: transition.toStatus,
              reason,
              revertedByTransitionId: null,
              revertsTransitionId: String(transition._id),
              snapshot: { revertedSnapshot: snapshot },
              toStatus: current.status,
            },
          ],
          { session },
        );
        const marked = await this.applicationTransitionModel
          .updateOne(
            { _id: transition._id, revertedByTransitionId: null },
            { $set: { revertedByTransitionId: String(undoRecord._id) } },
            { session },
          )
          .exec();
        if (marked.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_TRANSITION_ALREADY_UNDONE' });
        }
        await this.transitionHistory.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_TRANSITION_UNDONE',
            afterState: { status: current.status },
            beforeState: { status: transition.toStatus },
            entityId: id,
            entityType: 'APPLICATION',
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.reviewerApplications.getApplicationDetails(user, id);
  }

  /** Đảo tác động enrollment/progression của bước xác nhận khi hoàn tác. */
  private async reverseConfirmEffect(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    snapshot: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    const effect = (snapshot.effect ?? {}) as Record<string, unknown>;
    if (effect.kind === 'ADMISSION_ENROLLMENT') {
      const enrollmentId = String(effect.enrollmentId ?? '');
      if (!enrollmentId) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      if (effect.created === true) {
        await this.enrollmentsService.deleteCreatedEnrollment(
          enrollmentId,
          String(current._id),
          session,
        );
        return;
      }
      const enrollment = await this.programEnrollmentModel
        .findById(enrollmentId)
        .session(session)
        .exec();
      const afterClassId = effect.afterClassId === null ? null : String(effect.afterClassId ?? '');
      if (!enrollment || (enrollment.classId ?? null) !== afterClassId) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      const beforeClassId =
        effect.beforeClassId === null ? null : String(effect.beforeClassId ?? '');
      if (beforeClassId === afterClassId) {
        return;
      }
      if (beforeClassId === null) {
        await this.programEnrollmentModel
          .updateOne({ _id: enrollmentId }, { $set: { classId: null } }, { session })
          .exec();
        return;
      }
      await this.enrollmentsService.restoreClassAssignment(
        enrollmentId,
        String(cycle.programId),
        beforeClassId,
        session,
      );
      return;
    }
    if (effect.kind === 'ROSTER_OUTCOME') {
      const enrollmentId = String(effect.enrollmentId ?? '');
      const outcome = effect.outcome as 'PROMOTED' | 'COMPLETED';
      if (!enrollmentId || (outcome !== 'PROMOTED' && outcome !== 'COMPLETED')) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      const enrollment = await this.programEnrollmentModel
        .findById(enrollmentId)
        .session(session)
        .exec();
      if (!enrollment) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      if (outcome === 'COMPLETED') {
        if (enrollment.status !== 'COMPLETED') {
          throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
        }
        await this.enrollmentsService.reopenCompletedEnrollment(enrollmentId, session);
      } else if (enrollment.status !== 'ACTIVE') {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      } else if (outcome === 'PROMOTED' && effect.beforeKstnYear) {
        enrollment.currentKstnYear = Number(effect.beforeKstnYear);
        await enrollment.save({ session });
      }
      const progression = await this.enrollmentsService.findProgression(
        enrollmentId,
        cycle._id,
        outcome,
        session,
      );
      if (!progression) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      await this.enrollmentsService.deleteProgression(enrollmentId, cycle._id, outcome, session);
      return;
    }
    throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
  }

  /**
   * Đảo bước bỏ lớp khi hoàn tác: khôi phục lớp trước đó nếu còn hợp lệ và
   * còn chỗ (kiểm tra trong restoreClassAssignment). Hoàn tác bước bỏ lớp sau
   * khi sinh viên đã tái nhập học phải trả conflict khi phục hồi gây hai phân
   * lớp/enrollment ACTIVE; không được đảo enrollment mới.
   */
  private async reverseUnassignEffect(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    snapshot: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    const effect = (snapshot.effect ?? {}) as Record<string, unknown>;
    const enrollmentId = String(effect.enrollmentId ?? '');
    const previousClassId =
      effect.beforeClassId === null || effect.beforeClassId === undefined
        ? null
        : String(effect.beforeClassId);
    if (!enrollmentId || !previousClassId) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    const enrollment = await this.programEnrollmentModel
      .findById(enrollmentId)
      .session(session)
      .exec();
    if (
      !enrollment ||
      enrollment.status !== 'ACTIVE' ||
      (enrollment.classId ?? null) !== null ||
      enrollment.studentId !== current.studentId ||
      enrollment.programId !== cycle.programId
    ) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    const competingAssignment = await this.programEnrollmentModel
      .findOne({
        _id: { $ne: enrollmentId },
        classId: { $ne: null },
        programId: cycle.programId,
        status: 'ACTIVE',
        studentId: current.studentId,
      })
      .session(session)
      .lean()
      .exec();
    if (competingAssignment) {
      throw new ConflictException({
        code: 'APPLICATION_UNDO_STATE_CONFLICT',
        message:
          'Sinh viên đã có phân lớp mới sau thao tác này. Không thể hoàn tác vì sẽ gây trùng tư cách/phân lớp.',
      });
    }
    await this.enrollmentsService.restoreClassAssignment(
      enrollmentId,
      String(cycle.programId),
      previousClassId,
      session,
    );
  }
}
