import { ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { compare } from 'bcrypt';
import { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import {
  FacultyDocument,
  FacultyEntity,
  flattenFacultyMajors,
  type MajorRecord,
} from './schemas/faculty.schema';
import {
  getProgramClasses,
  ProgramDocument,
  ProgramEntity,
  type ProgramStatus,
} from './schemas/program.schema';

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
  status?: ProgramStatus;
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
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel?: Model<ProgramEnrollmentDocument>,
  ) {}

  findProgramById(id: string): Promise<ProgramDocument | null> {
    return this.programModel.findById(id).exec();
  }

  async countEnrolledStudents(programId: string): Promise<number> {
    if (!this.programEnrollmentModel) {
      return 0;
    }
    return this.programEnrollmentModel.countDocuments({ programId, classId: { $ne: null } }).exec();
  }

  async passwordMatches(userId: string, password: string): Promise<boolean> {
    const user = await this.authUserModel.findById(userId).select('+passwordHash').lean().exec();
    return Boolean(user && (await compare(password, user.passwordHash)));
  }

  async updateProgramStatus(
    id: string,
    status: ProgramStatus,
    expectedStatus: ProgramStatus,
    user: AuthUser,
  ): Promise<ProgramDocument | null> {
    const session = await this.connection.startSession();
    let updated: ProgramDocument | null = null;
    try {
      await session.withTransaction(async () => {
        updated = await this.programModel
          .findOneAndUpdate(
            { _id: id, status: expectedStatus },
            { $set: { status } },
            { returnDocument: 'after', session },
          )
          .exec();
        if (updated) {
          await this.auditModel.create(
            [
              {
                action: 'UPDATE_PROGRAM_STATUS',
                actorRole: user.roleCodes[0],
                actorUserId: user.id,
                beforeState: { status: expectedStatus },
                afterState: { status },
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
    return updated;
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
        if (input.majorCode !== undefined || input.facultyCode !== undefined) {
          const targetMajorCode = input.majorCode ?? before.majorCode;
          const targetFacultyCode = input.facultyCode ?? before.facultyCode;
          const faculty = await this.facultyModel
            .findOne({ 'majors.code': targetMajorCode })
            .session(session)
            .lean()
            .exec();
          const major = faculty
            ? flattenFacultyMajors([faculty]).find(
                (item) => item.code === targetMajorCode && item.isActive,
              )
            : undefined;
          if (!major || major.facultyCode !== targetFacultyCode) {
            throw new ConflictException('Khoa hoặc ngành đã thay đổi. Vui lòng tải lại.');
          }
        }
        const enrolledStudentCount = this.programEnrollmentModel
          ? await this.programEnrollmentModel
              .countDocuments({ programId: id, classId: { $ne: null } })
              .session(session)
              .exec()
          : 0;

        if (
          enrolledStudentCount > 0 &&
          ['code', 'entryCohortCode', 'facultyCode', 'majorCode'].some(
            (field) =>
              input[field as keyof UpdateProgramDetailsInput] !== undefined &&
              input[field as keyof UpdateProgramDetailsInput] !==
                before[field as keyof typeof before],
          )
        ) {
          throw new ConflictException(
            'Chương trình đã có sinh viên vào lớp. Không thể thay đổi các thông tin này.',
          );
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
        const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern;
        if (keyPattern?.majorCode === 1 && keyPattern.entryCohortCode === 1) {
          throw new ConflictException('Chương trình của ngành và khóa tuyển sinh này đã tồn tại.');
        }
        throw new ConflictException('Mã chương trình đã tồn tại.');
      }
      throw error;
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
        updated = await this.programModel.findOneAndUpdate(
          { _id: id },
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

  findActiveFaculties(codes?: string[]): Promise<FacultyDocument[]> {
    return this.facultyModel
      .find({
        isActive: true,
        ...(codes ? { code: { $in: codes } } : {}),
      })
      .sort({ name: 1 })
      .exec();
  }

  async findActiveMajors(facultyCodes?: string[]): Promise<MajorRecord[]> {
    const faculties = await this.facultyModel
      .find(facultyCodes ? { code: { $in: facultyCodes } } : {})
      .lean()
      .exec();
    return flattenFacultyMajors(faculties)
      .filter((major) => major.isActive)
      .sort((a, b) => a.facultyCode.localeCompare(b.facultyCode) || a.name.localeCompare(b.name));
  }

  async findActiveMajorInScope(
    code: string,
    scope?: { facultyCodes: string[]; majorCodes: string[] },
  ): Promise<MajorRecord | null> {
    const hasMajorScope = Boolean(scope?.majorCodes && scope.majorCodes.length > 0);
    const hasFacultyScope = Boolean(scope?.facultyCodes && scope.facultyCodes.length > 0);
    if (hasMajorScope && !scope!.majorCodes.includes(code)) {
      return null;
    }

    const faculty = await this.facultyModel
      .findOne({
        'majors.code': code,
        ...(hasFacultyScope ? { code: { $in: scope!.facultyCodes } } : {}),
      })
      .lean()
      .exec();
    if (!faculty) {
      return null;
    }
    return (
      flattenFacultyMajors([faculty]).find((major) => major.code === code && major.isActive) ?? null
    );
  }

  findPrograms(filter: ProgramScopeFilter): Promise<ProgramDocument[]> {
    return this.programModel
      .find(filter as never)
      .sort({ createdAt: -1 })
      .exec();
  }

  findProgramsWithPagination(
    filter: ProgramScopeFilter,
    skip: number,
    limit: number,
  ): Promise<ProgramDocument[]> {
    return this.programModel
      .find(filter as never)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .exec();
  }

  countPrograms(filter: ProgramScopeFilter): Promise<number> {
    return this.programModel.countDocuments(filter as never).exec();
  }

  async findClassCapacitiesByProgramIds(
    programIds: string[],
  ): Promise<Array<{ _id: string; capacities: Array<number | null> }>> {
    if (!programIds.length) {
      return [];
    }
    const programs = await this.programModel
      .find({ _id: { $in: programIds } })
      .select('_id classes')
      .lean()
      .exec();
    return programs.map((program) => ({
      _id: String(program._id),
      capacities: getProgramClasses(program).map((cls) => cls.capacity ?? null),
    }));
  }

  async createProgram(input: CreateProgramPersistenceInput): Promise<{
    program: ProgramDocument;
  }> {
    const session = await this.connection.startSession();
    let createdProgram: ProgramDocument | undefined;

    try {
      await session.withTransaction(async () => {
        const now = new Date();
        const [program] = await this.programModel.create(
          [
            {
              classes: input.initialClasses.map((programClass) => ({
                _id: uuidv7(),
                announcedAt: null,
                capacity: programClass.capacity,
                code: programClass.code,
                createdAt: now,
                isAnnounced: false,
                name: programClass.name,
                updatedAt: now,
              })),
              code: input.code,
              createdByUserId: input.actorUserId,
              description: input.description,
              entryCohortCode: input.entryCohortCode,
              entryYear: input.entryYear,
              facultyCode: input.facultyCode,
              majorCode: input.majorCode,
              name: input.name,
              status: input.status ?? 'ACTIVE',
            },
          ],
          { session },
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
              },
              entityId: program._id.toString(),
              entityType: 'PROGRAM',
              reason: input.adminReason,
            },
          ],
          { session },
        );

        createdProgram = program;
      });
    } finally {
      await session.endSession();
    }

    if (!createdProgram) {
      throw new Error('Program transaction completed without a result.');
    }

    return { program: createdProgram };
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
