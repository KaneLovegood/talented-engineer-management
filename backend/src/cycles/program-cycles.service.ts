import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { hasSubmittedSuccessfully } from '../achievements/application-workflow';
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
import { AchievementFileStorageService } from '../achievements/services/achievement-file-storage.service';
import { ApplicationLookupService } from '../achievements/services/application-lookup.service';
import type { AuthUser, RoleCode } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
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
import { fromDecimal128 } from '../scoring/decimal-score.util';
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
  isRosterCycleType,
  type ManagedCycleType,
  PENDING_SUBMITTED_APPLICATION_STATUSES,
  UNDECIDED_APPLICATION_STATUSES,
} from './cycle-type';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from './default-application-template';
import type { CreateCycleDto } from './dto/create-cycle.dto';
import type { CycleCreationOptionsQueryDto } from './dto/cycle-creation-options-query.dto';
import {
  type DecideCycleProposalDto,
  type ForwardCycleProposalDto,
  RectorDecisionAction,
  type SubmitCycleProposalDto,
} from './dto/cycle-proposal.dto';
import type { ListCyclesQueryDto } from './dto/list-cycles-query.dto';
import type {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from './dto/record-paper-application.dto';
import type { UpdateCycleDto } from './dto/update-cycle.dto';

const CYCLE_MANAGER_ROLES: readonly RoleCode[] = [
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'SYSTEM_ADMINISTRATOR',
];

/** Statuses where a PROMOTION/COMPLETION cycle owns its program's roster lock. */
const ROSTER_LOCK_STATUSES: readonly CycleStatus[] = ['IN_PROGRESS'];

@Injectable()
export class ProgramCyclesService {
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
    private readonly applicationLookups: ApplicationLookupService,
    private readonly fileStorage: AchievementFileStorageService,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionHistoryModel: Model<EnrollmentProgressionHistoryDocument>,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async endExpiredCycles(): Promise<void> {
    await this.cycleModel.updateMany(
      { status: { $in: ['DRAFT', 'IN_PROGRESS'] }, applicationEndAt: { $lte: new Date() } },
      [
        {
          $set: {
            status: 'ENDED',
            endedAt: '$applicationEndAt',
            endReason: 'DEADLINE',
            intakePaused: false,
            rosterLockKey: null,
          },
        },
      ],
      { updatePipeline: true },
    );
  }

  async updateIntakePaused(user: AuthUser, cycleId: string, intakePaused: boolean) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const updated = await this.cycleModel.findOneAndUpdate(
          {
            _id: cycleId,
            status: 'IN_PROGRESS',
            applicationEndAt: { $gt: new Date() },
            intakePaused: cycle.intakePaused ?? false,
          },
          { $set: { intakePaused } },
          { returnDocument: 'after', session },
        );
        if (!updated) {
          throw new ConflictException({ code: 'CYCLE_NOT_OPEN' });
        }
        await this.createAudit(
          user,
          'UPDATE_INTAKE_PAUSED',
          cycleId,
          this.mapCycle(cycle),
          this.mapCycle(updated),
          null,
          session,
        );
        return this.mapCycle(updated);
      });
    } finally {
      await session.endSession();
    }
  }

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
          talentedEngineerYear:
            typeof program.talentedEngineerYear === 'number' &&
            Number.isInteger(program.talentedEngineerYear) &&
            program.talentedEngineerYear >= 1
              ? program.talentedEngineerYear
              : 1,
          targetStudentCount,
          scoringRuleSetVersions: await this.findSelectableCriteriaVersions(
            program,
            this.toCriteriaTemplateKind(type),
          ),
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
    const hasBroadCycleAccess =
      this.canManageCycles(user) ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
    if (hasBroadCycleAccess) {
      const programs = await this.programModel
        .find(this.programsService.buildScopeFilter(user))
        .select({ _id: 1, entryCohortCode: 1 })
        .lean()
        .exec();
      let allowedProgramIds = programs.map((program) => program._id);
      if (query.programId) {
        if (!allowedProgramIds.includes(query.programId)) {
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
        allowedProgramIds = [query.programId];
      }
      // Canonical `entryCohortCode`; legacy `cohort` kept as alias.
      const cohortFilter = query.entryCohortCode ?? query.cohort;
      if (cohortFilter && cohortFilter !== 'ALL') {
        const normalizedCohort = cohortFilter.trim().toUpperCase();
        const cohortProgramIds = new Set(
          programs
            .filter((program) => (program.entryCohortCode ?? '').toUpperCase() === normalizedCohort)
            .map((program) => program._id),
        );
        allowedProgramIds = allowedProgramIds.filter((id) => cohortProgramIds.has(id));
      }
      filter.programId = { $in: allowedProgramIds };
      // Canonical `academicYear` filter (e.g. `2024-2025`) on program_cycles.
      if (query.academicYear?.trim()) {
        filter.academicYear = query.academicYear.trim();
      }
      if (query.status) {
        if (query.status === 'ENDED') {
          filter.$or = [
            { status: 'ENDED' },
            { status: { $in: ['DRAFT', 'IN_PROGRESS'] }, applicationEndAt: { $lte: new Date() } },
          ];
        } else {
          filter.status = query.status;
          if (query.status === 'IN_PROGRESS') {
            filter.applicationEndAt = { $gt: new Date() };
          }
        }
      }
      if (query.type) {
        filter.type = query.type;
      }
    } else {
      filter.status = 'IN_PROGRESS';
      if (query.academicYear?.trim()) {
        filter.academicYear = query.academicYear.trim();
      }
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
      filter.$and = [{ $or: orClauses }, ...(filter.$or ? [{ $or: filter.$or }] : [])];
      delete filter.$or;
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
    let ruleSetFormTemplate: Record<string, unknown> | null = null;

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
          .select({ applicationFormTemplate: 1, name: 1 })
          .lean()
          .exec();
        if (ruleSet) {
          scoringRuleSetName = ruleSet.name;
          const candidate = ruleSet.applicationFormTemplate as
            { blocks?: unknown } | null | undefined;
          if (
            candidate &&
            typeof candidate === 'object' &&
            Array.isArray(candidate.blocks) &&
            candidate.blocks.length > 0
          ) {
            ruleSetFormTemplate = candidate as Record<string, unknown>;
          }
        }
        criterionCount = await this.criterionModel.countDocuments({
          scoringRuleSetVersionId: version._id,
        });
      }
    }

    const mappedCycle = this.mapCycle(cycle);
    return {
      ...mappedCycle,
      applicationFormTemplate: ruleSetFormTemplate ?? mappedCycle.applicationFormTemplate,
      criterionCount,
      scoringRuleSetId,
      scoringRuleSetName,
      scoringRuleSetVersionNumber,
    };
  }

  async createCycle(user: AuthUser, dto: CreateCycleDto) {
    const program = await this.requireManagedActiveProgram(user, dto.programId);
    const type = dto.type ?? 'ADMISSION';
    await this.assertSelectableCriteria(
      program,
      dto.scoringRuleSetVersionId,
      this.toCriteriaTemplateKind(type),
    );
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
              eligibleUniversityYear: this.isAdmissionLikeType(type)
                ? (dto.eligibleUniversityYear ?? null)
                : null,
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
    if (cycle.status === 'ENDED' || cycle.applicationEndAt.getTime() <= Date.now()) {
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
        this.toCriteriaTemplateKind(cycle.type),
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
    if (!this.isAdmissionLikeType(cycle.type)) {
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
        if (currentCycle.applicationEndAt.getTime() <= Date.now()) {
          throw new ConflictException({ code: 'CYCLE_DEADLINE_PASSED' });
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
            this.toCriteriaTemplateKind(currentCycle.type),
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
            { _id: cycleId, status: currentCycle.status, applicationEndAt: { $gt: new Date() } },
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
    if (currentCycle.applicationEndAt.getTime() <= Date.now()) {
      throw new ConflictException({ code: 'CYCLE_DEADLINE_PASSED' });
    }
    if (status === 'IN_PROGRESS' && isRosterCycleType(currentCycle.type)) {
      await this.ensureMandatoryRoster(currentCycle, session);
    }
    if (status === 'ENDED') {
      await this.finalizeCycleOutcomes(currentCycle, session);
    }
    const updated = await this.cycleModel.findOneAndUpdate(
      { _id: currentCycle._id, status: currentCycle.status, applicationEndAt: { $gt: new Date() } },
      {
        $set: {
          endedAt: status === 'ENDED' ? new Date() : null,
          endReason: status === 'ENDED' ? 'MANUAL' : null,
          intakePaused: false,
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
        status: 'DRAFT',
        studentId: enrollment.studentId,
        submissionMethod: 'ONLINE',
        attachedAchievements: [],
        attachedAchievementsMigratedAt: new Date(),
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
          currentCycle.status === 'ENDED' ||
          currentCycle.applicationEndAt.getTime() <= Date.now() ||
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
    await this.fileStorage.removeUnreferencedFiles(paperFormFileIds);
    return null;
  }

  async listApplications(user: AuthUser, cycleId: string) {
    await this.requireCycleInReadScope(user, cycleId);
    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const currentAttempts = this.currentAttemptsOf(applications);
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
    await this.applicationLookups.loadCycleForStudent(student, cycleId);
    const paperFormFileId = dto.paperFormFileId ?? dto.paperFormAttachmentId;
    if (paperFormFileId) {
      await this.requireAttachment(paperFormFileId);
    }

    const existingApplication = await this.findCurrentApplication(cycleId, student.id, {
      lean: true,
      select: { _id: 1, status: 1, submittedAt: 1 },
    });
    if (isRosterCycleType(cycle.type) && !existingApplication) {
      throw new NotFoundException({
        code: 'CYCLE_NOT_IN_ROSTER',
        message: 'Sinh viên không thuộc danh sách xét duyện của đợt này.',
      });
    }
    if (existingApplication?.status === 'REJECTED') {
      // A rejected attempt is final. Recording paper onto it would overwrite a
      // closed decision, so the student must go through re-application first.
      throw new ConflictException({
        code: 'APPLICATION_REAPPLY_REQUIRED',
        message:
          'Hồ sơ giấy đã được kết luận không đạt. Hãy để sinh viên sử dụng chức năng "Xét tuyển lại" trước khi ghi nhận bản giấy mới.',
      });
    }
    if (
      existingApplication &&
      !['DRAFT', 'NEEDS_SUPPLEMENT'].includes(existingApplication.status)
    ) {
      throw new ConflictException({ code: 'APPLICATION_ALREADY_DECIDED' });
    }

    const session = await this.connection.startSession();
    let applicationId = '';
    try {
      await session.withTransaction(async () => {
        applicationId = existingApplication?._id ?? uuidv7();
        await this.lockPaperIntake(cycleId, hasSubmittedSuccessfully(existingApplication), session);
        const selections = dto.selections ?? [];
        await this.assertPaperSelections(student.id, cycle, selections, session);
        const paperFields = {
          applicationForm: { ...dto.applicationForm },
          paperFormFileId: paperFormFileId ?? null,
          paperReceivedAt: new Date(),
          recordedByUserId: user.id,
          requiresCriteriaResubmission: false,
          scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
          // Hồ sơ giấy (ghi nhận mới hay nộp bổ sung) đều chuẩn hóa về PENDING.
          status: 'PENDING' as const,
          studentProfileSnapshot: { ...dto.applicationForm },
          submissionMethod: 'PAPER' as const,
          submittedAt: new Date(),
        };
        if (existingApplication) {
          const updated = await this.applicationModel.updateOne(
            { _id: applicationId, status: existingApplication.status },
            { $set: paperFields },
            { session },
          );
          if (updated.matchedCount !== 1) {
            throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
          }
          await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
        } else {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                evaluationCycleId: cycleId,
                studentId: student.id,
                attachedAchievements: [],
                attachedAchievementsMigratedAt: new Date(),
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
    if (application.status === 'APPROVED' || application.status === 'REJECTED') {
      throw new ConflictException({ code: 'APPLICATION_DECISION_ALREADY_FINAL' });
    }
    const paperFormFileId = dto.paperFormFileId ?? dto.paperFormAttachmentId;
    if (paperFormFileId) {
      await this.requireAttachment(paperFormFileId);
    }
    const isResubmission = application.requiresCriteriaResubmission === true;
    // A paper record that was already received is not a new submission, so it must
    // keep working while intake is paused.
    const wasReceived = hasSubmittedSuccessfully(application);
    if (isResubmission && (!dto.applicationForm || !dto.selections)) {
      throw new BadRequestException(
        'Hồ sơ giấy cần cập nhật biểu mẫu và tiêu chí trước khi nộp lại.',
      );
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockPaperIntake(cycleId, wasReceived, session);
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
        const updated = await this.applicationModel.updateOne(
          { _id: applicationId, status: application.status },
          {
            $set: {
              paperFormFileId: paperFormFileId ?? application.paperFormFileId,
              paperReceivedAt: new Date(),
              ...(isResubmission
                ? {
                    applicationForm: { ...dto.applicationForm! },
                    requiresCriteriaResubmission: false,
                    scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
                    status: 'PENDING',
                    studentProfileSnapshot: { ...dto.applicationForm! },
                    submittedAt: new Date(),
                  }
                : {}),
            },
          },
          { session },
        );
        if (updated.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        await this.createAudit(
          user,
          'CONFIRM_PAPER_APPLICATION',
          applicationId,
          isResubmission ? application.toObject() : null,
          isResubmission ? { status: 'PENDING' } : null,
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
    if (program.status !== 'ACTIVE') {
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

  /**
   * Paper intake obeys the same pause rule as online intake: only a first handover
   * is blocked. `hasSubmittedSuccessfully` comes from the record itself, never from
   * the operation the caller expects to perform.
   */
  private async lockPaperIntake(cycleId: string, alreadyReceived: boolean, session: ClientSession) {
    const blocksPausedIntake = !alreadyReceived;
    const result = await this.cycleModel.updateOne(
      {
        _id: cycleId,
        status: 'IN_PROGRESS',
        applicationStartAt: { $lte: new Date() },
        applicationEndAt: { $gt: new Date() },
        ...(blocksPausedIntake ? { intakePaused: { $ne: true } } : {}),
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (result.matchedCount === 1) {
      return;
    }
    if (blocksPausedIntake) {
      const current = await this.cycleModel
        .findById(cycleId)
        .session(session)
        .select({ intakePaused: 1 })
        .lean()
        .exec();
      if (current?.intakePaused) {
        throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
      }
    }
    throw new ConflictException({ code: 'CYCLE_NOT_ACCEPTING_APPLICATIONS' });
  }

  /** The student's current attempt inside a cycle, by highest attempt number. */
  private async findCurrentApplication(
    cycleId: string,
    studentId: string,
    options?: { lean?: boolean; select?: Record<string, 1>; session?: ClientSession },
  ) {
    const query = this.applicationModel
      .findOne({ evaluationCycleId: cycleId, studentId })
      .sort({ attemptNumber: -1 });
    if (options?.select) {
      query.select(options.select);
    }
    if (options?.session) {
      query.session(options.session);
    }
    if (options?.lean) {
      query.lean();
    }
    return query.exec();
  }

  /**
   * Keeps one row per student so a rejected attempt plus its re-application is not
   * reported as two applicants in a cycle overview.
   */
  private currentAttemptsOf<T extends { attemptNumber?: number | null; studentId: string }>(
    applications: T[],
  ): T[] {
    const latestByStudent = new Map<string, number>();
    for (const application of applications) {
      latestByStudent.set(
        application.studentId,
        Math.max(latestByStudent.get(application.studentId) ?? 0, application.attemptNumber ?? 1),
      );
    }
    return applications.filter(
      (application) =>
        (application.attemptNumber ?? 1) === latestByStudent.get(application.studentId),
    );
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
    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      Boolean(user.permissions?.includes('PROGRAM_APPROVE'))
    ) {
      return cycle;
    }
    if (this.canManageCycles(user)) {
      if (!this.canManageProgram(user, program)) {
        throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
      }
      return cycle;
    }
    if (
      user.facultyCodes.includes(program.facultyCode) &&
      user.roleCodes.some(
        (role) => role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
      )
    ) {
      return cycle;
    }
    throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
  }

  private canManageCycles(user: AuthUser): boolean {
    return user.roleCodes.some((role) => CYCLE_MANAGER_ROLES.includes(role));
  }

  private canManageProgram(user: AuthUser, program: ProgramDocument): boolean {
    return (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
      (user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') &&
        user.facultyCodes.includes(program.facultyCode)) ||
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
        scoringRuleSetId: { $in: ruleSets.map((ruleSet) => ruleSet._id) },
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
      if (!ruleSet) {
        return [];
      }
      const isPublished = version.status === 'PUBLISHED' && version.isActive !== false;
      const unselectableReason: 'DRAFT' | 'EMPTY' | null = !isPublished
        ? 'DRAFT'
        : criterionCount === 0
          ? 'EMPTY'
          : null;
      return [
        {
          criterionCount,
          id: version._id,
          majorCode: ruleSet.majorCode ?? null,
          managingDepartment: ruleSet.managingDepartment ?? null,
          name: ruleSet.name,
          publicationScope: ruleSet.publicationScope ?? null,
          scoringRuleSetId: ruleSet._id,
          selectable: unselectableReason === null,
          templateKind: type,
          unselectableReason,
          versionNumber: version.versionNumber,
        },
      ];
    });
  }

  /**
   * `SUPPLEMENTARY_RECRUITMENT` is admission-like (recruits new students, not a
   * roster review), so it reuses `ADMISSION` scoring criteria templates.
   */
  private isAdmissionLikeType(type: string): boolean {
    return type === 'ADMISSION' || type === 'SUPPLEMENTARY_RECRUITMENT';
  }

  private toCriteriaTemplateKind(type: string): ManagedCycleType {
    return this.isAdmissionLikeType(type) ? 'ADMISSION' : (type as ManagedCycleType);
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
        status: { $in: PENDING_SUBMITTED_APPLICATION_STATUSES },
      })
      .session(session)
      .exec();
    if (pending) {
      throw new ConflictException({ code: 'CYCLE_PENDING_APPLICATIONS', pendingCount: pending });
    }
  }

  /** Counts shown before a manager ends a cycle. */
  async getEndSummary(user: AuthUser, cycleId: string) {
    const cycle = await this.requireCycleInReadScope(user, cycleId);
    const applications = this.currentAttemptsOf(
      await this.applicationModel
        .find({ evaluationCycleId: cycleId })
        .select({ attemptNumber: 1, status: 1, studentId: 1 })
        .lean()
        .exec(),
    );
    const approved = applications.filter((application) => application.status === 'APPROVED').length;
    const confirmed = applications.filter((application) =>
      ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'].includes(application.status),
    ).length;
    const rejected = applications.filter((application) => application.status === 'REJECTED').length;
    const pendingStatuses = isRosterCycleType(cycle.type)
      ? UNDECIDED_APPLICATION_STATUSES
      : PENDING_SUBMITTED_APPLICATION_STATUSES;
    const pending = applications.filter((application) =>
      pendingStatuses.includes(application.status),
    ).length;
    return {
      admittedCount: this.isAdmissionLikeType(cycle.type) ? approved : 0,
      completedCount: cycle.type === 'COMPLETION' ? approved : 0,
      confirmedCount: confirmed,
      continuingCount: cycle.type === 'PROMOTION' ? approved : 0,
      notAdmittedCount: this.isAdmissionLikeType(cycle.type) ? rejected : 0,
      pendingCount: pending,
      removedCount: 0,
      totalCount: applications.length,
      type: cycle.type,
    };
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
    await this.applicationModel.updateOne(
      { _id: applicationId },
      {
        $set: {
          attachedAchievements: rows.map(({ applicationId: _appId, ...r }) => ({
            ...r,
            reviewerComment: null,
            createdAt: new Date(),
          })),
          attachedAchievementsMigratedAt: new Date(),
        },
      },
      { session },
    );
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
      status:
        cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
          ? 'ENDED'
          : cycle.status,
      intakePaused: cycle.intakePaused ?? false,
      endedAt: cycle.endedAt
        ? new Date(cycle.endedAt).toISOString()
        : cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
          ? new Date(cycle.applicationEndAt).toISOString()
          : null,
      endReason:
        cycle.endReason ??
        (cycle.status !== 'ENDED' && new Date(cycle.applicationEndAt).getTime() <= Date.now()
          ? 'DEADLINE'
          : null),
      type: cycle.type,
      proposal: cycle.proposal ?? { status: 'DRAFT', proposedCandidateIds: [] },
      publishedAt: cycle.publishedAt ? new Date(cycle.publishedAt).toISOString() : null,
    };
  }

  async updateFormTemplate(user: AuthUser, cycleId: string, template: Record<string, unknown>) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    if (cycle.status !== 'DRAFT' || cycle.applicationEndAt.getTime() <= Date.now()) {
      throw new ConflictException('Không thể chỉnh sửa mẫu đơn cho đợt đã kết thúc hoặc đã hủy.');
    }

    const updated = await this.cycleModel.findOneAndUpdate(
      { _id: cycleId, status: 'DRAFT', applicationEndAt: { $gt: new Date() } },
      { $set: { applicationFormTemplate: template } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      throw new ConflictException({ code: 'CYCLE_NOT_OPEN' });
    }
    return this.mapCycle(updated);
  }

  async getCycleProposal(user: AuthUser, cycleId: string) {
    await this.requireCycleInReadScope(user, cycleId);
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    const faculty = program?.facultyCode
      ? await this.facultyModel.findOne({ code: program.facultyCode }).lean().exec()
      : null;

    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    const currentAttempts = this.currentAttemptsOf(applications);

    const studentIds = Array.from(
      new Set(currentAttempts.map((app) => app.studentId).filter(Boolean)),
    );
    const studentUsers =
      studentIds.length && typeof this.authUserModel?.find === 'function'
        ? await this.authUserModel
            .find({ _id: { $in: studentIds } })
            .select({ _id: 1, name: 1, institutionalCode: 1, email: 1 })
            .lean()
            .exec()
        : [];
    const studentMap = new Map(studentUsers.map((u) => [String(u._id), u]));

    const userIdsToFetch = [
      cycle.proposal?.proposedByUserId,
      cycle.proposal?.academicAffairsReviewedByUserId,
      cycle.proposal?.rectorReviewedByUserId,
      cycle.proposal?.publishedByUserId,
    ].filter((id): id is string => typeof id === 'string' && id.length > 0);

    const staffUsers = userIdsToFetch.length
      ? await this.authUserModel
          .find({ _id: { $in: userIdsToFetch } })
          .select({ _id: 1, name: 1, email: 1 })
          .lean()
          .exec()
      : [];
    const staffMap = new Map(staffUsers.map((u) => [String(u._id), u]));

    const proposedCandidateSet = new Set(cycle.proposal?.proposedCandidateIds ?? []);

    const activeEnrollments =
      studentIds.length && typeof this.enrollmentModel?.find === 'function'
        ? await this.enrollmentModel
            .find({
              programId: cycle.programId,
              status: 'ACTIVE',
              classId: { $ne: null },
              studentId: { $in: studentIds },
            })
            .lean()
            .exec()
        : [];
    const enrollmentMap = new Map(activeEnrollments.map((e) => [String(e.studentId), e]));
    const classIds = Array.from(
      new Set(activeEnrollments.map((e) => String(e.classId)).filter(Boolean)),
    );
    const classes =
      classIds.length > 0 && typeof this.connection?.collection === 'function'
        ? await (typeof this.connection.collection('program_classes')?.find === 'function'
            ? this.connection
                .collection('program_classes')
                .find({ _id: { $in: classIds } } as any)
                .toArray()
            : [])
        : [];
    const classMap = new Map(classes.map((c: any) => [String(c._id), c]));

    // Batch fetch legacy achievements for applications without embedded attachedAchievements
    const appIdsNeedingLegacy = currentAttempts
      .filter(
        (app: any) =>
          !Array.isArray(app.attachedAchievements) || app.attachedAchievements.length === 0,
      )
      .map((app) => app._id);
    const legacyAchievements =
      appIdsNeedingLegacy.length > 0 && typeof this.applicationAchievementModel?.find === 'function'
        ? await this.applicationAchievementModel
            .find({ applicationId: { $in: appIdsNeedingLegacy } })
            .lean()
            .exec()
        : [];
    const legacyByAppId = new Map<string, any[]>();
    for (const ach of legacyAchievements) {
      const list = legacyByAppId.get(ach.applicationId) ?? [];
      list.push(ach);
      legacyByAppId.set(ach.applicationId, list);
    }

    const candidates = currentAttempts.map((app) => {
      const student = studentMap.get(String(app.studentId));
      const appForm = (app.applicationForm as Record<string, any>) || {};
      const snapshot = (app.studentProfileSnapshot as Record<string, any>) || {};

      let score = 0;
      if (app.totalScore !== undefined && app.totalScore !== null) {
        const raw =
          typeof app.totalScore === 'object' && '$numberDecimal' in (app.totalScore as any)
            ? (app.totalScore as any).$numberDecimal
            : (app.totalScore.toString?.() ?? String(app.totalScore));
        score = Number(raw) || 0;
      }
      if (score === 0 && Array.isArray(app.scoreBreakdown) && app.scoreBreakdown.length > 0) {
        score = app.scoreBreakdown.reduce(
          (sum: number, row: any) => sum + (Number(row.score) || 0),
          0,
        );
      }
      score = Math.round(score * 100) / 100;

      // Extract achievements and proofs from attachedAchievements or legacy applicationAchievementModel
      const appAny = app as any;
      const attached =
        Array.isArray(appAny.attachedAchievements) && appAny.attachedAchievements.length > 0
          ? appAny.attachedAchievements
          : (legacyByAppId.get(app._id) ?? []);

      const candidateAchievements: Array<{
        category: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER';
        criterionCode?: string;
        criterionName?: string;
        files: Array<{ fileId: string; originalName: string; url: string }>;
        id?: string;
        score?: number;
        sourceAchievementId?: string;
        title: string;
        value: string;
      }> = [];

      let academicScore = String(appForm.academicResult || snapshot.gpa || '');
      let conductScore = String(appForm.trainingResult || snapshot.trainingPoints || '');
      let languageCert = String(appForm.languageResult || snapshot.languageCertificate || '');
      let researchAchievements = String(
        appForm.researchResult || snapshot.scientificResearch || '',
      );

      for (const att of attached as any[]) {
        const snap = (att.achievementSnapshot || att.snapshot || {}) as Record<string, any>;
        const title = snap.title || att.achievementTypeName || 'Minh chứng';
        const lowerTitle = title.toLowerCase();

        let value = '';
        if (snap.attributes && typeof snap.attributes === 'object') {
          const vals = Object.values(snap.attributes).filter(
            (v) => v !== null && v !== undefined && String(v).trim() !== '',
          );
          if (vals.length > 0) {
            value = String(vals[0]);
          }
        }
        if (!value && snap.numericValue !== null && snap.numericValue !== undefined) {
          value = String(snap.numericValue);
        }
        if (!value && snap.textValue) {
          value = String(snap.textValue);
        }

        const files = Array.isArray(snap.files)
          ? snap.files.map((f: any) => ({
              fileId: f.fileId,
              originalName: f.originalName || 'Tệp đính kèm',
              url: f.url || `/api/achievement-evidence/${f.fileId}/download`,
            }))
          : [];

        let category: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER' = 'OTHER';
        if (
          lowerTitle.includes('học tập') ||
          lowerTitle.includes('học lực') ||
          lowerTitle.includes('gpa') ||
          lowerTitle.includes('tín chỉ')
        ) {
          category = 'ACADEMIC';
          if (!academicScore || academicScore === '—') {
            if (lowerTitle.includes('gpa') || lowerTitle.includes('học lực')) {
              academicScore = value;
            }
          }
        } else if (lowerTitle.includes('rèn luyện')) {
          category = 'TRAINING';
          if (!conductScore || conductScore === '—') {
            conductScore = value;
          }
        } else if (
          lowerTitle.includes('ngoại ngữ') ||
          lowerTitle.includes('tiếng anh') ||
          lowerTitle.includes('toeic') ||
          lowerTitle.includes('ielts') ||
          lowerTitle.includes('vstep')
        ) {
          category = 'LANGUAGE';
          if (!languageCert || languageCert === '—') {
            languageCert = value ? `${title} (${value})` : title;
          }
        } else if (
          lowerTitle.includes('nghiên cứu') ||
          lowerTitle.includes('nckh') ||
          lowerTitle.includes('khoa học') ||
          lowerTitle.includes('bài báo')
        ) {
          category = 'RESEARCH';
          if (!researchAchievements || researchAchievements === '—') {
            researchAchievements = value ? `${title}: ${value}` : title;
          }
        }

        candidateAchievements.push({
          category,
          criterionCode: att.criterionCode,
          criterionName: title,
          files,
          id: att.id || att._id,
          sourceAchievementId: att.sourceAchievementId,
          title,
          value,
        });
      }

      if (Array.isArray(app.scoreBreakdown)) {
        for (const row of app.scoreBreakdown as any[]) {
          const cat = String(row.category || '').toUpperCase();
          const name = String(row.criterionName || row.name || '').toLowerCase();
          const s = row.score !== undefined ? String(row.score) : '';
          if (cat === 'ACADEMIC' || name.includes('học tập') || name.includes('gpa')) {
            if (!academicScore || academicScore === '—') {
              academicScore = s;
            }
          } else if (cat === 'TRAINING' || name.includes('rèn luyện')) {
            if (!conductScore || conductScore === '—') {
              conductScore = s;
            }
          } else if (
            cat === 'LANGUAGE' ||
            name.includes('ngoại ngữ') ||
            name.includes('tiếng anh')
          ) {
            if (!languageCert || languageCert === '—') {
              languageCert = s;
            }
          } else if (
            cat === 'RESEARCH' ||
            name.includes('nghiên cứu') ||
            name.includes('khoa học')
          ) {
            if (!researchAchievements || researchAchievements === '—') {
              researchAchievements = s;
            }
          }
        }
      }

      const enrollment = enrollmentMap.get(String(app.studentId));
      const assignedClass = enrollment?.classId ? classMap.get(String(enrollment.classId)) : null;
      const isClassAssigned =
        app.outcomeStatus === 'CLASS_ASSIGNED' ||
        app.status === 'CLASS_ASSIGNED' ||
        Boolean(assignedClass);

      const isProposed =
        proposedCandidateSet.size > 0 ? proposedCandidateSet.has(app._id) : isClassAssigned;

      return {
        id: app._id,
        studentId: app.studentId,
        studentCode:
          student?.institutionalCode ||
          appForm.studentCode ||
          snapshot.studentCode ||
          snapshot.institutionalCode ||
          '—',
        name:
          student?.name || appForm.fullName || snapshot.fullName || snapshot.name || 'Sinh viên',
        className:
          assignedClass?.code ||
          assignedClass?.name ||
          appForm.className ||
          snapshot.className ||
          '—',
        major: appForm.majorName || snapshot.majorName || program?.name || '—',
        academicScore: academicScore || '—',
        conductScore: conductScore || '—',
        languageCert: languageCert || '—',
        researchAchievements: researchAchievements || '—',
        achievements: candidateAchievements,
        totalScore: score,
        rank: app.rank ?? null,
        status: app.status,
        outcomeStatus: app.outcomeStatus ?? null,
        isProposed,
        note: String((appForm as any)?.note || (appForm as any)?.notes || '') || '',
      };
    });

    const filteredCandidates =
      cycle.proposal?.status && cycle.proposal.status !== 'DRAFT' && proposedCandidateSet.size > 0
        ? candidates.filter((c) => proposedCandidateSet.has(c.id))
        : candidates.filter(
            (c) =>
              c.outcomeStatus === 'CLASS_ASSIGNED' ||
              c.status === 'CLASS_ASSIGNED' ||
              enrollmentMap.has(String(c.studentId)),
          );

    filteredCandidates.sort((a, b) => {
      if (b.totalScore !== a.totalScore) {
        return b.totalScore - a.totalScore;
      }
      if (a.rank && b.rank) {
        return a.rank - b.rank;
      }
      return a.name.localeCompare(b.name);
    });

    const quota = cycle.quota ?? 0;
    let approvedRankCounter = 0;
    const rankedCandidates = filteredCandidates.map((c, idx) => {
      const stt = idx + 1;
      let recommendationStatus = 'Không trúng tuyển';
      if (c.status === 'APPROVED' || c.status === 'CLASS_ASSIGNED' || c.isProposed) {
        approvedRankCounter++;
        if (!quota || approvedRankCounter <= quota) {
          recommendationStatus = 'Trúng tuyển';
        } else if (approvedRankCounter <= quota + 5) {
          recommendationStatus = 'Dự bị';
        } else {
          recommendationStatus = 'Trúng tuyển (Ngoài chỉ tiêu)';
        }
      }
      return {
        ...c,
        stt,
        recommendationStatus,
      };
    });

    const proposal = cycle.proposal ?? { status: 'DRAFT', proposedCandidateIds: [] };

    return {
      cycle: {
        id: cycle._id,
        name: cycle.name,
        academicYear: cycle.academicYear,
        quota: cycle.quota,
        type: cycle.type,
        roundNumber: cycle.roundNumber,
        status: cycle.status,
        programId: cycle.programId,
        programName: program?.name || cycle.programId,
        facultyName:
          faculty?.name ||
          (program?.facultyCode ? `Khoa ${program.facultyCode}` : 'Khoa Công nghệ Thông tin'),
        publishedAt: cycle.publishedAt ? new Date(cycle.publishedAt).toISOString() : null,
      },
      proposal: {
        status: proposal.status || 'DRAFT',
        proposedCandidateIds: proposal.proposedCandidateIds || [],
        proposedAt: proposal.proposedAt ? new Date(proposal.proposedAt).toISOString() : null,
        proposedBy: proposal.proposedByUserId
          ? staffMap.get(proposal.proposedByUserId) || null
          : null,
        proposalNotes: proposal.proposalNotes || null,

        academicAffairsReviewedAt: proposal.academicAffairsReviewedAt
          ? new Date(proposal.academicAffairsReviewedAt).toISOString()
          : null,
        academicAffairsReviewedBy: proposal.academicAffairsReviewedByUserId
          ? staffMap.get(proposal.academicAffairsReviewedByUserId) || null
          : null,
        academicAffairsNotes: proposal.academicAffairsNotes || null,

        rectorReviewedAt: proposal.rectorReviewedAt
          ? new Date(proposal.rectorReviewedAt).toISOString()
          : null,
        rectorReviewedBy: proposal.rectorReviewedByUserId
          ? staffMap.get(proposal.rectorReviewedByUserId) || null
          : null,
        rectorNotes: proposal.rectorNotes || null,
        rectorDecisionNo: proposal.rectorDecisionNo || null,
        rectorDecisionDate: proposal.rectorDecisionDate
          ? new Date(proposal.rectorDecisionDate).toISOString()
          : null,
        rectorSignerName: proposal.rectorSignerName || 'Hiệu trưởng',

        publishedAt: proposal.publishedAt ? new Date(proposal.publishedAt).toISOString() : null,
        publishedBy: proposal.publishedByUserId
          ? staffMap.get(proposal.publishedByUserId) || null
          : null,
      },
      candidates: rankedCandidates,
      stats: {
        totalCandidates: candidates.length,
        approvedCount: candidates.filter(
          (c) => c.status === 'APPROVED' || c.status === 'CLASS_ASSIGNED',
        ).length,
        proposedCount: rankedCandidates.filter((c) => c.isProposed).length,
        quota: cycle.quota,
      },
    };
  }

  async submitCycleProposal(user: AuthUser, cycleId: string, dto: SubmitCycleProposalDto) {
    const cycle = await this.requireManagedCycle(user, cycleId);
    if (
      cycle.proposal?.status === 'APPROVED_BY_RECTOR' ||
      cycle.proposal?.publishedAt ||
      cycle.publishedAt
    ) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_APPROVED',
        message: 'Dự thảo đã được Ban Giám hiệu phê duyệt hoặc đã công bố, không thể nộp lại.',
      });
    }
    let candidateIds = dto.candidateIds;
    if (!candidateIds || candidateIds.length === 0) {
      const classAssignedApps = await this.applicationModel
        .find({ evaluationCycleId: cycleId, status: 'CLASS_ASSIGNED' })
        .select({ _id: 1 })
        .lean()
        .exec();
      if (classAssignedApps.length > 0) {
        candidateIds = classAssignedApps.map((a) => a._id);
      } else {
        const approvedApps = await this.applicationModel
          .find({ evaluationCycleId: cycleId, status: 'APPROVED' })
          .select({ _id: 1 })
          .lean()
          .exec();
        candidateIds = approvedApps.map((a) => a._id);
      }
    } else {
      const validApps = await this.applicationModel
        .find({
          _id: { $in: candidateIds },
          evaluationCycleId: cycleId,
          status: { $in: ['APPROVED', 'CLASS_ASSIGNED'] },
        })
        .select({ _id: 1 })
        .lean()
        .exec();
      const validIdSet = new Set(validApps.map((a) => a._id));
      const invalidIds = candidateIds.filter((id) => !validIdSet.has(id));
      if (invalidIds.length > 0) {
        throw new BadRequestException({
          code: 'INVALID_CANDIDATE_IDS',
          message: `Các mã hồ sơ sau không hợp lệ hoặc không thuộc đợt xét tuyển này: ${invalidIds.join(', ')}`,
        });
      }
    }
    if (candidateIds.length === 0) {
      throw new BadRequestException({
        code: 'PROPOSAL_NO_APPROVED_CANDIDATES',
        message: 'Chưa có sinh viên nào được xếp vào lớp để lập dự thảo danh sách trúng tuyển.',
      });
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              'proposal.status': 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
              'proposal.proposedCandidateIds': candidateIds,
              'proposal.proposedByUserId': user.id,
              'proposal.proposedAt': new Date(),
              'proposal.proposalNotes': dto.notes?.trim() || null,
            },
          },
          { returnDocument: 'after', session },
        );
        await this.createAudit(
          user,
          'SUBMIT_CYCLE_PROPOSAL',
          cycleId,
          cycle,
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalSubmitted(cycleId, user.name, dto.notes)
        .catch(() => {});
    }
    return this.getCycleProposal(user, cycleId);
  }

  async forwardCycleProposalToRector(
    user: AuthUser,
    cycleId: string,
    dto: ForwardCycleProposalDto,
  ) {
    const cycle = await this.requireCycleInReadScope(user, cycleId);
    const canForward =
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      Boolean(user.permissions?.includes('PROGRAM_APPROVE'));
    if (!canForward) {
      throw new ForbiddenException(
        'Chỉ đại diện Phòng Đào tạo mới có quyền thẩm định và trình Ban Giám hiệu.',
      );
    }
    if (cycle.proposal?.status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS') {
      throw new BadRequestException({
        code: 'INVALID_PROPOSAL_STATUS',
        message:
          'Dự thảo phải ở trạng thái đã trình Phòng Đào tạo mới có thể thẩm định trình Ban Giám hiệu.',
      });
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              'proposal.status': 'SUBMITTED_TO_RECTOR',
              'proposal.academicAffairsReviewedByUserId': user.id,
              'proposal.academicAffairsReviewedAt': new Date(),
              'proposal.academicAffairsNotes': dto.notes?.trim() || null,
            },
          },
          { returnDocument: 'after', session },
        );
        await this.createAudit(
          user,
          'FORWARD_PROPOSAL_TO_RECTOR',
          cycleId,
          cycle,
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalForwarded(cycleId, user.name, dto.notes)
        .catch(() => {});
    }
    return this.getCycleProposal(user, cycleId);
  }

  async decideCycleProposalByRector(user: AuthUser, cycleId: string, dto: DecideCycleProposalDto) {
    const cycle = await this.requireCycleInReadScope(user, cycleId);
    const isLeadership =
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isAcademicAffairs =
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      Boolean(user.permissions?.includes('PROGRAM_APPROVE'));

    const isApprove = dto.action === RectorDecisionAction.APPROVE;

    if (isApprove) {
      if (!isLeadership) {
        throw new ForbiddenException(
          'Chỉ Ban Giám hiệu mới có quyền phê duyệt danh sách trúng tuyển.',
        );
      }
    } else if (!isLeadership && !isAcademicAffairs) {
      throw new ForbiddenException(
        'Chỉ Ban Giám hiệu hoặc Phòng Đào tạo mới có quyền yêu cầu điều chỉnh danh sách.',
      );
    }

    if (cycle.publishedAt || cycle.proposal?.publishedAt) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_PUBLISHED',
        message: 'Kết quả xét tuyển của đợt này đã được công bố, không thể thay đổi quyết định.',
      });
    }
    if (
      cycle.proposal?.status !== 'SUBMITTED_TO_RECTOR' &&
      cycle.proposal?.status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
    ) {
      throw new BadRequestException({
        code: 'INVALID_PROPOSAL_STATUS',
        message: 'Dự thảo chưa được trình lên cấp phê duyệt.',
      });
    }

    if (isApprove && !dto.decisionNo?.trim()) {
      throw new BadRequestException({
        code: 'DECISION_NUMBER_REQUIRED',
        message: 'Vui lòng nhập Số Quyết định phê duyệt (vd: 242/QĐ-ĐHCN).',
      });
    }
    if (!isApprove && !dto.notes?.trim()) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do yêu cầu điều chỉnh hoặc chỉ đạo của cấp phê duyệt.',
      });
    }

    const updateFields: Record<string, any> = {
      'proposal.status': isApprove ? 'APPROVED_BY_RECTOR' : 'REJECTED',
    };

    if (isLeadership) {
      updateFields['proposal.rectorReviewedByUserId'] = user.id;
      updateFields['proposal.rectorReviewedAt'] = new Date();
      updateFields['proposal.rectorNotes'] = dto.notes?.trim() || null;
      if (isApprove) {
        updateFields['proposal.rectorDecisionNo'] = dto.decisionNo!.trim();
        updateFields['proposal.rectorDecisionDate'] = dto.decisionDate
          ? new Date(dto.decisionDate)
          : new Date();
        updateFields['proposal.rectorSignerName'] = dto.signerName?.trim() || 'Hiệu trưởng';
      }
    } else if (isAcademicAffairs) {
      updateFields['proposal.academicAffairsReviewedByUserId'] = user.id;
      updateFields['proposal.academicAffairsReviewedAt'] = new Date();
      updateFields['proposal.academicAffairsNotes'] = dto.notes?.trim() || null;
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          { $set: updateFields },
          { returnDocument: 'after', session },
        );
        await this.createAudit(
          user,
          isApprove ? 'APPROVE_CYCLE_PROPOSAL' : 'REJECT_CYCLE_PROPOSAL',
          cycleId,
          cycle,
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (isApprove && this.notificationsService) {
      this.notificationsService
        .notifyProposalApprovedByRector(cycleId, dto.decisionNo!.trim(), dto.notes)
        .catch(() => {});
    } else if (!isApprove && this.notificationsService) {
      this.notificationsService
        .notifyProposalRejected(cycleId, user.name, dto.notes)
        .catch(() => {});
    }
    return this.getCycleProposal(user, cycleId);
  }

  async publishCycleProposal(user: AuthUser, cycleId: string) {
    await this.requireCycleInReadScope(user, cycleId);
    const canPublish =
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      this.canManageCycles(user);
    if (!canPublish) {
      throw new ForbiddenException('Bạn không có quyền công bố kết quả xét tuyển chính thức.');
    }
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (cycle.publishedAt || cycle.proposal?.publishedAt) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_PUBLISHED',
        message: 'Kết quả xét tuyển của đợt này đã được công bố trước đó.',
      });
    }
    if (cycle.proposal?.status !== 'APPROVED_BY_RECTOR') {
      throw new BadRequestException({
        code: 'PROPOSAL_NOT_APPROVED_BY_RECTOR',
        message: 'Chỉ có thể công bố khi Ban Giám hiệu đã phê duyệt danh sách trúng tuyển.',
      });
    }

    const now = new Date();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              publishedAt: now,
              'proposal.publishedAt': now,
              'proposal.publishedByUserId': user.id,
            },
          },
          { returnDocument: 'after', session },
        );

        if (cycle.proposal?.proposedCandidateIds?.length) {
          await this.applicationModel.updateMany(
            { _id: { $in: cycle.proposal.proposedCandidateIds } },
            { $set: { publishedAt: now } },
            { session },
          );
        }

        await this.createAudit(
          user,
          'PUBLISH_CYCLE_PROPOSAL',
          cycleId,
          cycle,
          updated,
          null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService.notifyProposalPublishedToStudents(cycleId).catch(() => {});
    }
    return this.getCycleProposal(user, cycleId);
  }
}
