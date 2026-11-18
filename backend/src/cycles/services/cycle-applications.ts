import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import { hasSubmittedSuccessfully } from '../../achievements/application-workflow';
import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  CLOSED_UNSUBMITTED_DECISION_REASONS,
  PENDING_SUBMITTED_APPLICATION_STATUSES,
} from '../cycle-type';
import type { CycleAccess } from './cycle-access';
import type { CycleCriteriaScope } from './cycle-criteria-scope';
import { currentAttemptsOf } from './cycle-mapper';

/** Hồ sơ trong đợt + tổng kết + preview roster, tách từ program-cycles.service.ts. */
export class CycleApplications {
  constructor(
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly access: CycleAccess,
    private readonly criteriaScope: CycleCriteriaScope,
    private readonly notificationsService?: NotificationsService,
  ) {}

  async listApplications(user: AuthUser, cycleId: string) {
    await this.access.requireCycleInReadScope(user, cycleId);
    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const currentAttempts = currentAttemptsOf(applications);
    const studentIds = Array.from(
      new Set(currentAttempts.map((app) => app.studentId).filter(Boolean)),
    );
    const studentUsers =
      studentIds.length && typeof this.authUserModel?.find === 'function'
        ? await this.authUserModel
            .find({ _id: { $in: studentIds } })
            .select({ _id: 1, name: 1, institutionalCode: 1 })
            .lean()
            .exec()
        : [];
    const studentMap = new Map(studentUsers.map((u) => [String(u._id), u]));

    return currentAttempts.map((application) => {
      const student = studentMap.get(String(application.studentId));
      const appForm = application.applicationForm as Record<string, any> | null;
      const snapshot = application.studentProfileSnapshot as Record<string, any> | null;
      const studentName =
        student?.name || appForm?.fullName || snapshot?.fullName || snapshot?.name || 'Sinh viên';
      const studentCode =
        student?.institutionalCode ||
        appForm?.studentCode ||
        snapshot?.studentCode ||
        snapshot?.institutionalCode ||
        '—';

      let score: number | null = null;
      if (application.totalScore !== undefined && application.totalScore !== null) {
        const parsed = fromDecimal128(application.totalScore as never);
        // fromDecimal128 returns 0 when missing/unparseable; keep null only when
        // persistence truly has no value so breakdown fallback below can recompute.
        score = parsed;
      }
      if (
        (score === null || score === 0) &&
        Array.isArray(application.scoreBreakdown) &&
        application.scoreBreakdown.length > 0
      ) {
        const sum = application.scoreBreakdown.reduce(
          (acc: number, row: any) => acc + (Number(row.score) || 0),
          0,
        );
        if (sum > 0) {
          score = Math.round(sum * 100) / 100;
        }
      }

      return {
        attemptNumber: application.attemptNumber ?? 1,
        decisionReason: application.decisionReason ?? null,
        enrollmentId: application.enrollmentId ?? null,
        hasSubmittedSuccessfully: hasSubmittedSuccessfully(application),
        id: application._id,
        paperReceivedAt: application.paperReceivedAt?.toISOString() ?? null,
        requiresCriteriaResubmission: application.requiresCriteriaResubmission === true,
        sourceApplicationId: application.sourceApplicationId ?? null,
        status: application.status,
        studentId: application.studentId,
        studentName,
        studentCode,
        score,
        totalScore: score,
        submissionMethod: application.submissionMethod,
        submittedAt: application.submittedAt?.toISOString() ?? null,
      };
    });
  }

  /** Counts shown before a manager ends a cycle. */
  async getEndSummary(user: AuthUser, cycleId: string) {
    const cycle = await this.access.requireCycleInReadScope(user, cycleId);
    const applications = currentAttemptsOf(
      await this.applicationModel
        .find({ evaluationCycleId: cycleId })
        .select({ attemptNumber: 1, decisionReason: 1, status: 1, studentId: 1, submittedAt: 1 })
        .lean()
        .exec(),
    );
    const isLegacyUnsubmitted = (application: {
      decisionReason?: string | null;
      status: string;
      submittedAt?: Date | null;
    }) =>
      application.status === 'DRAFT' ||
      (cycle.status !== 'ENDED' &&
        application.status === 'REJECTED' &&
        !application.submittedAt &&
        CLOSED_UNSUBMITTED_DECISION_REASONS.includes(
          (application.decisionReason ??
            '') as (typeof CLOSED_UNSUBMITTED_DECISION_REASONS)[number],
        ));

    const approved = applications.filter((application) => application.status === 'APPROVED').length;
    const confirmed = applications.filter((application) =>
      ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'].includes(application.status),
    ).length;
    const rejected = applications.filter(
      (application) => application.status === 'REJECTED' && !isLegacyUnsubmitted(application),
    ).length;
    const pendingStatuses = PENDING_SUBMITTED_APPLICATION_STATUSES;
    const pending = applications.filter((application) =>
      pendingStatuses.includes(application.status as any),
    ).length;
    const unsubmitted = applications.filter((application) =>
      isLegacyUnsubmitted(application),
    ).length;
    const submittedPending = applications.filter((application) =>
      PENDING_SUBMITTED_APPLICATION_STATUSES.includes(application.status as any),
    ).length;
    return {
      admittedCount: this.criteriaScope.isAdmissionLikeType(cycle.type) ? approved : 0,
      completedCount: cycle.type === 'COMPLETION' ? approved : 0,
      confirmedCount: confirmed,
      continuingCount: cycle.type === 'PROMOTION' ? approved : 0,
      notAdmittedCount: this.criteriaScope.isAdmissionLikeType(cycle.type) ? rejected : 0,
      pendingCount: pending,
      removedCount: 0,
      submittedPendingCount: submittedPending,
      totalCount: applications.length,
      type: cycle.type,
      unsubmittedCount: unsubmitted,
    };
  }

