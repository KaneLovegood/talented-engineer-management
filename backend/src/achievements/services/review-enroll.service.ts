import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { isRosterCycleType } from '../../cycles/cycle-type';
import { EnrollmentsService } from '../../enrollments/enrollments.service';
import { isDuplicateKeyError } from '../lib/achievement-utils';
import { assertReviewCanProceed } from '../lib/review-guards';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationTransitionHistoryService } from './application-transition-history.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Cho sinh viên đã duyệt đạt vào lớp (ghi danh + phân lớp). Duyệt đạt không
 * tự ghi danh nữa nên bước này chạy riêng theo nút "Cho vào lớp".
 */
@Injectable()
export class ReviewEnrollService {
  private readonly logger = new Logger(ReviewEnrollService.name);

  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly connection: Connection,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly transitionHistory: ApplicationTransitionHistoryService,
  ) {}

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
