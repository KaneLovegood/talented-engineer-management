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
import {
  type AuthUserDocument,
  AuthUserEntity,
  type EmbeddedStudentProfile,
} from '../auth/schemas/auth-user.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import {
  type EmbeddedProgramClass,
  getProgramClasses,
  type ProgramClassRecord,
  type ProgramDocument,
  ProgramEntity,
} from '../programs/schemas/program.schema';

@Injectable()
export class ProgramClassesRepository {
  constructor(
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly userModel: Model<AuthUserDocument>,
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

  private async withAllocation<T>(
    programId: string,
    work: (
      session: ClientSession,
      program: { _id: string; classes?: EmbeddedProgramClass[] | null },
    ) => Promise<T>,
  ) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const program = await this.programModel
          .findOneAndUpdate(
            { _id: programId },
            { $inc: { allocationRevision: 1 } },
            { returnDocument: 'after', session },
          )
          .lean()
          .exec();
        if (!program) {
          throw new ConflictException('Chương trình không tồn tại.');
        }
        return work(session, program);
      });
    } finally {
      await session.endSession();
    }
  }

  private mapEmbeddedProfile(accountId: string, profile?: EmbeddedStudentProfile | null) {
    if (!profile) {
      return null;
    }
    return {
      accountId,
      className: profile.className,
      cohort: profile.cohort,
      dateOfBirth: profile.dateOfBirth,
      phone: profile.phone,
      placeOfBirth: profile.placeOfBirth,
      publishedFields: profile.publishedFields ?? [],
      specialization: profile.specialization,
    };
  }

  findProgram(programId: string) {
    return this.programModel.findById(programId).exec();
  }

  async findClass(classId: string): Promise<ProgramClassRecord | null> {
    const program = await this.programModel
      .findOne({ 'classes._id': classId })
      .select('_id classes')
      .lean()
      .exec();
    if (!program) {
      return null;
    }
    return getProgramClasses(program).find((cls) => cls._id === classId) ?? null;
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
    return this.withAllocation(programId, async (session, program) => {
      if (classId && classId !== expectedClassId) {
        const target = getProgramClasses(program).find((cls) => cls._id === classId);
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
    return this.withAllocation(programId, async (session, program) => {
      const normalizedCode = code.trim().toUpperCase();
      const existingClasses = getProgramClasses(program);
      if (existingClasses.some((cls) => cls.code.toUpperCase() === normalizedCode)) {
        throw new ConflictException('Mã lớp đã tồn tại trong chương trình này.');
      }
      const now = new Date();
      const newClass: EmbeddedProgramClass = {
        _id: uuidv7(),
        announcedAt: null,
        capacity,
        code: normalizedCode,
        createdAt: now,
        isAnnounced: false,
        name,
        updatedAt: now,
      };
      await this.programModel
        .updateOne({ _id: programId }, { $push: { classes: newClass } }, { session })
        .exec();
      return { ...newClass, programId };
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
    return this.withAllocation(programId, async (session, program) => {
      const existingClasses = getProgramClasses(program);
      const existing = existingClasses.find((cls) => cls._id === classId);
      if (!existing) {
        return null;
      }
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
      if (input.code !== undefined) {
        const normalizedCode = input.code.trim().toUpperCase();
        if (
          existingClasses.some(
            (cls) => cls._id !== classId && cls.code.toUpperCase() === normalizedCode,
          )
        ) {
          throw new ConflictException('Mã lớp đã tồn tại trong chương trình này.');
        }
      }
      const now = new Date();
      const setFields: Record<string, unknown> = { 'classes.$.updatedAt': now };
      const updatedRecord: ProgramClassRecord = { ...existing, updatedAt: now };
      if (input.capacity !== undefined) {
        setFields['classes.$.capacity'] = input.capacity;
        updatedRecord.capacity = input.capacity;
      }
      if (input.code !== undefined) {
        const normalizedCode = input.code.trim().toUpperCase();
        setFields['classes.$.code'] = normalizedCode;
        updatedRecord.code = normalizedCode;
      }
      if (input.name !== undefined) {
        setFields['classes.$.name'] = input.name;
        updatedRecord.name = input.name;
      }
      if (input.isAnnounced !== undefined) {
        setFields['classes.$.isAnnounced'] = input.isAnnounced;
        updatedRecord.isAnnounced = input.isAnnounced;
      }
      if (input.announcedAt !== undefined) {
        setFields['classes.$.announcedAt'] = input.announcedAt;
        updatedRecord.announcedAt = input.announcedAt;
      }
      const result = await this.programModel
        .updateOne({ _id: programId, 'classes._id': classId }, { $set: setFields }, { session })
        .exec();
      return result.matchedCount === 1 ? updatedRecord : null;
    });
  }

  deleteClass(classId: string, programId: string) {
    return this.withAllocation(programId, async (session, program) => {
      if (
        await this.enrollmentModel
          .countDocuments({ classId, status: 'ACTIVE' })
          .session(session)
          .exec()
      ) {
        throw new ConflictException('Chỉ có thể xóa lớp khi không còn sinh viên đang hoạt động.');
      }
      const existing = getProgramClasses(program).find((cls) => cls._id === classId) ?? null;
      if (!existing) {
        return null;
      }
      await this.programModel
        .updateOne({ _id: programId }, { $pull: { classes: { _id: classId } } }, { session })
        .exec();
      return existing;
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

  async findProfile(studentId: string) {
    const user = await this.userModel
      .findById(studentId)
      .select('_id studentProfile')
      .lean()
      .exec();
    return user ? this.mapEmbeddedProfile(String(user._id), user.studentProfile) : null;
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
    const profileSet: Record<string, unknown> = {};
    if (name !== undefined) {
      tasks.push(this.userModel.updateOne({ _id: studentId }, { $set: { name } }).exec());
      profileSet['studentProfile.fullName'] = name;
    }
    for (const [key, value] of Object.entries(profile)) {
      if (value !== undefined) {
        profileSet[`studentProfile.${key}`] = value;
      }
    }
    if (Object.keys(profileSet).length) {
      tasks.push(
        this.userModel
          .findOneAndUpdate(
            { _id: studentId, studentProfile: { $ne: null } },
            { $set: profileSet },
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
    const program = await this.programModel.findById(programId).select('_id classes').lean().exec();
    const classes = getProgramClasses(program).sort((a, b) => a.code.localeCompare(b.code));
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
      .select(
        '+avatarStorageKey avatarUrl institutionalCode institutionalEmail name studentProfile',
      )
      .lean()
      .exec();
    const usersById = new Map(users.map((item) => [item._id.toString(), item]));
    const visibleEnrollments = enrollments.filter((item) => usersById.has(item.studentId));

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
          .select('enrollmentId outcomeStatus status submittedAt')
          .lean()
          .exec();
        for (const app of apps) {
          if (app.enrollmentId) {
            let evalStatus: 'APPROVED' | 'REJECTED' | 'UNSUBMITTED' = 'UNSUBMITTED';
            if (
              app.status === 'APPROVED' ||
              app.status === 'CONTINUED' ||
              app.outcomeStatus === 'CONTINUED'
            ) {
              evalStatus = 'APPROVED';
            } else if (app.status === 'REJECTED' && !app.submittedAt) {
              evalStatus = 'UNSUBMITTED';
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
      items: visibleEnrollments.map((enrollment) => {
        const user = usersById.get(enrollment.studentId)!;
        return {
          enrollment,
          evaluationStatus: evaluationStatusByEnrollmentId.get(String(enrollment._id)) ?? null,
          profile: this.mapEmbeddedProfile(String(user._id), user.studentProfile),
          user,
        };
      }),
      total,
    };
  }
}
