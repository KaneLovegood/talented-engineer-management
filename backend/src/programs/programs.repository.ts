import { ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { compare } from 'bcrypt';
import { Connection, Model } from 'mongoose';

import { ApplicationDocument, ApplicationEntity } from '../achievements/schemas/application.schema';
import {
  ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../achievements/schemas/application-achievement.schema';
import {
  EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import {
  ProgramClassDocument,
  ProgramClassEntity,
} from '../program-classes/schemas/program-class.schema';
import { FacultyDocument, FacultyEntity } from './schemas/faculty.schema';
import { MajorDocument, MajorEntity } from './schemas/major.schema';
import { ProgramDocument, ProgramEntity, type ProgramStatus } from './schemas/program.schema';
import { ProgramVersionDocument, ProgramVersionEntity } from './schemas/program-version.schema';

export interface CreateProgramPersistenceInput {
  actorRole: string;
  actorUserId: string;
  adminReason?: string;
  code: string;
  description?: string;
  entryCohortCode: string;
  entryYear: number;
  facultyCode: string;
  initialClasses: Array<{ capacity: number; code: string; name: string }>;
  majorCode: string;
  name: string;
}

export interface UpdateProgramDetailsInput {
  code?: string;
  description?: string;
  entryCohortCode?: string;
  entryYear?: number;
  facultyCode?: string;
  majorCode?: string;
  name?: string;
  talentedEngineerYear?: number;
}

export interface ProgramScopeFilter {
  $or?: Array<Record<string, unknown>>;
  _id?: string | { $in: string[] };
  facultyCode?: string | { $in: string[] };
  majorCode?: string | { $in: string[] };
  status?: ProgramStatus | { $ne: ProgramStatus } | Record<string, unknown>;
  [key: string]: unknown;
}

@Injectable()
export class ProgramsRepository {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramVersionEntity.name)
    private readonly programVersionModel: Model<ProgramVersionDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly programClassModel: Model<ProgramClassDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionHistoryModel: Model<EnrollmentProgressionHistoryDocument>,
  ) {}

  findProgramById(id: string): Promise<ProgramDocument | null> {
    return this.programModel.findById(id).exec();
  }

  async passwordMatches(userId: string, password: string): Promise<boolean> {
    const user = await this.authUserModel.findById(userId).select('+passwordHash').lean().exec();
    return Boolean(user && (await compare(password, user.passwordHash)));
  }

  async getDeletionImpact(program: ProgramDocument) {
    const cycles = await this.evaluationCycleModel
      .find({ programId: program._id })
      .select({ _id: 1, scoringRuleSetVersionId: 1, status: 1 })
      .lean()
      .exec();
    const cycleIds = cycles.map((cycle) => cycle._id);
    const enrollmentIds = await this.programEnrollmentModel
      .find({ programId: program._id })
      .distinct('_id')
      .exec();
    const [applicationCount, progressionHistoryCount, classCount] = await Promise.all([
      this.applicationModel.countDocuments({ evaluationCycleId: { $in: cycleIds } }),
      this.progressionHistoryModel.countDocuments({
        $or: [{ enrollmentId: { $in: enrollmentIds } }, { evaluationCycleId: { $in: cycleIds } }],
      }),
      this.programClassModel.countDocuments({ programId: program._id }),
    ]);
    return {
      applicationCount,
      classCount,
      cycleCounts: {
        draft: cycles.filter((cycle) => cycle.status === 'DRAFT').length,
        inProgress: cycles.filter((cycle) => cycle.status === 'IN_PROGRESS').length,
        published: cycles.filter((cycle) => cycle.status === 'PUBLISHED').length,
        total: cycles.length,
      },
      enrollmentCount: enrollmentIds.length,
      program: { code: program.code, id: program._id, name: program.name, status: program.status },
      progressionHistoryCount,
      scoringVersions: [...new Set(cycles.map((cycle) => cycle.scoringRuleSetVersionId))],
    };
  }

  updateProgramStatus(id: string, status: ProgramStatus): Promise<ProgramDocument | null> {
    return this.programModel
      .findOneAndUpdate({ _id: id, archivedAt: null }, { status }, { returnDocument: 'after' })
      .exec();
  }

  async setArchivedAt(id: string, archivedAt: Date | null, user: AuthUser) {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        updated = await this.programModel.findOneAndUpdate(
          { _id: id, status: 'INACTIVE', archivedAt: archivedAt ? null : { $ne: null } },
          { $set: { archivedAt } },
          { returnDocument: 'after', session },
        );
        if (updated) {
          await this.auditModel.create(
            [
              {
                action: archivedAt ? 'ARCHIVE_PROGRAM' : 'RESTORE_PROGRAM',
                actorRole: user.roleCodes[0],
                actorUserId: user.id,
                afterState: { archivedAt },
                entityId: id,
                entityType: 'PROGRAM',
              },
            ],
            { session },
          );
        }
      });
    } finally {
      await session.endSession();
    }
    return updated as ProgramDocument | null;
  }

  async updateProgramDetails(
    id: string,
    input: UpdateProgramDetailsInput,
    user: AuthUser,
  ): Promise<ProgramDocument | null> {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const before = await this.programModel.findById(id).session(session).lean().exec();
        if (!before) {
          return;
        }
        updated = await this.programModel
          .findByIdAndUpdate(id, { $set: input }, { returnDocument: 'after', session })
          .exec();
        if (!updated) {
          return;
        }
        await this.auditModel.create(
          [
            {
              action: 'UPDATE_PROGRAM',
              actorRole: user.roleCodes[0] ?? 'MAJOR_HEAD',
              actorUserId: user.id,
              afterState: {
                code: updated.code,
                description: updated.description,
                name: updated.name,
                ...(input.facultyCode !== undefined ? { facultyCode: updated.facultyCode } : {}),
                ...(input.majorCode !== undefined ? { majorCode: updated.majorCode } : {}),
                ...(input.entryCohortCode !== undefined
                  ? { entryCohortCode: updated.entryCohortCode, entryYear: updated.entryYear }
                  : {}),
                ...(input.talentedEngineerYear !== undefined
                  ? { talentedEngineerYear: updated.talentedEngineerYear }
                  : {}),
              },
              beforeState: {
                code: before.code,
                description: before.description,
                name: before.name,
                ...(input.facultyCode !== undefined ? { facultyCode: before.facultyCode } : {}),
                ...(input.majorCode !== undefined ? { majorCode: before.majorCode } : {}),
                ...(input.entryCohortCode !== undefined
                  ? { entryCohortCode: before.entryCohortCode, entryYear: before.entryYear }
                  : {}),
                ...(input.talentedEngineerYear !== undefined
                  ? { talentedEngineerYear: before.talentedEngineerYear }
                  : {}),
              },
              entityId: id,
              entityType: 'PROGRAM',
            },
          ],
          { session },
        );
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException('Mã chương trình đã tồn tại.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return updated;
  }

  async findLargestClassSize(programId: string): Promise<number> {
    const classes = await this.programClassModel.find({ programId }).select('_id').lean().exec();
    if (!classes.length) {
      return 0;
    }
    const counts = await this.programEnrollmentModel.aggregate<{ memberCount: number }>([
      { $match: { classId: { $in: classes.map((item) => item._id) }, status: 'ACTIVE' } },
      { $group: { _id: '$classId', memberCount: { $sum: 1 } } },
      { $sort: { memberCount: -1 } },
      { $limit: 1 },
    ]);
    return counts[0]?.memberCount ?? 0;
  }

  async updateClassCapacity(
    id: string,
    studentsPerClass: number,
    user: AuthUser,
  ): Promise<ProgramDocument | null> {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        updated = await this.programModel.findByIdAndUpdate(
          id,
          { $set: { studentsPerClass } },
          { returnDocument: 'after', session },
        );
        await this.auditModel.create(
          [
            {
              action: 'UPDATE_CLASS_CAPACITY',
              actorRole: user.roleCodes[0] ?? 'MAJOR_HEAD',
              actorUserId: user.id,
              afterState: { studentsPerClass },
              entityId: id,
              entityType: 'PROGRAM',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return updated;
  }

  async incrementTalentedEngineerYear(id: string, user: AuthUser): Promise<ProgramDocument | null> {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        updated = await this.programModel.findByIdAndUpdate(
          id,
          { $inc: { talentedEngineerYear: 1 } },
          { returnDocument: 'after', session },
        );
        if (!updated) {
          return;
        }
        await this.auditModel.create(
          [
            {
              action: 'INCREMENT_TALENTED_ENGINEER_YEAR',
              actorRole: user.roleCodes[0] ?? 'MAJOR_HEAD',
              actorUserId: user.id,
              afterState: { talentedEngineerYear: updated.talentedEngineerYear },
              beforeState: { talentedEngineerYear: updated.talentedEngineerYear - 1 },
              entityId: id,
              entityType: 'PROGRAM',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return updated;
  }

  async setTalentedEngineerYear(
    id: string,
    talentedEngineerYear: number,
    user: AuthUser,
  ): Promise<ProgramDocument | null> {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const before = await this.programModel.findById(id).session(session).lean().exec();
        if (!before) {
          return;
        }
        updated = await this.programModel
          .findByIdAndUpdate(
            id,
            { $set: { talentedEngineerYear } },
            { returnDocument: 'after', session },
          )
          .exec();
        if (!updated) {
          return;
        }
        await this.auditModel.create(
          [
            {
              action: 'UPDATE_TALENTED_ENGINEER_YEAR',
              actorRole: user.roleCodes[0] ?? 'MAJOR_HEAD',
              actorUserId: user.id,
              afterState: { talentedEngineerYear: updated.talentedEngineerYear },
              beforeState: { talentedEngineerYear: before.talentedEngineerYear },
              entityId: id,
              entityType: 'PROGRAM',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return updated;
  }

  async deleteProgram(programId: string, user: AuthUser, adminReason?: string): Promise<string[]> {
    let paperFormFileIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const cycles = await this.evaluationCycleModel
          .find({ programId })
          .select({ _id: 1, status: 1 })
          .session(session)
          .lean()
          .exec();
        const cycleIds = cycles.map((cycle) => cycle._id);
        const applications = await this.applicationModel
          .find({ evaluationCycleId: { $in: cycleIds } })
          .select({ _id: 1, paperFormFileId: 1 })
          .session(session)
          .lean()
          .exec();
        const applicationIds = applications.map((application) => application._id);
        paperFormFileIds = applications.flatMap((application) =>
          application.paperFormFileId ? [application.paperFormFileId] : [],
        );
        await this.applicationAchievementModel.deleteMany(
          { applicationId: { $in: applicationIds } },
          { session },
        );
        await this.applicationModel.deleteMany(
          { evaluationCycleId: { $in: cycleIds } },
          { session },
        );
        const enrollmentIds = await this.programEnrollmentModel
          .find({ programId })
          .distinct('_id')
          .session(session)
          .exec();
        await this.progressionHistoryModel.deleteMany(
          {
            $or: [
              { enrollmentId: { $in: enrollmentIds } },
              { evaluationCycleId: { $in: cycleIds } },
            ],
          },
          { session },
        );
        await this.programEnrollmentModel.deleteMany({ programId }, { session });
        await this.evaluationCycleModel.deleteMany({ _id: { $in: cycleIds } }, { session });
        await this.programClassModel.deleteMany({ programId }, { session });
        await this.authUserModel.updateMany(
          { programIds: programId },
          { $pull: { programIds: programId } },
          { session },
        );
        await this.programVersionModel.deleteMany({ programId }, { session });
        await this.programModel.findByIdAndDelete(programId, { session });
        await this.auditModel.create(
          [
            ...cycles.map((cycle) => ({
              action: 'DELETE',
              actorRole: user.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
              actorUserId: user.id,
              afterState: null,
              beforeState: cycle,
              entityId: cycle._id,
              entityType: 'PROGRAM_CYCLE',
              reason: adminReason?.trim() || null,
            })),
            {
              action: 'DELETE_PROGRAM',
              actorRole: user.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
              actorUserId: user.id,
              afterState: null,
              beforeState: { programId },
              entityId: programId,
              entityType: 'PROGRAM',
              metadata: {
                deletedApplicationCount: applications.length,
                deletedCycleCount: cycleIds.length,
              },
              reason: adminReason?.trim() || null,
            },
          ],
          { ordered: true, session },
        );
      });
    } finally {
      await session.endSession();
    }
    return paperFormFileIds;
  }

  findActiveFaculties(codes?: string[]): Promise<FacultyDocument[]> {
    return this.facultyModel
      .find({
        isActive: true,
        ...(codes ? { code: { $in: codes } } : {}),
      })
      .sort({ name: 1 })
      .exec();
  }

  findActiveMajors(facultyCodes?: string[]): Promise<MajorDocument[]> {
    return this.majorModel
      .find({
        isActive: true,
        ...(facultyCodes ? { facultyCode: { $in: facultyCodes } } : {}),
      })
      .sort({ facultyCode: 1, name: 1 })
      .exec();
  }

  findActiveMajorInScope(
    code: string,
    scope?: { facultyCodes: string[]; majorCodes: string[] },
  ): Promise<MajorDocument | null> {
    const hasMajorScope = Boolean(scope?.majorCodes && scope.majorCodes.length > 0);
    const hasFacultyScope = Boolean(scope?.facultyCodes && scope.facultyCodes.length > 0);

    return this.majorModel
      .findOne({
        code: hasMajorScope ? { $eq: code, $in: scope!.majorCodes } : code,
        isActive: true,
        ...(hasFacultyScope
          ? {
              facultyCode: { $in: scope!.facultyCodes },
            }
          : {}),
      })
      .exec();
  }

  findPrograms(filter: ProgramScopeFilter): Promise<ProgramDocument[]> {
    return this.programModel
      .find(filter as never)
      .sort({ createdAt: -1 })
      .exec();
  }

  findClassCapacitiesByProgramIds(programIds: string[]) {
    return this.programClassModel.aggregate<{ _id: string; capacities: Array<number | null> }>([
      { $match: { programId: { $in: programIds } } },
      { $group: { _id: '$programId', capacities: { $push: { $ifNull: ['$capacity', null] } } } },
    ]);
  }

  async createProgram(input: CreateProgramPersistenceInput): Promise<{
    program: ProgramDocument;
    version: ProgramVersionDocument;
  }> {
    const session = await this.connection.startSession();
    let createdProgram: ProgramDocument | undefined;
    let createdVersion: ProgramVersionDocument | undefined;

    try {
      await session.withTransaction(async () => {
        const [program] = await this.programModel.create(
          [
            {
              code: input.code,
              createdByUserId: input.actorUserId,
              description: input.description,
              entryCohortCode: input.entryCohortCode,
              entryYear: input.entryYear,
              facultyCode: input.facultyCode,
              majorCode: input.majorCode,
              name: input.name,
              status: 'DRAFT',
            },
          ],
          { session },
        );

        const [version] = await this.programVersionModel.create(
          [
            {
              createdByUserId: input.actorUserId,
              programId: program._id,
              status: 'DRAFT',
              versionCode: '1.0',
            },
          ],
          { session },
        );

        program.currentVersionId = version._id;
        await program.save({ session });
        await this.programClassModel.create(
          input.initialClasses.map((programClass) => ({
            ...programClass,
            programId: program._id,
          })),
          { ordered: true, session },
        );
        await this.auditModel.create(
          [
            {
              action: 'CREATE_PROGRAM',
              actorRole: input.actorRole,
              actorUserId: input.actorUserId,
              afterState: {
                code: program.code,
                entryCohortCode: program.entryCohortCode,
                entryYear: program.entryYear,
                facultyCode: program.facultyCode,
                initialClasses: input.initialClasses.map(({ capacity, code }) => ({
                  capacity,
                  code,
                })),
                majorCode: program.majorCode,
                status: program.status,
                versionCode: version.versionCode,
              },
              entityId: program._id.toString(),
              entityType: 'PROGRAM',
              reason: input.adminReason,
            },
          ],
          { session },
        );

        createdProgram = program;
        createdVersion = version;
      });
    } finally {
      await session.endSession();
    }

    if (!createdProgram || !createdVersion) {
      throw new Error('Program transaction completed without a result.');
    }

    return { program: createdProgram, version: createdVersion };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 11000
    );
  }
}