  /**
   * Students the roster of a PROMOTION/COMPLETION cycle would be built from.
   * The list is a preview only: it is frozen into applications when the cycle
   * is opened for the first time.
   */
  async getRosterPreview(user: AuthUser, programId: string) {
    const program = await this.programModel.findById(programId).lean().exec();
    if (!program || !this.access.canManageProgram(user, program as ProgramDocument)) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    const enrollments = await this.enrollmentModel
      .find({ programId, status: 'ACTIVE' })
      .sort({ classId: 1, admittedAt: 1 })
      .lean()
      .exec();
    if (!enrollments.length) {
      return [];
    }
    const students = await this.authUserModel
      .find({ _id: { $in: enrollments.map((enrollment) => enrollment.studentId) } })
      .select({ _id: 1, institutionalCode: 1, institutionalEmail: 1, name: 1 })
      .lean()
      .exec();
    const studentById = new Map(students.map((student) => [student._id.toString(), student]));
    return enrollments.map((enrollment) => {
      const student = studentById.get(enrollment.studentId);
      return {
        classId: enrollment.classId,
        enrollmentId: enrollment._id,
        studentCode: student?.institutionalCode ?? null,
        studentEmail: student?.institutionalEmail ?? null,
        studentId: enrollment.studentId,
        studentName: student?.name ?? null,
      };
    });
  }
  async remindUnsubmittedApplications(
    user: AuthUser,
    cycleId: string,
    dto: { applicationIds?: string[]; customMessage?: string },
  ): Promise<{ remindedCount: number; message: string }> {
    const cycle = await this.access.requireManagedCycle(user, cycleId);
    const query: Record<string, any> = {
      evaluationCycleId: cycleId,
      status: 'DRAFT',
    };
    if (dto.applicationIds && dto.applicationIds.length > 0) {
      query._id = { $in: dto.applicationIds };
    }
    const applications = await this.applicationModel.find(query).lean().exec();
    if (applications.length === 0) {
      return {
        message: 'Không tìm thấy hồ sơ chưa nộp phù hợp.',
        remindedCount: 0,
      };
    }

    const deadline = cycle.applicationEndAt
      ? new Date(cycle.applicationEndAt).toLocaleDateString('vi-VN', {
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
      : null;

    const rawStudentIds = Array.from(
      new Set(applications.map((app) => app.studentId).filter(Boolean)),
    );
    const studentUsers =
      rawStudentIds.length && typeof this.authUserModel?.find === 'function'
        ? await this.authUserModel
            .find({
              $or: [{ _id: { $in: rawStudentIds } }, { institutionalCode: { $in: rawStudentIds } }],
            })
            .select({ _id: 1, institutionalCode: 1 })
            .lean()
            .exec()
        : [];
    const studentUserIdMap = new Map<string, string>();
    for (const u of studentUsers) {
      const idStr = String(u._id);
      studentUserIdMap.set(idStr, idStr);
      if (u.institutionalCode) {
        studentUserIdMap.set(u.institutionalCode, idStr);
      }
    }

    if (this.notificationsService) {
      const template = NotificationTemplates.applicationReminder(
        cycle.name,
        deadline,
        dto.customMessage,
      );
      await Promise.allSettled(
        applications.map((app) => {
          const recipientUserId =
            studentUserIdMap.get(String(app.studentId)) ?? String(app.studentId);
          return this.notificationsService!.createNotification({
            channel: 'BOTH',
            data: {
              applicationId: String(app._id),
              cycleId: String(cycle._id),
              cycleName: cycle.name,
              deadline,
            },
            message: template.message,
            recipientUserId,
            title: template.title,
            type: 'APPLICATION_REMINDER',
          });
        }),
      );
    }

    return {
      message: `Đã gửi thông báo nhắc nhở đến ${applications.length} sinh viên.`,
      remindedCount: applications.length,
    };
  }
}
