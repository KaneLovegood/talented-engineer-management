import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { isRosterCycleType } from '../../cycles/cycle-type';
import { EnrollmentsService } from '../../enrollments/enrollments.service';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { confirmTargetForCycleType } from '../application-transitions';
import { isDuplicateKeyError } from '../lib/achievement-utils';
import { assertReviewCanProceed } from '../lib/review-guards';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewerApplicationsService } from './reviewer-applications.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Xác nhận kết quả sau APPROVED (xếp lớp / progression / hoàn thành) và cho
 * sinh viên vào lớp. Được AchievementsService (facade) khởi tạo nội bộ và ủy
 * quyền API xác nhận/xếp lớp.
 */
@Injectable()
export class ReviewConfirmService {
  private readonly logger = new Logger(ReviewConfirmService.name);

  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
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
   * Bước xác nhận riêng sau APPROVED theo loại đợt: xét tuyển thì xếp lớp
   * (CLASS_ASSIGNED), tiếp tục học thì ghi progression (CONTINUED), hoàn
   * thành thì chuyển enrollment sang COMPLETED. Hồ sơ, enrollment,
   * progression và lịch sử chuyển trạng thái nằm cùng một transaction;
   * thông báo chỉ gửi sau commit.
   */
  async confirmApplicationOutcome(user: AuthUser, id: string): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền xác nhận hồ sơ này.');
    }
    assertReviewCanProceed(app, cycle, true);
    if (isRosterCycleType(cycle.type)) {
      throw new ConflictException({ code: 'ROSTER_OUTCOME_APPLIED_ON_CLOSE' });
    }
    if (app.status !== 'APPROVED' || app.outcomeStatus) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_APPROVED_FOR_CONFIRMATION',
        message: 'Chỉ xác nhận hồ sơ đã duyệt đạt.',
      });
    }
    const target = confirmTargetForCycleType(cycle.type);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(app.studentId, session);
        await this.applicationLocks.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        assertReviewCanProceed(current, cycle, true);
        if (current.status !== 'APPROVED' || current.outcomeStatus) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        const before = this.transitionHistory.snapshotApplicationState(current);
        let effect: Record<string, unknown>;
        if (target === 'CLASS_ASSIGNED') {
          effect = await this.applyAdmissionConfirmation(current, cycle, user.id, session);
        } else {
          effect = await this.applyRosterConfirmation(
            current,
            cycle,
            target === 'CONTINUED' ? 'PROMOTED' : 'COMPLETED',
            user.id,
            session,
          );
        }
        current.outcomeStatus = target;
        await current.save({ session });
        await this.transitionHistory.recordApplicationTransition(
          {
            action: 'CONFIRM_OUTCOME',
            actorUserId: user.id,
            applicationId: id,
            applicationVersion: await this.applicationLocks.readCycleReviewRevision(
              cycle._id,
              session,
            ),
            fromStatus: 'APPROVED',
            snapshot: {
              after: {
                ...this.transitionHistory.snapshotApplicationState(current),
                submissionRevision: (current as any).submissionRevision ?? 0,
              },
              before: {
                ...before,
                submissionRevision: (current as any).submissionRevision ?? 0,
              },
              effect,
            },
            toStatus: 'APPROVED',
          },
          session,
        );
        await this.transitionHistory.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_OUTCOME_CONFIRMED',
            afterState: { effect, status: current.status },
            beforeState: { status: 'APPROVED' },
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

  /**
   * Xác nhận xếp lớp cho đợt xét tuyển: ghi danh + phân lớp (tái dùng logic
   * "Cho vào lớp"), cập nhật CLASS_ASSIGNED, enrollmentId và liên kết
   * admissionApplicationId trong cùng transaction.
   *
   * Tái trúng tuyển sau khi bị loại: enrollment REMOVED cũ giữ nguyên lịch sử,
   * tạo enrollment ACTIVE mới liên kết hồ sơ/đợt mới; nếu đang có enrollment
   * ACTIVE chưa có lớp thì tái sử dụng enrollment đó (ghi lịch sử nguồn tuyển
   * sinh trước khi cập nhật liên kết). Bảo đảm một enrollment ACTIVE cho mỗi
   * student/program (unique index) và kiểm tra sức chứa lớp trong transaction.
   */
  private async applyAdmissionConfirmation(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    decidedByUserId: string,
    session: ClientSession,
  ): Promise<Record<string, unknown>> {
    const existingEnrollment = await this.programEnrollmentModel
      .findOne({ programId: cycle.programId, status: 'ACTIVE', studentId: current.studentId })
      .session(session)
      .exec();
    let enrollmentId: string;
    let created = false;
    let beforeClassId: string | null = null;
    let afterClassId: string | null = null;
    let previousAdmissionSource: Record<string, unknown> | null = null;
    if (existingEnrollment?.classId) {
      enrollmentId = String(existingEnrollment._id);
      beforeClassId = String(existingEnrollment.classId);
      afterClassId = beforeClassId;
      this.logger.log(
        `Application ${String(current._id)} already enrolled in class ${beforeClassId}, confirming without re-enroll.`,
      );
      previousAdmissionSource = (await this.enrollmentsService.relinkAdmissionSource(
        enrollmentId,
        { admissionApplicationId: String(current._id), entryCycleId: cycle._id },
        session,
      )) as Record<string, unknown> | null;
    } else if (existingEnrollment) {
      enrollmentId = String(existingEnrollment._id);
      beforeClassId = null;
      const reassigned = await this.enrollmentsService.assignClassToUnassignedEnrollment(
        enrollmentId,
        String(cycle.programId),
        session,
      );
      afterClassId = String((reassigned as { classId: string }).classId ?? '');
      previousAdmissionSource = (await this.enrollmentsService.relinkAdmissionSource(
        enrollmentId,
        { admissionApplicationId: String(current._id), entryCycleId: cycle._id },
        session,
      )) as Record<string, unknown> | null;
    } else {
      let createdEnrollments: Array<{ _id: unknown; classId: string }>;
      try {
        createdEnrollments = (await this.enrollmentsService.applyAdmissionOutcomes(
          [
            {
              cycleId: cycle._id,
              decidedByUserId,
              effectiveAt: new Date(),
              programId: cycle.programId,
              result: 'ADMITTED',
              studentId: current.studentId,
              type: 'ADMISSION',
            },
          ],
          session,
        )) as Array<{ _id: unknown; classId: string }>;
      } catch (error) {
        // Hai xác nhận đồng thời cho cùng SV: bên thua báo conflict để tải
        // lại thay vì để lại hai enrollment ACTIVE.
        if (isDuplicateKeyError(error)) {
          throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_CONFLICT' });
        }
        throw error;
      }
      const createdEnrollment = createdEnrollments[0];
      if (!createdEnrollment) {
        throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_FAILED' });
      }
      enrollmentId = String(createdEnrollment._id);
      created = true;
      afterClassId = String(createdEnrollment.classId ?? '');
      await this.enrollmentsService.linkAdmissionApplication(
        enrollmentId,
        String(current._id),
        session,
      );
    }
    current.enrollmentId = enrollmentId;
    return {
      afterClassId,
      beforeClassId,
      created,
      enrollmentId,
      kind: 'ADMISSION_ENROLLMENT',
      previousAdmissionSource,
    };
  }

  /**
   * Xác nhận cho đợt tiếp tục học (ghi progression, giữ ACTIVE) và đợt hoàn
   * thành (chuyển enrollment sang COMPLETED + ghi progression).
   */
  private async applyRosterConfirmation(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    outcome: 'PROMOTED' | 'COMPLETED',
    decidedByUserId: string,
    session: ClientSession,
  ): Promise<Record<string, unknown>> {
    if (!current.enrollmentId) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_FOUND' });
    }
    const enrollment = await this.programEnrollmentModel
      .findById(current.enrollmentId)
      .session(session)
      .exec();
    if (
      !enrollment ||
      enrollment.studentId !== current.studentId ||
      enrollment.programId !== cycle.programId ||
      enrollment.status !== 'ACTIVE'
    ) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_ACTIVE' });
    }
    const appliedAt = new Date();
    const existingProgression = await this.enrollmentsService.findProgression(
      String(enrollment._id),
      cycle._id,
      outcome,
      session,
    );
    const fromKstnYear = enrollment.currentKstnYear || 1;
    const toKstnYear = outcome === 'PROMOTED' ? fromKstnYear + 1 : fromKstnYear;

    if (!existingProgression) {
      await this.enrollmentsService.applyRosterOutcome(
        {
          cycleId: cycle._id,
          decidedByUserId,
          effectiveAt: appliedAt,
          enrollmentId: String(enrollment._id),
          result: outcome,
        },
        session,
      );
    }
    return {
      afterKstnYear: outcome === 'PROMOTED' ? toKstnYear : enrollment.currentKstnYear,
      afterStatus: outcome === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
      appliedAt: appliedAt.toISOString(),
      beforeKstnYear: fromKstnYear,
      beforeStatus: 'ACTIVE',
      enrollmentId: String(enrollment._id),
      fromKstnYear: outcome === 'PROMOTED' ? fromKstnYear : undefined,
      kind: 'ROSTER_OUTCOME',
      outcome,
      toKstnYear: outcome === 'PROMOTED' ? toKstnYear : undefined,
    };
  }

  /**
   * Cho sinh viên đã duyệt đạt vào lớp (ghi danh + phân lớp). Duyệt đạt không
   * tự ghi danh nữa nên bước này chạy riêng theo nút "Cho vào lớp".
   */
  async enrollApplication(user: AuthUser, id: string): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền cho sinh viên này vào lớp.');
    }
    assertReviewCanProceed(app, cycle, true);

    if (app.status !== 'APPROVED' || isRosterCycleType(cycle.type)) {
      throw new ConflictException({ code: 'APPLICATION_NOT_APPROVED_FOR_ENROLLMENT' });
    }

    // SV từng bị Bỏ khỏi lớp vẫn còn enrollment ACTIVE với classId=null.
    // applyAdmissionOutcomes sẽ lọc bỏ (no-op im lặng) khiến nút báo thành công
    // nhưng nhãn Đã vào lớp không đổi, nên xếp lại lớp tường minh ở đây.
    // Chạy trong transaction cùng khóa theo SV để tuần tự hóa với nộp đầu vào.
    let outcome: unknown;
    const session = await this.connection.startSession();
    try {
      outcome = await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(app.studentId, session);
        const existingEnrollment = await this.enrollmentsService.findActiveEnrollment(
          app.studentId,
          String(cycle.programId),
          session,
        );
        if (existingEnrollment && (existingEnrollment as { classId?: string | null }).classId) {
          this.logger.log(
            `Application ${String(app._id)} already enrolled in class ${String((existingEnrollment as { classId?: string | null }).classId)}, skipping re-enroll.`,
          );
          return existingEnrollment;
        }
        if (existingEnrollment) {
          const reassigned = await this.enrollmentsService.assignClassToUnassignedEnrollment(
            String((existingEnrollment as { _id: unknown })._id),
            String(cycle.programId),
            session,
          );
          await this.enrollmentsService.relinkAdmissionSource(
            String((existingEnrollment as { _id: unknown })._id),
            { admissionApplicationId: String(app._id), entryCycleId: cycle._id },
            session,
          );
          return reassigned;
        }
        try {
          const created = (await this.enrollmentsService.applyAdmissionOutcomes(
            [
              {
                cycleId: cycle._id,
                decidedByUserId: user.id,
                effectiveAt: new Date(),
                programId: cycle.programId,
                result: 'ADMITTED',
                studentId: app.studentId,
                type: 'ADMISSION',
              },
            ],
            session,
          )) as Array<{ _id: unknown }>;
          const createdEnrollment = created[0] as { _id: unknown } | undefined;
          if (createdEnrollment) {
            await this.enrollmentsService.linkAdmissionApplication(
              String(createdEnrollment._id),
              String(app._id),
              session,
            );
          }
          return created;
        } catch (error) {
          if (isDuplicateKeyError(error)) {
            throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_CONFLICT' });
          }
          throw error;
        }
      });
    } finally {
      await session.endSession();
    }

    await this.transitionHistory.createSystemAdminReviewAudit(user, {
      action: 'APPLICATION_ENROLLED',
      afterState: { enrolled: true },
      beforeState: {},
      entityId: id,
      entityType: 'APPLICATION',
    });

    return { applicationId: id, enrolled: true, outcome };
  }
}
