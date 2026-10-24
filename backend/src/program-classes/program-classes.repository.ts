import { ConflictException, Injectable, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
} from '../achievements/schemas/application-status-transition.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from '../auth/schemas/student.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { type ProgramClassDocument, ProgramClassEntity } from './schemas/program-class.schema';

@Injectable()
export class ProgramClassesRepository {
  constructor(
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly classModel: Model<ProgramClassDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
    @InjectModel(StudentEntity.name)
    private readonly studentModel: Model<StudentDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectConnection()
    private readonly connection: Connection,
    @Optional()
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel?: Model<ApplicationDocument>,
    @Optional()
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly applicationTransitionModel?: Model<ApplicationStatusTransitionDocument>,
    @Optional()
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel?: Model<EvaluationCycleDocument>,
  ) {}

  private async withAllocation<T>(programId: string, work: (session: ClientSession) => Promise<T>) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const program = await this.programModel
          .findOneAndUpdate(
            { _id: programId },
            { $inc: { allocationRevision: 1 } },
            { returnDocument: 'after', session },
          )
          .exec();
        if (!program) {
          throw new ConflictException('Chương trình không tồn tại.');
        }
        return work(session);
      });
    } finally {
      await session.endSession();
    }
  }

  findProgram(programId: string) {
    return this.programModel.findById(programId).exec();
  }

  findClass(classId: string) {
    return this.classModel.findById(classId).exec();
  }

  findEnrollment(enrollmentId: string) {
    return this.enrollmentModel.findById(enrollmentId).exec();
  }

  findCycle(cycleId: string) {
    if (!this.cycleModel) {
      return null;
    }
    return this.cycleModel.findById(cycleId).select('_id publishedAt proposal').lean().exec();
  }

  findActiveEnrollmentForStudent(programId: string, studentId: string) {
    return this.enrollmentModel.findOne({ programId, status: 'ACTIVE', studentId }).lean().exec();
  }

  moveEnrollment(
    enrollmentId: string,
    expectedClassId: string | null,
    classId: string | null,
    programId: string,
    unassign?: { actorUserId: string | null },
  ) {
    return this.withAllocation(programId, async (session) => {
      if (classId && classId !== expectedClassId) {
        const target = await this.classModel
          .findOne({ _id: classId, programId })
          .session(session)
          .lean()
          .exec();
        if (!target || !Number.isInteger(target.capacity) || target.capacity < 1) {
          throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_CONFIGURED' });
        }
        const occupied = await this.enrollmentModel
          .countDocuments({ classId, status: 'ACTIVE' })
          .session(session)
          .exec();
        if (occupied >= target.capacity) {
          throw new ConflictException({
            code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
            availableSeats: 0,
            requiredSeats: 1,
          });
        }
      }
      const updateData: Record<string, unknown> = { classId };
      if (classId === null) {
        // Bỏ lớp giữ enrollment ACTIVE, chỉ gỡ classId (ghi lastClassId để tra
        // cứu). Hồ sơ và lịch sử được cập nhật cùng transaction bên dưới.
        if (expectedClassId) {
          updateData.lastClassId = expectedClassId;
        }
      }
      const updated = await this.enrollmentModel
        .findOneAndUpdate(
          { _id: enrollmentId, programId, classId: expectedClassId, status: 'ACTIVE' },
          { $set: updateData },
          { returnDocument: 'after', session },
        )
        .exec();
      if (!updated) {
        return updated;
      }
      if (classId === null && unassign && updated.studentId) {
        const linkedApplicationId = (updated as { admissionApplicationId?: unknown })
          .admissionApplicationId;
        await this.markApplicationUnassigned(
          String(updated.studentId),
          String(updated.entryCycleId),
          String(updated._id),
          expectedClassId,
          linkedApplicationId === null || linkedApplicationId === undefined
            ? null
            : String(linkedApplicationId),
          unassign.actorUserId,
          session,
        );
      }
      return updated;
    });
  }

  /**
   * Trả đúng hồ sơ xét tuyển nguồn về APPROVED khi bỏ lớp, kèm bản ghi lịch
   * sử UNASSIGN_CLASS để hoàn tác. Hồ sơ, enrollment và lịch sử nằm cùng một
   * transaction. Không chọn tùy ý khi có nhiều hồ sơ phù hợp.
   */
  private async markApplicationUnassigned(
    studentId: string,
    entryCycleId: string,
    enrollmentId: string,
    previousClassId: string | null,
    linkedApplicationId: string | null,
    actorUserId: string | null,
    session: ClientSession,
  ): Promise<void> {
    if (!this.applicationModel || !this.applicationTransitionModel) {
      return;
    }
    const candidates = await this.applicationModel
      .find({
        evaluationCycleId: entryCycleId,
        studentId,
        $or: [
          { status: 'APPROVED', outcomeStatus: 'CLASS_ASSIGNED' },
          { status: 'CLASS_ASSIGNED' },
        ],
      })
      .sort({ attemptNumber: -1 })
      .session(session)
      .lean()
      .exec();
    if (candidates.length === 0) {
      return;
    }
    const byLink = linkedApplicationId
      ? candidates.filter((item) => String(item._id) === linkedApplicationId)
      : [];
    const byEnrollment = candidates.filter(
      (item) => String(item.enrollmentId ?? '') === enrollmentId,
    );
    const chosen =
      byLink.length === 1
        ? byLink[0]
        : byEnrollment.length === 1 && byLink.length === 0
          ? byEnrollment[0]
          : candidates.length === 1
            ? candidates[0]
            : null;
    if (!chosen) {
      throw new ConflictException({
        code: 'APPLICATION_UNASSIGN_AMBIGUOUS',
        message: 'Có nhiều hồ sơ đã xếp lớp phù hợp, không thể tự chọn để trả về.',
      });
    }
    const updated = await this.applicationModel
      .updateOne(
        { _id: chosen._id, status: chosen.status },
        { $set: { status: 'APPROVED', outcomeStatus: null } },
        { session },
      )
      .exec();
    if (updated.matchedCount !== 1) {
      throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
    }
    await this.applicationTransitionModel.create(
      [
        {
          _id: uuidv7(),
          action: 'UNASSIGN_CLASS',
          actorUserId,
          applicationId: String(chosen._id),
          applicationVersion: null,
          fromStatus: chosen.status,
          reason: null,
          revertedByTransitionId: null,
          revertsTransitionId: null,
          snapshot: {
            after: { status: 'APPROVED', outcomeStatus: null },
            before: {
              decisionEffect: (chosen as { decisionEffect?: unknown }).decisionEffect ?? null,
              decisionReason: (chosen as { decisionReason?: unknown }).decisionReason ?? null,
              enrollmentId: (chosen as { enrollmentId?: unknown }).enrollmentId ?? enrollmentId,
              result: (chosen as { result?: unknown }).result ?? null,
              scoreBreakdown: (chosen as { scoreBreakdown?: unknown }).scoreBreakdown ?? [],
              status: chosen.status,
              outcomeStatus: 'CLASS_ASSIGNED',
              totalScore: String(
                (chosen as { totalScore?: unknown }).totalScore?.toString?.() ?? '0',
              ),
            },
            effect: {
              afterClassId: null,
              beforeClassId: previousClassId,
              enrollmentId,
              kind: 'UNASSIGN_CLASS',
            },
          },
          toStatus: 'APPROVED',
        },
      ],
      { session },
    );
  }

  createClass(programId: string, code: string, name: string, capacity: number) {
    return this.withAllocation(programId, async (session) => {
      const [created] = await this.classModel.create(
        [{ _id: uuidv7(), capacity, code, name, programId }],
        { session },
      );
      return created;
    });
  }

  updateClass(
    classId: string,
    input: {
      capacity?: number;
      code?: string;
      name?: string;
      isAnnounced?: boolean;
      announcedAt?: Date | null;
    },
    programId: string,
  ) {
    return this.withAllocation(programId, async (session) => {
      if (input.capacity !== undefined) {
        const memberCount = await this.enrollmentModel
          .countDocuments({ classId, status: 'ACTIVE' })
          .session(session)
          .exec();
        if (input.capacity < memberCount) {
          throw new ConflictException({
            code: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
            memberCount,
            requestedCapacity: input.capacity,
          });
        }
      }
      return this.classModel
        .findOneAndUpdate(
          { _id: classId, programId },
          { $set: input },
          { returnDocument: 'after', session },
        )
        .exec();
    });
  }

  deleteClass(classId: string, programId: string) {
    return this.withAllocation(programId, async (session) => {
      if (
        await this.enrollmentModel
          .countDocuments({ classId, status: 'ACTIVE' })
          .session(session)
          .exec()
      ) {
        throw new ConflictException('Chỉ có thể xóa lớp khi không còn sinh viên đang hoạt động.');
      }
      return this.classModel.findOneAndDelete({ _id: classId, programId }, { session }).exec();
    });
  }

  countEnrollmentsInClass(classId: string) {
    return this.enrollmentModel.countDocuments({ classId, status: 'ACTIVE' }).exec();
  }

  findStudent(studentId: string) {
    return this.userModel
      .findById(studentId)
      .select('+avatarStorageKey avatarUrl institutionalCode institutionalEmail name')
      .lean()
      .exec();
  }

  findProfile(studentId: string) {
    return this.studentModel
      .findOne({ accountId: studentId })
      .select(
        '+avatarStorageKey className cohort dateOfBirth phone placeOfBirth publishedFields specialization accountId',
      )
      .lean()
      .exec();
  }

  findActiveEnrollment(studentId: string) {
    return this.enrollmentModel.findOne({ status: 'ACTIVE', studentId }).lean().exec();
  }

  async isEnrollmentPublished(enrollment: {
    admissionApplicationId?: string | null;
    classId?: string | null;
    entryCycleId?: string | null;
    studentId?: string;
  }): Promise<boolean> {
    if (enrollment.classId) {
      const cls = await this.findClass(enrollment.classId);
      if (cls && (cls as { isAnnounced?: boolean }).isAnnounced) {
        return true;
      }
    }

    if (!enrollment.entryCycleId) {
      return true;
    }
    let cycle: {
      publishedAt?: Date | null;
      proposal?: { publishedAt?: Date | null };
      type?: string;
    } | null = null;

    if (this.cycleModel) {
      cycle = await this.cycleModel
        .findById(enrollment.entryCycleId)
        .select('publishedAt proposal.publishedAt type')
        .lean()
        .exec();
    } else if (typeof this.connection?.collection === 'function') {
      cycle = (await this.connection
        .collection('program_cycles')
        .findOne({ _id: enrollment.entryCycleId } as never, {
          projection: { publishedAt: 1, 'proposal.publishedAt': 1, type: 1 },
        })) as typeof cycle;
    }

    if (!cycle) {
      return true;
    }

    const isCyclePublished = Boolean(cycle.publishedAt || cycle.proposal?.publishedAt);
    if (!isCyclePublished) {
      return false;
    }

    if (this.applicationModel && enrollment.studentId) {
      const appFilter = enrollment.admissionApplicationId
        ? { _id: enrollment.admissionApplicationId }
        : { evaluationCycleId: enrollment.entryCycleId, studentId: enrollment.studentId };
      const app = await this.applicationModel
        .findOne(appFilter)
        .select('publishedAt')
        .lean()
        .exec();
      if (app && app.publishedAt === null) {
        return false;
      }
    }

    return true;
  }

  findLatestRemovedEnrollment(studentId: string) {
    return this.enrollmentModel
      .findOne({ status: 'REMOVED', studentId })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
  }

  async detachStudentApplicationFromCycle(
    studentId: string,
    cycleId?: string | null,
    enrollmentId?: string,
  ) {
    if (!this.applicationModel) {
      return;
    }
    const conditions: Array<Record<string, unknown>> = [];
    if (cycleId && studentId) {
      conditions.push({ evaluationCycleId: cycleId, studentId });
    }
    if (enrollmentId) {
      conditions.push({ enrollmentId });
    }
    if (conditions.length === 0) {
      return;
    }
    const filter = conditions.length === 1 ? conditions[0] : { $or: conditions };
    const applications = await this.applicationModel.find(filter).select('_id').lean().exec();
    const appIds = applications.map((a) => a._id);
    if (appIds.length > 0) {
      // Do not delete application or achievements; keep them intact in cycle review
      await this.applicationModel
        .updateMany({ _id: { $in: appIds } }, { $set: { enrollmentId: null } })
        .exec();
    }
  }

  updateStudent(
    studentId: string,
    input: {
      className?: string;
      dateOfBirth?: Date;
      name?: string;
      phone?: string;
      placeOfBirth?: string;
      publishedFields?: string[];
      specialization?: string;
    },
  ) {
    const { name, ...profile } = input;
    const tasks: Array<Promise<unknown>> = [];
    if (name !== undefined) {
      tasks.push(this.userModel.updateOne({ _id: studentId }, { $set: { name } }).exec());
    }
    const cleanProfile: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(profile)) {
      if (value !== undefined) {
        cleanProfile[key] = value;
      }
    }
    if (Object.keys(cleanProfile).length) {
      tasks.push(
        this.studentModel
          .findOneAndUpdate(
            { accountId: studentId },
            { $set: cleanProfile },
            { returnDocument: 'after' },
          )
          .exec(),
      );
    }
    return Promise.all(tasks);
  }

  createAudit(input: {
    action: string;
    actorRole: string;
    actorUserId: string;
    afterState?: Record<string, unknown> | null;
    beforeState?: Record<string, unknown> | null;
    entityId: string;
    entityType: string;
    reason?: string | null;
  }) {
    return this.auditModel.create({
      _id: uuidv7(),
      ...input,
      afterState: input.afterState ?? null,
      beforeState: input.beforeState ?? null,
      reason: input.reason ?? null,
    });
  }

  async listClasses(programId: string) {
    const classes = await this.classModel.find({ programId }).sort({ code: 1 }).lean().exec();
    const counts = await this.enrollmentModel.aggregate<{ _id: string; memberCount: number }>([
      { $match: { classId: { $in: classes.map((item) => item._id) }, status: 'ACTIVE' } },
      { $group: { _id: '$classId', memberCount: { $sum: 1 } } },
    ]);
    const countByClassId = new Map(counts.map((item) => [item._id, item.memberCount]));
    return classes.map((item) => ({
      ...item,
      memberCount: countByClassId.get(item._id) ?? 0,
    }));
  }

  async listClassEnrollments(classId: string, page: number, limit: number, search?: string) {
    const filter: Record<string, unknown> = { classId, status: 'ACTIVE' };
    if (search) {
      const matchingUsers = await this.userModel
        .find({
          $or: [{ institutionalCode: new RegExp(search, 'i') }, { name: new RegExp(search, 'i') }],
        })
        .select('_id')
        .lean()
        .exec();
      filter.studentId = { $in: matchingUsers.map((item) => item._id) };
    }
    const total = await this.enrollmentModel.countDocuments(filter).exec();
    const enrollments = await this.enrollmentModel
      .find(filter)
      .sort({ createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec();
    const users = await this.userModel
      .find({ _id: { $in: enrollments.map((item) => item.studentId) } })
      .select('+avatarStorageKey avatarUrl institutionalCode institutionalEmail name')
      .lean()
      .exec();
    const usersById = new Map(users.map((item) => [item._id.toString(), item]));
    const visibleEnrollments = enrollments.filter((item) => usersById.has(item.studentId));
    const profiles = await this.studentModel
      .find({ accountId: { $in: visibleEnrollments.map((item) => item.studentId) } })
      .select(
        '+avatarStorageKey className cohort dateOfBirth phone placeOfBirth publishedFields specialization accountId',
      )
      .lean()
      .exec();

    const programId = visibleEnrollments[0]?.programId;
    const evaluationStatusByEnrollmentId = new Map<
      string,
      'APPROVED' | 'REJECTED' | 'UNSUBMITTED'
    >();
    if (programId && this.cycleModel && this.applicationModel) {
      const endedPromotionCycle = await this.cycleModel
        .findOne({ programId, type: 'PROMOTION', status: 'ENDED' })
        .sort({ endedAt: -1, createdAt: -1 })
        .select('_id')
        .lean()
        .exec();
      if (endedPromotionCycle) {
        const apps = await this.applicationModel
          .find({
            evaluationCycleId: endedPromotionCycle._id,
            enrollmentId: { $in: visibleEnrollments.map((e) => e._id) },
          })
          .select('enrollmentId status')
          .lean()
          .exec();
        for (const app of apps) {
          if (app.enrollmentId) {
            let evalStatus: 'APPROVED' | 'REJECTED' | 'UNSUBMITTED' = 'UNSUBMITTED';
            if (app.status === 'APPROVED') {
              evalStatus = 'APPROVED';
            } else if (app.status === 'REJECTED') {
              evalStatus = 'REJECTED';
            } else if (app.status === 'DRAFT') {
              evalStatus = 'UNSUBMITTED';
            }
            evaluationStatusByEnrollmentId.set(String(app.enrollmentId), evalStatus);
          }
        }
      }
    }

    return {
      items: visibleEnrollments.map((enrollment) => ({
        enrollment,
        evaluationStatus: evaluationStatusByEnrollmentId.get(String(enrollment._id)) ?? null,
        profile: profiles.find((item) => item.accountId === enrollment.studentId) ?? null,
        user: usersById.get(enrollment.studentId)!,
      })),
      total,
    };
  }

  async unassignUnapprovedStudentsFromClass(
    programId: string,
    classId: string,
    actorUserId: string,
  ) {
    return this.withAllocation(programId, async (session) => {
      if (!this.cycleModel || !this.applicationModel) {
        return { studentCodes: [], unassignedCount: 0 };
      }
      const endedPromotionCycle = await this.cycleModel
        .findOne({ programId, status: 'ENDED', type: 'PROMOTION' })
        .sort({ createdAt: -1, endedAt: -1 })
        .session(session)
        .lean()
        .exec();

      if (!endedPromotionCycle) {
        return { studentCodes: [], unassignedCount: 0 };
      }

      const enrollments = await this.enrollmentModel
        .find({ classId, programId, status: 'ACTIVE' })
        .session(session)
        .lean()
        .exec();

      if (enrollments.length === 0) {
        return { studentCodes: [], unassignedCount: 0 };
      }

      const unapprovedApps = await this.applicationModel
        .find({
          evaluationCycleId: endedPromotionCycle._id,
          enrollmentId: { $in: enrollments.map((e) => e._id) },
          status: { $ne: 'APPROVED' },
        })
        .session(session)
        .lean()
        .exec();

      if (unapprovedApps.length === 0) {
        return { studentCodes: [], unassignedCount: 0 };
      }

      const unapprovedEnrollmentIds = unapprovedApps.map((a) => String(a.enrollmentId));
      const targetEnrollments = enrollments.filter((e) =>
        unapprovedEnrollmentIds.includes(String(e._id)),
      );

      await this.enrollmentModel.updateMany(
        { _id: { $in: targetEnrollments.map((e) => e._id) } },
        { $set: { classId: null, lastClassId: classId } },
        { session },
      );

      if (this.connection?.collection) {
        const histories = targetEnrollments.map((e) => ({
          _id: uuidv7(),
          createdAt: new Date(),
          decidedByUserId: actorUserId || 'SYSTEM',
          decision: 'REMOVED',
          effectiveAt: new Date(),
          enrollmentId: String(e._id),
          evaluationCycleId: endedPromotionCycle._id,
          fromKstnYear: (e as any).currentKstnYear || 1,
          toKstnYear: null,
          updatedAt: new Date(),
        }));
        try {
          await this.connection
            .collection('enrollment_progression_histories')
            .insertMany(histories as any, { session });
        } catch {
          // ignore duplicate
        }
      }

      await this.applicationModel.updateMany(
        { _id: { $in: unapprovedApps.map((a) => a._id) } },
        { $set: { outcomeStatus: 'REMOVED', result: 'REMOVED' } },
        { session },
      );

      const targetStudentIds = targetEnrollments.map((e) => e.studentId);
      const targetUsers = await this.userModel
        .find({ _id: { $in: targetStudentIds } })
        .select('institutionalCode')
        .session(session)
        .lean()
        .exec();

      const studentCodes = targetUsers
        .map((u) => u.institutionalCode)
        .filter((code): code is string => Boolean(code));

      return {
        studentCodes,
        unassignedCount: targetEnrollments.length,
      };
    });
  }
}
