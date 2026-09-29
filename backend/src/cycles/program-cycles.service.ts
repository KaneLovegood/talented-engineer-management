import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { AchievementsService } from '../achievements/achievements.service';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../achievements/schemas/achievement-file.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../achievements/schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../achievements/schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../achievements/schemas/student-achievement.schema';
import type { AuthUser, RoleCode } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import {
  type EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { ProgramsService } from '../programs/programs.service';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../scoring/schemas/scoring-criteria.schema';
import {
  PublicationScope,
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-set-version.schema';
import { canTransition, type CycleStatus, cycleTransitionErrorMessage } from './cycle-status';
import {
  approvedResultForCycleType,
  isRosterCycleType,
  type ManagedCycleType,
  rejectedResultForCycleType,
  UNDECIDED_APPLICATION_STATUSES,
} from './cycle-type';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from './default-application-template';
import type { CreateCycleDto } from './dto/create-cycle.dto';
import type { CycleCreationOptionsQueryDto } from './dto/cycle-creation-options-query.dto';
import type { ListCyclesQueryDto } from './dto/list-cycles-query.dto';
import type {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from './dto/record-paper-application.dto';
import type { UpdateCycleDto } from './dto/update-cycle.dto';

const CYCLE_MANAGER_ROLES: readonly RoleCode[] = [
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
  'SYSTEM_ADMINISTRATOR',
];

/** Statuses where a PROMOTION/COMPLETION cycle owns its program's roster lock. */
const ROSTER_LOCK_STATUSES: readonly CycleStatus[] = ['IN_PROGRESS'];

@Injectable()
export class ProgramCyclesService {
  private readonly logger = new Logger(ProgramCyclesService.name);

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    private readonly programsService: ProgramsService,
    private readonly achievementsService: AchievementsService,
    private readonly enrollmentsService: EnrollmentsService,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionHistoryModel: Model<EnrollmentProgressionHistoryDocument>,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getCreationOptions(user: AuthUser, query: CycleCreationOptionsQueryDto = {}) {
    const type = query.type ?? 'ADMISSION';
    const scopeFilter = this.programsService.buildScopeFilter(user);
    const programs = await this.programModel
      .find(query.programId ? { ...scopeFilter, _id: query.programId } : scopeFilter)
      .sort({ name: 1 })
      .lean()
      .exec();
    if (!programs.length) {
      return [];
    }

    const currentYear = new Date().getFullYear();
    const academicYear = query.academicYear ?? `${currentYear}-${currentYear + 1}`;
    const programIds = programs.map((program) => program._id);
    const cycles = await this.cycleModel
      .find({ academicYear, programId: { $in: programIds }, type })
      .select({ programId: 1, roundNumber: 1 })
      .lean()
      .exec();
    const highestRoundByProgramId = new Map<string, number>();
    for (const cycle of cycles) {
      highestRoundByProgramId.set(
        cycle.programId,
        Math.max(highestRoundByProgramId.get(cycle.programId) ?? 0, cycle.roundNumber ?? 1),
      );
    }

    const classCapacities = await this.connection
      .collection('program_classes')
      .aggregate([
        { $match: { programId: { $in: programIds } } },
        { $group: { _id: '$programId', capacities: { $push: { $ifNull: ['$capacity', null] } } } },
      ])
      .toArray();
    const classCapacitiesByProgramId = new Map(
      classCapacities.map((item) => [item._id.toString(), item.capacities as Array<number | null>]),
    );

    return Promise.all(
      programs.map(async (program) => {
        const targetStudentCount = (
          classCapacitiesByProgramId.get(program._id.toString()) ?? []
        ).reduce<number>((total, capacity) => total + (capacity ?? 0), 0);

        return {
          entryCohortCode: program.entryCohortCode,
          id: program._id,
          name: program.name,
          nextRoundNumber: (highestRoundByProgramId.get(program._id) ?? 0) + 1,
          targetStudentCount,
          scoringRuleSetVersions: await this.findSelectableCriteriaVersions(program, type),
        };
      }),
    );
  }

  /**
   * Students the roster of a PROMOTION/COMPLETION cycle would be built from.
   * The list is a preview only: it is frozen into applications when the cycle
   * is opened for the first time.
   */
  async getRosterPreview(user: AuthUser, programId: string) {
    const program = await this.programModel.findById(programId).lean().exec();
    if (!program || !this.canManageProgram(user, program as ProgramDocument)) {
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

  async listCycles(user: AuthUser, query: ListCyclesQueryDto) {
    const filter: Record<string, unknown> = {};
    if (this.canManageCycles(user)) {
      const programs = await this.programModel
        .find(this.programsService.buildScopeFilter(user))
        .select({ _id: 1 })
        .lean()
        .exec();
      filter.programId = { $in: programs.map((program) => program._id) };
      if (query.programId) {
        if (!programs.some((program) => program._id === query.programId)) {
          return query.page
            ? {
                items: [],
                pagination: {
                  hasNextPage: false,
                  hasPreviousPage: false,
                  limit: query.limit ?? 20,
                  page: 1,
                  total: 0,
                  totalPages: 1,
                },
              }
            : [];
        }
        filter.programId = query.programId;
      }
      if (query.status) {
        filter.status = query.status;
      }
      if (query.type) {
        filter.type = query.type;
      }
    } else {
      filter.status = 'IN_PROGRESS';
      if (query.type) {
        filter.type = query.type;
      }
      if (
        user.roleCodes.some(
          (role) =>
            role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
        )
      ) {
        const programs = await this.programModel
          .find({ facultyCode: { $in: user.facultyCodes } })
          .select({ _id: 1 })
          .lean()
          .exec();
        filter.programId = { $in: programs.map((program) => program._id) };
      }
    }

    if (query.q?.trim()) {
      const escaped = query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
      const matchedPrograms = await this.programModel
        .find({ $or: [{ name: searchRegex }, { code: searchRegex }] })
        .select({ _id: 1 })
        .lean()
        .exec();
      const matchedProgramIds = matchedPrograms.map((p) => p._id);

      const orClauses: Array<Record<string, unknown>> = [
        { name: searchRegex },
        { academicYear: searchRegex },
      ];
      if (matchedProgramIds.length > 0) {
        orClauses.push({ programId: { $in: matchedProgramIds } });
      }
      filter.$or = orClauses;
    }

    if (query.page) {
      const page = Math.max(1, Number(query.page) || 1);
      const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
      const skip = (page - 1) * limit;

      const [total, cycles] = await Promise.all([
        this.cycleModel.countDocuments(filter).exec(),
        this.cycleModel
          .find(filter)
          .sort({ applicationStartAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
      ]);

      const totalPages = Math.ceil(total / limit) || 1;

      return {
        items: cycles.map((cycle) => this.mapCycle(cycle)),
        pagination: {
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
          limit,
          page,
          total,
          totalPages,
        },
      };
    }

    const cycles = await this.cycleModel
      .find(filter)
      .sort({ applicationStartAt: -1 })
      .lean()
      .exec();
    return cycles.map((cycle) => this.mapCycle(cycle));
  }

  async getCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.requireCycleInReadScope(user, cycleId);
    let scoringRuleSetId: string | null = null;
    let scoringRuleSetName: string | null = null;
    let scoringRuleSetVersionNumber: number | null = null;
    let criterionCount: number | null = null;

    if (cycle.scoringRuleSetVersionId) {
      const version = await this.ruleSetVersionModel
        .findById(cycle.scoringRuleSetVersionId)
        .lean()
        .exec();
      if (version) {
        scoringRuleSetId = version.scoringRuleSetId;
        scoringRuleSetVersionNumber = version.versionNumber;
        const ruleSet = await this.ruleSetModel
          .findById(version.scoringRuleSetId)
          .select({ name: 1 })
          .lean()
          .exec();
        if (ruleSet) {
          scoringRuleSetName = ruleSet.name;
        }
        criterionCount = await this.criterionModel.countDocuments({
          scoringRuleSetVersionId: version._id,
        });
      }
    }

    return {
      ...this.mapCycle(cycle),
      criterionCount,
      scoringRuleSetId,
      scoringRuleSetName,
      scoringRuleSetVersionNumber,
    };
  }

  async createCycle(user: AuthUser, dto: CreateCycleDto) {
    const program = await this.requireManagedActiveProgram(user, dto.programId);
    const type = dto.type ?? 'ADMISSION';
    await this.assertSelectableCriteria(program, dto.scoringRuleSetVersionId, type);
    this.assertSchedule(dto);
    const session = await this.connection.startSession();
    let created: EvaluationCycleDocument | undefined;
    try {
      await session.withTransaction(async () => {
        const latest = await this.cycleModel
          .findOne({ programId: program._id, academicYear: dto.academicYear, type })
          .sort({ roundNumber: -1 })
          .session(session)
          .exec();
        const [cycle] = await this.cycleModel.create(
          [
            {
              _id: uuidv7(),
              allowPaperSubmission: dto.allowPaperSubmission ?? true,
              applicationEndAt: new Date(dto.applicationEndAt),
              applicationStartAt: new Date(dto.applicationStartAt),
              academicYear: dto.academicYear,
              createdByUserId: user.id,
              description: dto.description?.trim() || null,
              eligibleUniversityYear:
                type === 'ADMISSION' ? (dto.eligibleUniversityYear ?? null) : null,
              minimumRequiredScore: dto.minimumRequiredScore ?? null,
              name: dto.name.trim(),
              programId: program._id,
              quota: dto.quota ?? null,
              reviewEndAt: new Date(dto.reviewEndAt ?? dto.applicationEndAt),
              reviewStartAt: new Date(dto.reviewStartAt ?? dto.applicationStartAt),
              roundNumber: (latest?.roundNumber ?? 0) + 1,
              scoringRuleSetVersionId: dto.scoringRuleSetVersionId,
              applicationFormTemplate: DEFAULT_KSTN_TEMPLATE_CONFIG,
              rosterLockKey: null,
              status: 'DRAFT',
              type,
            },
          ],
          { session },
        );
        await this.createAudit(
          user,
          'CREATE',
          cycle._id,
          null,
          this.mapCycle(cycle),
          null,
          session,
        );
        created = cycle;
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Đợt xét duyệt cùng số đợt đã tồn tại.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return this.mapCycle(created!);
  }

  async updateCycle(user: AuthUser, cycleId: string, dto: UpdateCycleDto) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    const requestedStatus = dto.status;
    const isReplacingCriteria =
      Boolean(dto.scoringRuleSetVersionId) &&
      dto.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId;
    if (isReplacingCriteria && cycle.status !== 'DRAFT') {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_LOCKED',
        message:
          'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Hãy dừng đợt và tạo lại với bộ tiêu chí mới.',
      });
    }
    if (cycle.status === 'PUBLISHED') {
      throw new ConflictException('Không thể chỉnh sửa đợt đã công bố.');
    }
    if (dto.programId && dto.programId !== cycle.programId) {
      throw new BadRequestException('Không thể đổi chương trình của đợt xét duyệt.');
    }
    if (dto.type && dto.type !== cycle.type) {
      throw new BadRequestException('Không thể đổi loại của đợt xét duyệt.');
    }
    if (isReplacingCriteria) {
      if (dto.currentScoringRuleSetVersionId !== cycle.scoringRuleSetVersionId) {
        throw new ConflictException({
          code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
          message: 'Bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
        });
      }
      if (!dto.replacementReason?.trim()) {
        throw new BadRequestException('Phải nhập lý do thay bộ tiêu chí.');
      }
      const program = await this.programModel.findById(cycle.programId).lean().exec();
      if (!program) {
        throw new NotFoundException('Không tìm thấy chương trình của đợt xét duyệt.');
      }
      await this.assertSelectableCriteria(
        program,
        dto.scoringRuleSetVersionId!,
        cycle.type as ManagedCycleType,
      );
    }
    const update = this.cycleUpdate(dto);
    delete update.programId;
    delete update.type;
    if (
      cycle.status === 'IN_PROGRESS' &&
      Object.keys(update).some((key) => key !== 'description')
    ) {
      throw new ConflictException('Đợt đang diễn ra chỉ có thể sửa mô tả.');
    }
    if (cycle.type !== 'ADMISSION') {
      delete update.eligibleUniversityYear;
    }
    const session = await this.connection.startSession();
    let updated: EvaluationCycleDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const currentCycle = await this.cycleModel.findById(cycleId).session(session).exec();
        if (!currentCycle) {
          throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
        }
        if (dto.programId && dto.programId !== currentCycle.programId) {
          throw new BadRequestException('Không thể đổi chương trình của đợt xét duyệt.');
        }
        if (dto.type && dto.type !== currentCycle.type) {
          throw new BadRequestException('Không thể đổi loại của đợt xét duyệt.');
        }
        if (isReplacingCriteria && currentCycle.status !== 'DRAFT') {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_LOCKED',
            message:
              'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Hãy dừng đợt và tạo lại với bộ tiêu chí mới.',
          });
        }
        if (currentCycle.status !== cycle.status) {
          throw new ConflictException({
            code: 'CYCLE_STATUS_CONFLICT',
            currentStatus: currentCycle.status,
            message: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
          });
        }
        if (
          currentCycle.status === 'IN_PROGRESS' &&
          Object.keys(update).some((key) => key !== 'description')
        ) {
          throw new ConflictException('Đợt đang diễn ra chỉ có thể sửa mô tả.');
        }
        if (
          isReplacingCriteria &&
          currentCycle.scoringRuleSetVersionId !== dto.currentScoringRuleSetVersionId
        ) {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
            message: 'Trạng thái hoặc bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
          });
        }
        if (isReplacingCriteria) {
          const program = await this.programModel
            .findById(currentCycle.programId)
            .session(session)
            .lean()
            .exec();
          if (!program) {
            throw new NotFoundException('Không tìm thấy chương trình của đợt xét duyệt.');
          }
          await this.assertSelectableCriteria(
            program,
            dto.scoringRuleSetVersionId!,
            currentCycle.type as ManagedCycleType,
            session,
          );
        }

        this.assertSchedule({ ...currentCycle.toObject(), ...dto });

        updated = currentCycle;
        if (Object.keys(update).length > 0 || isReplacingCriteria) {
          const cycleUpdate: Record<string, unknown> = { $set: update };
          if (isReplacingCriteria) {
            cycleUpdate.$push = {
              scoringRuleSetVersionHistory: {
                versionId: currentCycle.scoringRuleSetVersionId,
                replacedAt: new Date(),
                replacedByUserId: user.id,
                reason: dto.replacementReason!.trim(),
              },
            };
          }
          updated = await this.cycleModel.findOneAndUpdate(
            { _id: cycleId, status: currentCycle.status },
            cycleUpdate,
            { returnDocument: 'after', session },
          );
          if (!updated) {
            throw new ConflictException({
              code: 'CYCLE_STATUS_CONFLICT',
              message: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
            });
          }
        }
        if (requestedStatus && requestedStatus !== currentCycle.status) {
          updated = await this.applyStatusTransition(user, updated!, requestedStatus, session);
        }
        await this.createAudit(
          user,
          isReplacingCriteria ? 'REPLACE_SCORING_VERSION' : 'UPDATE',
          cycleId,
          this.mapCycle(cycle),
          this.mapCycle(updated!),
          isReplacingCriteria ? dto.replacementReason!.trim() : null,
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException({
          code: 'PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE',
          message:
            'Chương trình đã có một đợt xét lên lớp hoặc hoàn thành đang hoạt động. Hãy kết thúc đợt đó trước.',
        });
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return this.mapCycle(updated!);
  }

  async updateStatus(user: AuthUser, cycleId: string, status: CycleStatus) {
    const cycle = await this.requireManagedCycle(user, cycleId);

    const session = await this.connection.startSession();
    let updated: EvaluationCycleDocument | null = null;
    try {
      await session.withTransaction(async () => {
        // Re-read under the transaction so a concurrent decision cannot slip in
        // between the permission checks above and the status change below.
        const currentCycle = await this.cycleModel.findById(cycleId).session(session).exec();
        if (!currentCycle) {
          throw new NotFoundException('Không tìm thấy đợt xét duyệt.');
        }
        if (currentCycle.status !== cycle.status) {
          throw new ConflictException({
            code: 'CYCLE_STATUS_CONFLICT',
            currentStatus: currentCycle.status,
            message: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
          });
        }
        updated = await this.applyStatusTransition(user, currentCycle, status, session);
        await this.createAudit(
          user,
          'UPDATE_STATUS',
          cycleId,
          this.mapCycle(cycle),
          this.mapCycle(updated),
          null,
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException({
          code: 'PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE',
          message:
            'Chương trình đã có một đợt xét lên lớp hoặc hoàn thành đang hoạt động. Hãy kết thúc đợt đó trước.',
        });
      }
      throw error;
    } finally {
      await session.endSession();
    }
    if (status === 'PUBLISHED') {
      this.notificationsService.notifyCycleOpened(updated!._id).catch((error) => {
        this.logger.error(
          `Failed to send cycle-opened notifications for cycle ${updated!._id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }
    return this.mapCycle(updated!);
  }

  private async applyStatusTransition(
    user: AuthUser,
    currentCycle: EvaluationCycleDocument,
    status: CycleStatus,
    session: ClientSession,
  ) {
    if (!canTransition(currentCycle.status, status)) {
      throw new BadRequestException(cycleTransitionErrorMessage(currentCycle.status, status));
    }
    if (status === 'IN_PROGRESS') {
      await this.assertProgramHasAssignedStaff(currentCycle.programId, session);
    }
    if (
      status === 'PUBLISHED' &&
      !user.roleCodes.includes('MAJOR_HEAD') &&
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
    ) {
      throw new ForbiddenException(
        'Only the Major Head or Administrator can finalize or publish cycle results.',
      );
    }
    if (status === 'IN_PROGRESS' && isRosterCycleType(currentCycle.type)) {
      await this.ensureMandatoryRoster(currentCycle, session);
    }
    if (status === 'PUBLISHED') {
      await this.finalizeCycleOutcomes(currentCycle, session);
      await this.publishCycleOutcomes(currentCycle, user, session);
    }
    const updated = await this.cycleModel.findOneAndUpdate(
      { _id: currentCycle._id, status: currentCycle.status },
      {
        $set: {
          publishedAt: status === 'PUBLISHED' ? new Date() : null,
          rosterLockKey: this.resolveRosterLockKey(currentCycle, status),
          status,
        },
      },
      { returnDocument: 'after', session },
    );
    if (!updated) {
      throw new ConflictException({
        code: 'CYCLE_STATUS_CONFLICT',
        message: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
      });
    }
    return updated;
  }

  /**
   * PROMOTION/COMPLETION cycles hold their program's roster lock while they run,
   * so only one of them can be active per program at a time.
   */
  private resolveRosterLockKey(cycle: EvaluationCycleDocument, status: CycleStatus): string | null {
    if (!isRosterCycleType(cycle.type)) {
      return null;
    }
    return ROSTER_LOCK_STATUSES.includes(status) ? cycle.programId : null;
  }

  /**
   * Freezes the mandatory roster of a PROMOTION/COMPLETION cycle the first time
   * it opens: one application per ACTIVE enrollment. Re-opening keeps the list
   * that was captured, so students enrolled afterwards are not added.
   */
  private async ensureMandatoryRoster(cycle: EvaluationCycleDocument, session: ClientSession) {
    const existingCount = await this.applicationModel
      .countDocuments({ evaluationCycleId: cycle._id })
      .session(session)
      .exec();
    if (existingCount > 0) {
      return existingCount;
    }
    const enrollments = await this.enrollmentModel
      .find({ programId: cycle.programId, status: 'ACTIVE' })
      .session(session)
      .lean()
      .exec();
    if (!enrollments.length) {
      throw new ConflictException({
        code: 'CYCLE_ROSTER_EMPTY',
        message: 'Chương trình chưa có sinh viên đang học để lập danh sách xét duyệt bắt buộc.',
      });
    }
    await this.applicationModel.insertMany(
      enrollments.map((enrollment) => ({
        _id: uuidv7(),
        enrollmentId: enrollment._id,
        evaluationCycleId: cycle._id,
        result: 'PENDING',
        scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
        status: 'AWAITING_SUBMISSION',
        studentId: enrollment.studentId,
        submissionMethod: 'ONLINE',
      })),
      { ordered: true, session },
    );
    return enrollments.length;
  }

  async deleteCycle(user: AuthUser, cycleId: string, adminReason?: string) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    if (!user.roleCodes.some((role) => role === 'MAJOR_HEAD' || role === 'SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Bạn không có quyền xóa đợt xét tuyển này.');
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && !adminReason?.trim()) {
      throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
    }
    const session = await this.connection.startSession();
    let paperFormFileIds: string[] = [];
    try {
      await session.withTransaction(async () => {
        const currentCycle = await this.cycleModel.findById(cycleId).session(session).exec();
        if (!currentCycle) {
          throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
        }
        const [enrollmentCount, progressionCount] = await Promise.all([
          this.enrollmentModel.countDocuments({ entryCycleId: cycleId }).session(session).exec(),
          this.progressionHistoryModel
            .countDocuments({ evaluationCycleId: cycleId })
            .session(session)
            .exec(),
        ]);
        const applications = await this.applicationModel
          .find({ evaluationCycleId: cycleId })
          .select({ _id: 1, paperFormFileId: 1 })
          .session(session)
          .lean()
          .exec();
        if (
          currentCycle.status === 'PUBLISHED' ||
          applications.length ||
          enrollmentCount ||
          progressionCount
        ) {
          throw new ConflictException({
            applicationCount: applications.length,
            code: 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE',
            programId: currentCycle.programId,
            message:
              'Đợt đã phát sinh lịch sử và không thể xóa riêng. Muốn xóa lịch sử này cần xóa chương trình chứa đợt.',
            status: currentCycle.status,
          });
        }
        const applicationIds = applications.map((application) => application._id);
        paperFormFileIds = applications.flatMap((application) =>
          application.paperFormFileId ? [application.paperFormFileId] : [],
        );
        await this.applicationAchievementModel.deleteMany(
          { applicationId: { $in: applicationIds } },
          { session },
        );
        await this.applicationModel.deleteMany({ evaluationCycleId: cycleId }, { session });
        await this.cycleModel.findByIdAndDelete(cycleId, { session });
        await this.createAudit(
          user,
          'DELETE',
          cycleId,
          this.mapCycle(currentCycle),
          null,
          adminReason?.trim() || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    await this.achievementsService.removeUnreferencedFiles(paperFormFileIds);
    return null;
  }

  async listApplications(user: AuthUser, cycleId: string) {
    await this.requireCycleInReadScope(user, cycleId);
    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return applications.map((application) => ({
      decisionReason: application.decisionReason ?? null,
      enrollmentId: application.enrollmentId ?? null,
      id: application._id,
      paperReceivedAt: application.paperReceivedAt?.toISOString() ?? null,
      requiresCriteriaResubmission: application.requiresCriteriaResubmission === true,
      result: application.result,
      status: application.status,
      studentId: application.studentId,
      submissionMethod: application.submissionMethod,
      submittedAt: application.submittedAt?.toISOString() ?? null,
    }));
  }

  async recordPaperApplication(user: AuthUser, cycleId: string, dto: RecordPaperApplicationDto) {
    const cycle = await this.requirePaperCycle(user, cycleId);
    if (!cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const studentRecord = await this.authUserModel
      .findOne({
        institutionalCode: dto.studentCode.trim().toLowerCase(),
        role: 'STUDENT',
        status: 'ACTIVE',
      })
      .lean()
      .exec();
    if (!studentRecord) {
      throw new NotFoundException('Không tìm thấy sinh viên.');
    }
    const student = this.toAuthUser(studentRecord);
    await this.achievementsService.loadCycleForStudent(student, cycleId);
    if (dto.paperFormAttachmentId) {
      await this.requireAttachment(dto.paperFormAttachmentId);
    }

    const existingApplication = await this.applicationModel
      .findOne({ evaluationCycleId: cycleId, studentId: student.id })
      .select({ _id: 1 })
      .lean()
      .exec();
    if (isRosterCycleType(cycle.type) && !existingApplication) {
      throw new NotFoundException({
        code: 'CYCLE_NOT_IN_ROSTER',
        message: 'Sinh viên không thuộc danh sách xét duyệt của đợt này.',
      });
    }

    const session = await this.connection.startSession();
    let applicationId = '';
    try {
      await session.withTransaction(async () => {
        applicationId = existingApplication?._id ?? uuidv7();
        const selections = dto.selections ?? [];
        await this.assertPaperSelections(student.id, cycle, selections, session);
        const paperFields = {
          applicationForm: { ...dto.applicationForm },
          paperFormFileId: dto.paperFormAttachmentId ?? null,
          paperReceivedAt: new Date(),
          recordedByUserId: user.id,
          requiresCriteriaResubmission: false,
          scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
          status: 'SUBMITTED' as const,
          studentProfileSnapshot: { ...dto.applicationForm },
          submissionMethod: 'PAPER' as const,
          submittedAt: new Date(),
        };
        if (existingApplication) {
          await this.applicationModel.updateOne(
            { _id: applicationId },
            { $set: paperFields },
            { session },
          );
          await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
        } else {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                evaluationCycleId: cycleId,
                studentId: student.id,
                ...paperFields,
              },
            ],
            { session },
          );
        }
        await this.createPaperSelectionSnapshots(applicationId, student.id, selections, session);
        await this.createAudit(
          user,
          'RECORD_PAPER_APPLICATION',
          applicationId,
          null,
          null,
          dto.note ?? null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.applicationModel.findById(applicationId).lean().exec();
  }

  async confirmPaper(
    user: AuthUser,
    cycleId: string,
    applicationId: string,
    dto: ConfirmPaperApplicationDto,
  ) {
    const cycle = await this.requirePaperCycle(user, cycleId);
    if (!cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const application = await this.applicationModel
      .findOne({ _id: applicationId, evaluationCycleId: cycleId, submissionMethod: 'PAPER' })
      .exec();
    if (!application) {
      throw new NotFoundException('Không tìm thấy hồ sơ giấy.');
    }
    if (dto.paperFormAttachmentId) {
      await this.requireAttachment(dto.paperFormAttachmentId);
    }
    const isResubmission = application.requiresCriteriaResubmission === true;
    if (isResubmission && (!dto.applicationForm || !dto.selections)) {
      throw new BadRequestException(
        'Hồ sơ giấy cần cập nhật biểu mẫu và tiêu chí trước khi nộp lại.',
      );
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (isResubmission) {
          await this.assertPaperSelections(application.studentId, cycle, dto.selections!, session);
          await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
          await this.createPaperSelectionSnapshots(
            applicationId,
            application.studentId,
            dto.selections!,
            session,
          );
        }
        await this.applicationModel.updateOne(
          { _id: applicationId },
          {
            $set: {
              paperFormFileId: dto.paperFormAttachmentId ?? application.paperFormFileId,
              paperReceivedAt: new Date(),
              ...(isResubmission
                ? {
                    applicationForm: { ...dto.applicationForm! },
                    requiresCriteriaResubmission: false,
                    scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
                    status: 'SUBMITTED',
                    studentProfileSnapshot: { ...dto.applicationForm! },
                    submittedAt: new Date(),
                  }
                : {}),
            },
          },
          { session },
        );
        await this.createAudit(
          user,
          'CONFIRM_PAPER_APPLICATION',
          applicationId,
          isResubmission ? application.toObject() : null,
          isResubmission ? { status: 'SUBMITTED' } : null,
          dto.note ?? null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.applicationModel.findById(applicationId).lean().exec();
  }

  private async requireManagedActiveProgram(user: AuthUser, programId: string) {
    const program = await this.programModel.findById(programId).exec();
    if (!program || !this.canManageProgram(user, program)) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    if (program.status !== 'ACTIVE' || program.archivedAt) {
      throw new ConflictException('Chương trình phải ở trạng thái hoạt động để mở đợt xét tuyển.');
    }
    return program;
  }

  private async requireManagedCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    if (!program || !this.canManageProgram(user, program)) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    return cycle;
  }

  private async requirePaperCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    const hasPaperAccess =
      program &&
      (this.canManageProgram(user, program) ||
        user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
        (user.roleCodes.includes('FACULTY_ADMINISTRATOR') &&
          user.facultyCodes.includes(program.facultyCode)));
    if (!hasPaperAccess) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    return cycle;
  }

  private async requireCycleInReadScope(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    if (!program) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (this.canManageCycles(user)) {
      if (!this.canManageProgram(user, program)) {
        throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
      }
      return cycle;
    }
    if (user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')) {
      return cycle;
    }
    if (
      !user.facultyCodes.includes(program.facultyCode) ||
      !user.roleCodes.some(
        (role) => role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
      )
    ) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    return cycle;
  }

  private canManageCycles(user: AuthUser): boolean {
    return user.roleCodes.some((role) => CYCLE_MANAGER_ROLES.includes(role));
  }

  private canManageProgram(user: AuthUser, program: ProgramDocument): boolean {
    return (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
      (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') && user.programIds.includes(program._id))
    );
  }

  /**
   * Rule sets a program may pick from for a given cycle type: published,
   * available, non-empty, matching the cycle type and inside the program's
   * cohort and publication scope. The same filter backs listing and validation.
   */
  private async buildCriteriaScopeFilter(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
  ): Promise<Record<string, unknown>> {
    const faculty = await this.facultyModel
      .findOne({ code: program.facultyCode })
      .select({ code: 1, name: 1 })
      .lean()
      .exec();
    const departmentNames = [faculty?.name, program.facultyCode].filter((value): value is string =>
      Boolean(value),
    );
    return {
      deletedAt: null,
      isActive: { $ne: false },
      isSystemTemplate: { $ne: true },
      entryCohortCode: program.entryCohortCode,
      $or: [
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        { majorCode: program.majorCode, publicationScope: PublicationScope.SECTOR },
        {
          managingDepartment: { $in: departmentNames },
          publicationScope: PublicationScope.DEPARTMENT,
        },
      ],
    };
  }

  private async findSelectableCriteriaVersions(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
    type: ManagedCycleType,
  ) {
    const ruleSets = await this.ruleSetModel
      .find({ ...(await this.buildCriteriaScopeFilter(program)), templateKind: type })
      .select({ _id: 1, majorCode: 1, managingDepartment: 1, name: 1, publicationScope: 1 })
      .sort({ name: 1 })
      .lean()
      .exec();
    if (!ruleSets.length) {
      return [];
    }
    const versions = await this.ruleSetVersionModel
      .find({
        isActive: { $ne: false },
        scoringRuleSetId: { $in: ruleSets.map((ruleSet) => ruleSet._id) },
        status: 'PUBLISHED',
      })
      .sort({ publishedAt: -1, versionNumber: -1 })
      .lean()
      .exec();
    if (!versions.length) {
      return [];
    }
    const criterionCounts = await this.criterionModel.aggregate<{ _id: string; count: number }>([
      { $match: { scoringRuleSetVersionId: { $in: versions.map((version) => version._id) } } },
      { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
    ]);
    const criterionCountByVersionId = new Map(
      criterionCounts.map((item) => [item._id, item.count]),
    );
    const ruleSetById = new Map(ruleSets.map((ruleSet) => [ruleSet._id, ruleSet]));
    return versions.flatMap((version) => {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      const criterionCount = criterionCountByVersionId.get(version._id) ?? 0;
      if (!ruleSet || criterionCount === 0) {
        return [];
      }
      return [
        {
          criterionCount,
          id: version._id,
          majorCode: ruleSet.majorCode ?? null,
          managingDepartment: ruleSet.managingDepartment ?? null,
          name: ruleSet.name,
          publicationScope: ruleSet.publicationScope ?? null,
          scoringRuleSetId: ruleSet._id,
          templateKind: type,
          versionNumber: version.versionNumber,
        },
      ];
    });
  }

  private async assertSelectableCriteria(
    program: Pick<ProgramDocument, 'entryCohortCode' | 'facultyCode' | 'majorCode'>,
    versionId: string,
    type: ManagedCycleType,
    session?: ClientSession,
  ) {
    const version = await this.ruleSetVersionModel
      .findById(versionId)
      .session(session ?? null)
      .lean()
      .exec();
    if (!version || version.status !== 'PUBLISHED' || version.isActive === false) {
      throw new BadRequestException({
        code: 'CYCLE_CRITERIA_NOT_PUBLISHED',
        message: 'Phiên bản bộ tiêu chí phải ở trạng thái đã công bố và còn khả dụng.',
      });
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ ...(await this.buildCriteriaScopeFilter(program)), _id: version.scoringRuleSetId })
      .session(session ?? null)
      .lean()
      .exec();
    if (!ruleSet) {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_OUT_OF_SCOPE',
        message:
          'Bộ tiêu chí không thuộc khóa tuyển sinh hoặc phạm vi áp dụng của chương trình này.',
      });
    }
    if (ruleSet.templateKind !== type) {
      throw new BadRequestException({
        code: 'CYCLE_CRITERIA_KIND_MISMATCH',
        message: ruleSet.templateKind
          ? 'Bộ tiêu chí không đúng loại đợt xét duyệt.'
          : 'Bộ tiêu chí chưa được phân loại. Vui lòng phân loại hoặc chọn bộ khác.',
        templateKind: ruleSet.templateKind ?? null,
      });
    }
    const criterionCount = await this.criterionModel
      .countDocuments({ scoringRuleSetVersionId: versionId })
      .session(session ?? null)
      .exec();
    if (criterionCount === 0) {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_EMPTY',
        message: 'Phiên bản bộ tiêu chí chưa có tiêu chí nào.',
      });
    }
  }

  private assertSchedule(input: {
    applicationEndAt: Date | string;
    applicationStartAt: Date | string;
    quota?: number | null;
    reviewEndAt?: Date | string;
    reviewStartAt?: Date | string;
  }) {
    const applicationStartAt = new Date(input.applicationStartAt).getTime();
    const applicationEndAt = new Date(input.applicationEndAt).getTime();
    const reviewStartAt = input.reviewStartAt
      ? new Date(input.reviewStartAt).getTime()
      : applicationStartAt;
    const reviewEndAt = input.reviewEndAt
      ? new Date(input.reviewEndAt).getTime()
      : applicationEndAt;
    if (input.quota !== undefined && input.quota !== null && input.quota < 1) {
      throw new BadRequestException('Chỉ tiêu của đợt xét tuyển phải lớn hơn 0.');
    }
    if (applicationStartAt >= applicationEndAt || reviewStartAt > reviewEndAt) {
      throw new BadRequestException('Khung thời gian của đợt xét tuyển không hợp lệ.');
    }
  }

  private cycleUpdate(dto: UpdateCycleDto): Record<string, unknown> {
    const update: Record<string, unknown> = { ...dto };
    delete update.status;
    delete update.currentScoringRuleSetVersionId;
    delete update.replacementReason;
    for (const key of ['applicationStartAt', 'applicationEndAt', 'reviewStartAt', 'reviewEndAt']) {
      if (typeof update[key] === 'string') {
        update[key] = new Date(update[key] as string);
      }
    }
    if (typeof update.description === 'string') {
      update.description = update.description.trim() || null;
    }
    return update;
  }

  private async assertProgramHasAssignedStaff(programId: string, session?: ClientSession) {
    const program = await this.programModel
      .findById(programId)
      .session(session ?? null)
      .lean()
      .exec();
    const assigned = await this.authUserModel.exists({
      status: 'ACTIVE',
      $or: [
        { role: 'MAJOR_HEAD', majorCodes: program?.majorCode },
        { role: 'KSTN_PROGRAM_COORDINATOR', programIds: programId },
      ],
    });
    if (!assigned) {
      throw new ConflictException(
        'Chương trình chưa được phân công Chủ nhiệm ngành hoặc phụ trách KSTN.',
      );
    }
  }

  private async finalizeCycleOutcomes(cycle: EvaluationCycleDocument, session: ClientSession) {
    if (isRosterCycleType(cycle.type)) {
      // Every roster row must carry a reviewer conclusion; nothing is auto-failed.
      const pending = await this.applicationModel
        .find({
          evaluationCycleId: cycle._id,
          status: { $in: UNDECIDED_APPLICATION_STATUSES },
        })
        .select({ _id: 1, status: 1, studentId: 1 })
        .session(session)
        .lean()
        .exec();
      if (pending.length) {
        throw new ConflictException({
          code: 'CYCLE_PENDING_APPLICATIONS',
          message: 'Còn hồ sơ chưa có kết luận cuối cùng. Vui lòng xử lý trước khi chốt kết quả.',
          pendingApplications: pending.map((application) => ({
            applicationId: application._id,
            status: application.status,
            studentId: application.studentId,
          })),
          pendingCount: pending.length,
        });
      }
      return;
    }

    const pending = await this.applicationModel
      .countDocuments({
        evaluationCycleId: cycle._id,
        status: { $in: UNDECIDED_APPLICATION_STATUSES },
      })
      .session(session)
      .exec();
    if (pending) {
      throw new ConflictException({ code: 'CYCLE_PENDING_APPLICATIONS', pendingCount: pending });
    }
  }

  /** Counts shown before publishing so reviewers see the impact of the decision. */
  async getPublicationSummary(user: AuthUser, cycleId: string) {
    const cycle = await this.requireCycleInReadScope(user, cycleId);
    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId })
      .select({ result: 1, status: 1 })
      .lean()
      .exec();
    const approved = applications.filter((application) => application.status === 'APPROVED').length;
    const rejected = applications.filter((application) => application.status === 'REJECTED').length;
    const pending = applications.filter((application) =>
      UNDECIDED_APPLICATION_STATUSES.includes(application.status),
    ).length;
    return {
      admittedCount: cycle.type === 'ADMISSION' ? approved : 0,
      completedCount: cycle.type === 'COMPLETION' ? approved : 0,
      continuingCount: cycle.type === 'PROMOTION' ? approved : 0,
      notAdmittedCount: cycle.type === 'ADMISSION' ? rejected : 0,
      pendingCount: pending,
      removedCount: isRosterCycleType(cycle.type) ? rejected : 0,
      totalCount: applications.length,
      type: cycle.type,
    };
  }

  private async publishCycleOutcomes(
    cycle: EvaluationCycleDocument,
    user: AuthUser,
    session: ClientSession,
  ) {
    const program = await this.programModel
      .findById(cycle.programId)
      .lean()
      .session(session)
      .exec();
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình của đợt xét duyệt.');
    }
    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycle._id })
      .select('_id enrollmentId rank result studentId submittedAt')
      .session(session)
      .lean()
      .exec();
    const publishedAt = new Date();

    if (isRosterCycleType(cycle.type)) {
      await this.publishRosterOutcomes(cycle, applications, user, publishedAt, session);
    } else if (cycle.type === 'ADMISSION') {
      await this.publishAdmissionOutcomes(cycle, applications, user, publishedAt, session);
    }

    await this.applicationModel.updateMany(
      { evaluationCycleId: cycle._id },
      { $set: { publishedAt, status: 'PUBLISHED' } },
      { session },
    );
  }

  private async publishAdmissionOutcomes(
    cycle: EvaluationCycleDocument,
    applications: Array<{
      _id: string;
      rank?: number | null;
      result: string;
      studentId: string;
      submittedAt?: Date | null;
    }>,
    user: AuthUser,
    publishedAt: Date,
    session: ClientSession,
  ) {
    const ordered = [...applications].sort((left, right) => {
      const leftHasRank = typeof left.rank === 'number' && left.rank > 0;
      const rightHasRank = typeof right.rank === 'number' && right.rank > 0;
      if (leftHasRank !== rightHasRank) {
        return leftHasRank ? -1 : 1;
      }
      if (leftHasRank && left.rank !== right.rank) {
        return left.rank! - right.rank!;
      }
      const leftSubmittedAt = left.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const rightSubmittedAt = right.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      if (leftSubmittedAt !== rightSubmittedAt) {
        return leftSubmittedAt - rightSubmittedAt;
      }
      return left._id.localeCompare(right._id);
    });
    await this.enrollmentsService.applyAdmissionOutcomes(
      ordered
        .filter((application) => application.result === 'ADMITTED')
        .map((application) => ({
          cycleId: cycle._id,
          decidedByUserId: user.id,
          effectiveAt: publishedAt,
          programId: cycle.programId,
          result: 'ADMITTED' as const,
          studentId: application.studentId,
          type: 'ADMISSION' as const,
        })),
      session,
    );
  }

  /**
   * Applies the decisions of a PROMOTION/COMPLETION cycle to the exact
   * enrollments captured when the roster was frozen. Nothing changes the class
   * or the entry cohort; only the enrollment status moves.
   */
  private async publishRosterOutcomes(
    cycle: EvaluationCycleDocument,
    applications: Array<{
      _id: string;
      enrollmentId?: string | null;
      result: string;
      studentId: string;
    }>,
    user: AuthUser,
    publishedAt: Date,
    session: ClientSession,
  ) {
    const approvedResult = approvedResultForCycleType(cycle.type);
    const rejectedResult = rejectedResultForCycleType(cycle.type);
    const decided = applications.filter(
      (application) =>
        application.result === approvedResult || application.result === rejectedResult,
    );
    if (!decided.length) {
      return;
    }
    const enrollments = await this.enrollmentModel
      .find({
        _id: {
          $in: decided.flatMap((application) =>
            application.enrollmentId ? [application.enrollmentId] : [],
          ),
        },
      })
      .session(session)
      .lean()
      .exec();
    const enrollmentById = new Map(enrollments.map((enrollment) => [enrollment._id, enrollment]));
    const conflicts = decided.flatMap((application) => {
      const enrollment = application.enrollmentId
        ? enrollmentById.get(application.enrollmentId)
        : undefined;
      if (!enrollment) {
        return [
          {
            applicationId: application._id,
            reason: 'ENROLLMENT_NOT_FOUND',
            studentId: application.studentId,
          },
        ];
      }
      if (enrollment.status !== 'ACTIVE') {
        return [
          {
            applicationId: application._id,
            enrollmentStatus: enrollment.status,
            reason: 'ENROLLMENT_NOT_ACTIVE',
            studentId: application.studentId,
          },
        ];
      }
      return [];
    });
    if (conflicts.length) {
      throw new ConflictException({
        code: 'CYCLE_ENROLLMENT_CONFLICT',
        conflicts,
        message:
          'Một số sinh viên trong danh sách không còn ở trạng thái đang học. Không thể công bố kết quả.',
      });
    }

    for (const application of decided) {
      await this.enrollmentsService.applyRosterOutcome(
        {
          cycleId: cycle._id,
          decidedByUserId: user.id,
          effectiveAt: publishedAt,
          enrollmentId: application.enrollmentId!,
          result:
            application.result === approvedResult
              ? (approvedResult as 'PROMOTED' | 'COMPLETED')
              : 'REMOVED',
        },
        session,
      );
    }
  }

  private async assertPaperSelections(
    studentId: string,
    cycle: EvaluationCycleDocument,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ) {
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
      .select({ code: 1 })
      .session(session)
      .lean()
      .exec();
    const criterionCodes = new Set(criteria.map((criterion) => criterion.code));
    const achievementIds = [
      ...new Set(selections.flatMap((selection) => selection.achievementIds)),
    ];
    if (selections.some((selection) => !criterionCodes.has(selection.criterionCode))) {
      throw new BadRequestException('Có tiêu chí không thuộc đợt xét tuyển.');
    }
    const owned = await this.studentAchievementModel.countDocuments({
      _id: { $in: achievementIds },
      studentId,
      status: { $in: ['DRAFT', 'APPROVED', 'NEEDS_SUPPLEMENT'] },
    });
    if (owned !== achievementIds.length) {
      throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
    }
  }

  private async createPaperSelectionSnapshots(
    applicationId: string,
    studentId: string,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ) {
    const achievementIds = [
      ...new Set(selections.flatMap((selection) => selection.achievementIds)),
    ];
    if (!achievementIds.length) {
      return;
    }
    const achievements = await this.studentAchievementModel
      .find({ _id: { $in: achievementIds }, studentId })
      .session(session)
      .lean()
      .exec();
    const evidenceLinks = await this.achievementFileModel
      .find({ achievementId: { $in: achievementIds }, deletedAt: null })
      .session(session)
      .lean()
      .exec();
    const files = await this.fileModel
      .find({ _id: { $in: evidenceLinks.map((link) => link.fileId) }, deletedAt: null })
      .session(session)
      .lean()
      .exec();
    const filesByAchievement = new Map<string, Array<Record<string, unknown>>>();
    const fileById = new Map(files.map((file) => [file._id, file]));
    for (const link of evidenceLinks) {
      const file = fileById.get(link.fileId);
      if (!file) {
        continue;
      }
      const snapshots = filesByAchievement.get(link.achievementId) ?? [];
      snapshots.push({
        checksum: file.checksum,
        fileId: file._id,
        originalName: file.originalName,
      });
      filesByAchievement.set(link.achievementId, snapshots);
    }
    const achievementById = new Map(
      achievements.map((achievement) => [achievement._id, achievement]),
    );
    const rows = selections.flatMap((selection) =>
      selection.achievementIds.map((achievementId) => {
        const achievement = achievementById.get(achievementId)!;
        return {
          _id: uuidv7(),
          achievementSnapshot: {
            attributes: achievement.attributes,
            files: filesByAchievement.get(achievementId) ?? [],
            issuedDate: achievement.issuedDate,
            issuer: achievement.issuer,
            level: achievement.level,
            numericValue: achievement.numericValue,
            status: achievement.status,
            textValue: achievement.textValue,
            title: achievement.title,
          },
          applicationId,
          criterionCode: selection.criterionCode.trim().toUpperCase(),
          reviewStatus: 'PENDING',
          sourceAchievementId: achievementId,
        };
      }),
    );
    await this.applicationAchievementModel.insertMany(rows, { session });
  }

  private async requireAttachment(attachmentId: string) {
    const file = await this.fileModel.findOne({ _id: attachmentId, deletedAt: null }).lean().exec();
    if (!file) {
      throw new NotFoundException('Không tìm thấy tệp đơn giấy.');
    }
  }

  private toAuthUser(user: AuthUserDocument): AuthUser {
    return {
      createdAt: user.createdAt?.toISOString() ?? null,
      email: user.institutionalEmail,
      facultyCodes: user.facultyCodes,
      id: user._id.toString(),
      institutionalCode: user.institutionalCode,
      majorCodes: user.majorCodes,
      name: user.name,
      programIds: user.programIds,
      roleCodes: [user.role],
    };
  }

  private async createAudit(
    user: AuthUser,
    action: string,
    entityId: string,
    beforeState: unknown,
    afterState: unknown,
    reason: string | null,
    session: ClientSession,
  ) {
    await this.auditModel.create(
      [
        {
          action,
          actorRole: user.roleCodes[0],
          actorUserId: user.id,
          afterState,
          beforeState,
          entityId,
          entityType: 'PROGRAM_CYCLE',
          reason,
        },
      ],
      { session },
    );
  }

  private mapCycle(cycle: Record<string, any>) {
    return {
      academicYear: cycle.academicYear,
      allowPaperSubmission: cycle.allowPaperSubmission,
      applicationEndAt: new Date(cycle.applicationEndAt).toISOString(),
      applicationFormTemplate:
        cycle.applicationFormTemplate &&
        Array.isArray(cycle.applicationFormTemplate.blocks) &&
        cycle.applicationFormTemplate.blocks.length > 0
          ? cycle.applicationFormTemplate
          : DEFAULT_KSTN_TEMPLATE_CONFIG,
      applicationStartAt: new Date(cycle.applicationStartAt).toISOString(),
      closedAt: cycle.closedAt ? new Date(cycle.closedAt).toISOString() : null,
      description: cycle.description ?? null,
      eligibleUniversityYear: cycle.eligibleUniversityYear ?? null,
      id: cycle._id.toString(),
      minimumRequiredScore: cycle.minimumRequiredScore?.toString() ?? null,
      name: cycle.name,
      programId: cycle.programId,
      quota: cycle.quota,
      reviewEndAt: new Date(cycle.reviewEndAt).toISOString(),
      reviewStartAt: new Date(cycle.reviewStartAt).toISOString(),
      roundNumber: cycle.roundNumber,
      scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
      scoringRuleSetVersionHistory: cycle.scoringRuleSetVersionHistory ?? [],
      status: cycle.status,
      type: cycle.type,
    };
  }

  async updateFormTemplate(user: AuthUser, cycleId: string, template: Record<string, unknown>) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    if (cycle.status !== 'DRAFT') {
      throw new ConflictException('Không thể chỉnh sửa mẫu đơn cho đợt đã kết thúc hoặc đã hủy.');
    }

    const updated = await this.cycleModel.findByIdAndUpdate(
      cycleId,
      { $set: { applicationFormTemplate: template } },
      { returnDocument: 'after' },
    );
    return this.mapCycle(updated!);
  }
}
