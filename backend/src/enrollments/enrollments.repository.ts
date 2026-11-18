import { ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDecisionEffect } from '../achievements/schemas/application.schema';
import {
  type ProgramClassDocument,
  ProgramClassEntity,
} from '../program-classes/schemas/program-class.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { AdmissionOutcome } from './enrollments.service';
import {
  type EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from './schemas/enrollment-progression-history.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from './schemas/program-enrollment.schema';

@Injectable()
export class EnrollmentsRepository {
  constructor(
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionModel: Model<EnrollmentProgressionHistoryDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly programClassModel: Model<ProgramClassDocument>,
    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(() => work(session));
    } finally {
      await session.endSession();
    }
  }

  async lockAllocation(programId: string, session: ClientSession) {
    // ponytail: serialize allocation per Program; use per-class reservations if contention grows.
    const program = await this.programModel
      .findOneAndUpdate(
        { _id: programId },
        { $inc: { allocationRevision: 1 } },
        { session, returnDocument: 'after' },
      )
      .exec();
    if (!program) {
      throw new ConflictException('Chương trình không tồn tại.');
    }
  }

  findActiveEnrollments(programId: string, studentIds: string[], session: ClientSession) {
    return this.enrollmentModel
      .find({ programId, status: 'ACTIVE', studentId: { $in: studentIds } })
      .session(session)
      .lean()
      .exec();
  }

  createAdmissions(inputs: Array<AdmissionOutcome & { classId: string }>, session: ClientSession) {
    return this.enrollmentModel.insertMany(
      inputs.map((input) => ({
        _id: uuidv7(),
        admittedAt: input.effectiveAt,
        classId: input.classId,
        currentKstnYear: 1,
        entryCycleId: input.cycleId,
        programId: input.programId,
        status: 'ACTIVE',
        studentId: input.studentId,
      })),
      { ordered: true, session },
    );
  }

  async findAdmissionClass(programId: string, session?: ClientSession) {
    const classesQuery = this.programClassModel
      .find({ programId })
      .sort({ code: 1 })
      .select('_id capacity');
    if (session) {
      classesQuery.session(session);
    }
    const classes = await classesQuery.lean().exec();
    const countsQuery = this.enrollmentModel.aggregate<{ _id: string; memberCount: number }>([
      {
        $match: { programId, status: 'ACTIVE', classId: { $in: classes.map((item) => item._id) } },
      },
      { $group: { _id: '$classId', memberCount: { $sum: 1 } } },
    ]);
    if (session) {
      countsQuery.session(session);
    }
    const counts = new Map((await countsQuery.exec()).map((item) => [item._id, item.memberCount]));
    return {
      classes: classes.map((item) => ({
        capacity: item.capacity,
        classId: item._id,
        memberCount: counts.get(item._id) ?? 0,
      })),
    };
  }

  findActiveEnrollment(studentId: string, programId: string, session?: ClientSession) {
    const query = this.enrollmentModel.findOne({ programId, status: 'ACTIVE', studentId });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  async reverseDecisionEffect(
    effect: ApplicationDecisionEffect,
    applicationCycleId: string,
    session: ClientSession,
  ): Promise<void> {
    const enrollment = await this.findEnrollmentById(effect.enrollmentId, session);
    if (
      !enrollment ||
      enrollment.status !== effect.afterStatus ||
      enrollment.classId !== effect.classId
    ) {
      throw new ConflictException({
        code: 'DECISION_EFFECT_CHANGED',
        enrollmentId: effect.enrollmentId,
      });
    }
    const later = await this.progressionModel
      .exists({
        enrollmentId: effect.enrollmentId,
        evaluationCycleId: { $ne: applicationCycleId },
        effectiveAt: { $gte: effect.appliedAt },
      })
      .session(session);
    if (later) {
      throw new ConflictException({ code: 'DECISION_HAS_DEPENDENT_PROGRESSION' });
    }
    if (effect.beforeStatus === null) {
      if (enrollment.entryCycleId !== applicationCycleId) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      await this.enrollmentModel.deleteOne(
        { _id: effect.enrollmentId, status: 'ACTIVE' },
        { session },
      );
      return;
    }
    if (effect.beforeStatus === 'ACTIVE' && effect.afterStatus !== 'ACTIVE') {
      await this.lockAllocation(enrollment.programId, session);
      const active = await this.findActiveEnrollment(
        enrollment.studentId,
        enrollment.programId,
        session,
      );
      if (active) {
        throw new ConflictException({ code: 'DECISION_RESTORE_ACTIVE_ENROLLMENT_CONFLICT' });
      }
      if (enrollment.classId) {
        const allocation = await this.findAdmissionClass(enrollment.programId, session);
        const currentClass = allocation.classes.find((item) => item.classId === enrollment.classId);
        if (
          !currentClass ||
          currentClass.capacity === null ||
          currentClass.memberCount >= currentClass.capacity
        ) {
          throw new ConflictException({
            code: 'DECISION_RESTORE_CLASS_FULL',
            classId: enrollment.classId,
          });
        }
      }
    }
    const restored = await this.enrollmentModel.updateOne(
      { _id: effect.enrollmentId, status: effect.afterStatus },
      { $set: { status: effect.beforeStatus } },
      { session },
    );
    if (restored.matchedCount !== 1) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    if (effect.progressionDecision) {
      await this.progressionModel.deleteOne(
        {
          decision: effect.progressionDecision,
          enrollmentId: effect.enrollmentId,
          evaluationCycleId: applicationCycleId,
        },
        { session },
      );
    }
  }

  completeEnrollment(enrollment: ProgramEnrollmentDocument, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollment._id, status: 'ACTIVE' },
        { $set: { status: 'COMPLETED' } },
        { returnDocument: 'after', session },
      )
      .exec();
  }

  findEnrollmentById(enrollmentId: string, session?: ClientSession) {
    const query = this.enrollmentModel.findById(enrollmentId);
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  /**
   * Xếp lại lớp cho enrollment ACTIVE đang chưa có lớp (từng bị Bỏ khỏi lớp).
   * Ngược với moveEnrollment (có lớp -> null), đây là null -> có lớp, có kiểm
   * tra sức chứa dưới allocation lock để 2 reviewer bấm cùng lúc không vượt trần.
   */
  async assignClassToUnassigned(enrollmentId: string, programId: string, session: ClientSession) {
    await this.lockAllocation(programId, session);
    const enrollment = await this.enrollmentModel
      .findOne({ _id: enrollmentId, programId, status: 'ACTIVE' })
      .session(session)
      .exec();
    if (!enrollment) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_ACTIVE' });
    }
    if (enrollment.classId) {
      return enrollment;
    }
    const allocation = await this.findAdmissionClass(programId, session);
    if (
      allocation.classes.length === 0 ||
      allocation.classes.some(
        (item) => !Number.isInteger(item.capacity) || item.capacity === null || item.capacity < 1,
      )
    ) {
      throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_CONFIGURED' });
    }
    const target = allocation.classes.find((item) => item.memberCount < item.capacity!);
    if (!target) {
      const availableSeats = 0;
      throw new ConflictException({
        availableSeats,
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
        requiredSeats: 1,
      });
    }
    const updated = await this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, programId, status: 'ACTIVE', classId: null },
        { $set: { classId: target.classId } },
        { returnDocument: 'after', session },
      )
      .exec();
    if (!updated) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    return updated;
  }

  /**
   * Loại khỏi chương trình: gỡ classId hiện hành nguyên tử, bảo lưu lịch sử
   * lớp vào lastClassId. REMOVED giữ classId null nên không bao giờ bị coi là
   * phân lớp hiện hành.
   */
  removeEnrollment(enrollmentId: string, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, status: 'ACTIVE' },
        [
          {
            $set: {
              classId: null,
              lastClassId: { $ifNull: ['$lastClassId', '$classId'] },
              status: 'REMOVED',
            },
          },
        ],
        { returnDocument: 'after', session },
      )
      .exec();
  }

  completeEnrollmentById(enrollmentId: string, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, status: 'ACTIVE' },
        { $set: { status: 'COMPLETED' } },
        { returnDocument: 'after', session },
      )
      .exec();
  }

  async promoteEnrollment(
    enrollment: ProgramEnrollmentDocument,
    nextKstnYear: number,
    session?: ClientSession,
  ) {
    enrollment.currentKstnYear = nextKstnYear;
    if (typeof (enrollment as any).save === 'function') {
      await enrollment.save({ session });
    } else if (enrollment._id) {
      await this.enrollmentModel
        .findByIdAndUpdate(enrollment._id, { currentKstnYear: nextKstnYear }, { session })
        .exec();
    }
    return enrollment;
  }

  findProgression(
    enrollmentId: string,
    cycleId: string,
    result: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED',
    session?: ClientSession,
  ) {
    const query = this.progressionModel.findOne({
      decision: result,
      enrollmentId,
      evaluationCycleId: cycleId,
    });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  async createProgression(
    input: {
      cycleId: string;
      decidedByUserId: string;
      effectiveAt: Date;
      enrollment: ProgramEnrollmentDocument;
      fromKstnYear?: number | null;
      result: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED';
      toKstnYear?: number | null;
    },
    session?: ClientSession,
  ) {
    const enrollment = input.enrollment;
    await this.progressionModel.create(
      [
        {
          _id: uuidv7(),
          decidedByUserId: input.decidedByUserId,
          decision: input.result,
          effectiveAt: input.effectiveAt,
          enrollmentId: enrollment._id,
          evaluationCycleId: input.cycleId,
          fromKstnYear: input.fromKstnYear ?? null,
          toKstnYear: input.toKstnYear ?? null,
        },
      ],
      { session },
    );
  }

  /** Gán liên kết hồ sơ xét tuyển nguồn cho enrollment vừa tạo khi xác nhận. */
  linkAdmissionApplication(enrollmentId: string, applicationId: string, session: ClientSession) {
    return this.enrollmentModel
      .updateOne(
        { _id: enrollmentId },
        { $set: { admissionApplicationId: applicationId } },
        { session },
      )
      .exec();
  }

  /**
   * Tái sử dụng enrollment ACTIVE chưa có lớp cho lần trúng tuyển mới: ghi
   * lịch sử nguồn tuyển sinh cũ (trả về cho caller lưu vào transition
   * snapshot) trước khi cập nhật liên kết admissionApplicationId/đợt hiện hành.
   */
  async relinkAdmissionSource(
    enrollmentId: string,
    source: { admissionApplicationId: string | null; entryCycleId: string },
    session: ClientSession,
  ): Promise<{ admissionApplicationId: string | null; entryCycleId: string } | null> {
    const previous = await this.enrollmentModel
      .findOne({ _id: enrollmentId, status: 'ACTIVE' })
      .session(session)
      .select({ admissionApplicationId: 1, entryCycleId: 1 })
      .lean()
      .exec();
    if (!previous) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_ACTIVE' });
    }
    await this.enrollmentModel
      .updateOne(
        { _id: enrollmentId, status: 'ACTIVE' },
        {
          $set: {
            admissionApplicationId: source.admissionApplicationId,
            entryCycleId: source.entryCycleId,
          },
        },
        { session },
      )
      .exec();
    return {
      admissionApplicationId: (previous.admissionApplicationId as string | null) ?? null,
      entryCycleId: previous.entryCycleId as string,
    };
  }

  /** Xóa enrollment do bước xác nhận tạo ra khi hoàn tác (chỉ khi còn ACTIVE). */
  async deleteCreatedEnrollment(
    enrollmentId: string,
    applicationId: string,
    session: ClientSession,
  ): Promise<void> {
    const deleted = await this.enrollmentModel
      .deleteOne({ _id: enrollmentId, admissionApplicationId: applicationId, status: 'ACTIVE' })
      .session(session)
      .exec();
    if (deleted.deletedCount !== 1) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
  }

  /** Mở lại enrollment COMPLETED về ACTIVE khi hoàn tác xác nhận hoàn thành. */
  async reopenCompletedEnrollment(enrollmentId: string, session: ClientSession) {
    const updated = await this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, status: 'COMPLETED' },
        { $set: { status: 'ACTIVE' } },
        { returnDocument: 'after', session },
      )
      .exec();
    if (!updated) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    return updated;
  }

  /**
   * Khôi phục lớp trước đó cho enrollment ACTIVE đang chưa có lớp (hoàn tác
   * bước bỏ lớp). Kiểm tra lớp còn thuộc chương trình và còn chỗ trống dưới
   * allocation lock để cập nhật đồng thời không vượt trần.
   */
  async restoreClassAssignment(
    enrollmentId: string,
    programId: string,
    classId: string,
    session: ClientSession,
  ) {
    await this.lockAllocation(programId, session);
    const allocation = await this.findAdmissionClass(programId, session);
    const target = allocation.classes.find((item) => String(item.classId) === String(classId));
    if (!target) {
      throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_AVAILABLE' });
    }
    if (target.memberCount >= target.capacity!) {
      throw new ConflictException({
        availableSeats: 0,
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
        requiredSeats: 1,
      });
    }
    const updated = await this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, classId: null, programId, status: 'ACTIVE' },
        { $set: { classId } },
        { returnDocument: 'after', session },
      )
      .exec();
    if (!updated) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    return updated;
  }

  /** Xóa dòng progression do bước xác nhận tạo ra khi hoàn tác. */
  async deleteProgression(
    enrollmentId: string,
    cycleId: string,
    decision: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED',
    session: ClientSession,
  ): Promise<void> {
    const deleted = await this.progressionModel
      .deleteOne({ decision, enrollmentId, evaluationCycleId: cycleId })
      .session(session)
      .exec();
    if (deleted.deletedCount !== 1) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
  }
}
