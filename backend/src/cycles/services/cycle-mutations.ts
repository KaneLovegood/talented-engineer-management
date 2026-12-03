import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AchievementFileStorageService } from '../../achievements/services/achievement-file-storage.service';
import type { AuthUser } from '../../auth/auth.types';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { buildCycleScoringSnapshot } from '../../scoring/services/cycle-snapshot.util';
import { isRosterCycleType } from '../cycle-type';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '../default-application-template';
import type { CreateCycleDto } from '../dto/create-cycle.dto';
import type { UpdateCycleDto } from '../dto/update-cycle.dto';
import type { CycleAccess } from './cycle-access';
import type { CycleAudit } from './cycle-audit';
import type { CycleCriteriaScope } from './cycle-criteria-scope';
import type { CycleLifecycle } from './cycle-lifecycle';
import { mapCycle } from './cycle-mapper';

const ACTIVE_CYCLE_EDITABLE_FIELDS = new Set(['applicationEndAt', 'description', 'name']);
const ACTIVE_CYCLE_EDIT_MESSAGE =
  'Đợt đang diễn ra chỉ có thể sửa tên, mô tả và thời gian kết thúc.';
type ClosedOutcomes = Awaited<ReturnType<CycleLifecycle['finalizeCycleOutcomes']>>;

/** Tạo / sửa / xóa đợt xét tuyển, tách từ program-cycles.service.ts (không đổi logic). */
export class CycleMutations {
  private readonly logger = new Logger(CycleMutations.name);

  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly fileStorage: AchievementFileStorageService,
    private readonly access: CycleAccess,
    private readonly audit: CycleAudit,
    private readonly criteriaScope: CycleCriteriaScope,
    private readonly lifecycle: CycleLifecycle,
    private readonly notificationsService?: NotificationsService,
  ) {}

  async createCycle(user: AuthUser, dto: CreateCycleDto) {
    const program = await this.access.requireManagedActiveProgram(user, dto.programId);
    const type = dto.type ?? 'ADMISSION';
    if (dto.sourceCycleId && !isRosterCycleType(type)) {
      throw new BadRequestException({ code: 'SUPPLEMENTARY_ROSTER_TYPE_REQUIRED' });
    }
    if (!dto.sourceCycleId && dto.rosterEnrollmentIds?.length) {
      throw new BadRequestException({ code: 'SOURCE_CYCLE_REQUIRED' });
    }
    const selectedCriteria = await this.criteriaScope.assertSelectableCriteria(
      program,
      dto.scoringRuleSetVersionId,
      this.criteriaScope.toCriteriaTemplateKind(type),
    );
    const initialSnapshot = buildCycleScoringSnapshot(
      selectedCriteria.ruleSet,
      selectedCriteria.version,
      dto.scoringRuleSetVersionId,
    );
    this.lifecycle.assertSchedule(dto);
    const session = await this.connection.startSession();
    let created: EvaluationCycleDocument | undefined;
    try {
      await session.withTransaction(async () => {
        if (dto.sourceCycleId) {
          const source = await this.cycleModel.findById(dto.sourceCycleId).session(session).exec();
          if (
            !source ||
            source.status !== 'ENDED' ||
            source.endReason === 'CANCELLED' ||
            source.programId !== program._id ||
            source.type !== type ||
            !dto.rosterEnrollmentIds?.length
          ) {
            throw new BadRequestException({ code: 'INVALID_SUPPLEMENTARY_ROSTER' });
          }
        }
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
              eligibleUniversityYear: this.criteriaScope.isAdmissionLikeType(type)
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
              scoringRuleSetSnapshot: initialSnapshot,
              applicationFormTemplate: dto.applicationFormTemplate
                ? structuredClone(dto.applicationFormTemplate)
                : (initialSnapshot.applicationFormTemplate ?? DEFAULT_KSTN_TEMPLATE_CONFIG),
              rosterLockKey: null,
              sourceCycleId: dto.sourceCycleId ?? null,
              rosterEnrollmentIds: dto.rosterEnrollmentIds ?? [],
              status: 'DRAFT',
              type,
            },
          ],
          { session },
        );
        await this.audit.createAudit(
          user,
          'CREATE',
          cycle._id,
          null,
          mapCycle(cycle),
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
    if (created?.status === 'IN_PROGRESS' && this.notificationsService) {
      void this.notificationsService
        .notifyCycleOpened(created._id)
        .catch((err) => this.logger.error(`notifyCycleOpened failed for ${created!._id}`, err));
    }
    return mapCycle(created!);
  }

  async updateCycle(user: AuthUser, cycleId: string, dto: UpdateCycleDto) {
    const cycle = await this.access.requireManagedCycle(user, cycleId);
    const initialStatus = cycle.status;
    const requestedStatus = dto.status;
    const isReplacingCriteria =
      Boolean(dto.scoringRuleSetVersionId) &&
      dto.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId;
    const canExtendExpiredCycle =
      cycle.status === 'IN_PROGRESS' && typeof dto.applicationEndAt === 'string';
    if (isReplacingCriteria && cycle.status !== 'DRAFT') {
      throw new ConflictException({
        code: 'CYCLE_CRITERIA_LOCKED',
        message:
          'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Hãy dừng đợt và tạo lại với bộ tiêu chí mới.',
      });
    }
    if (
      cycle.status === 'ENDED' ||
      (!canExtendExpiredCycle && cycle.applicationEndAt.getTime() <= Date.now())
    ) {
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
      await this.criteriaScope.assertSelectableCriteria(
        program,
        dto.scoringRuleSetVersionId!,
        this.criteriaScope.toCriteriaTemplateKind(cycle.type),
      );
    }
    const update = this.lifecycle.cycleUpdate(dto);
    delete update.programId;
    delete update.type;
    if (
      cycle.status === 'IN_PROGRESS' &&
      Object.keys(update).some((key) => !ACTIVE_CYCLE_EDITABLE_FIELDS.has(key))
    ) {
      throw new ConflictException(ACTIVE_CYCLE_EDIT_MESSAGE);
    }
    if (!this.criteriaScope.isAdmissionLikeType(cycle.type)) {
      delete update.eligibleUniversityYear;
    }
    const session = await this.connection.startSession();
    let updated: EvaluationCycleDocument | null = null;
    let closedRejectedNotifications: ClosedOutcomes = [];
    try {
      await session.withTransaction(async () => {
        const currentCycle = await this.cycleModel.findById(cycleId).session(session).exec();
        if (!currentCycle || currentCycle.deletedAt) {
          throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
        }
        if (!canExtendExpiredCycle && currentCycle.applicationEndAt.getTime() <= Date.now()) {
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
          Object.keys(update).some((key) => !ACTIVE_CYCLE_EDITABLE_FIELDS.has(key))
        ) {
          throw new ConflictException(ACTIVE_CYCLE_EDIT_MESSAGE);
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
          const replacementCriteria = await this.criteriaScope.assertSelectableCriteria(
            program,
            dto.scoringRuleSetVersionId!,
            this.criteriaScope.toCriteriaTemplateKind(currentCycle.type),
            session,
          );
          update.scoringRuleSetSnapshot = buildCycleScoringSnapshot(
            replacementCriteria.ruleSet,
            replacementCriteria.version,
            dto.scoringRuleSetVersionId!,
          );
        }

        const followsApplicationEnd =
          currentCycle.status === 'IN_PROGRESS' &&
          update.applicationEndAt instanceof Date &&
          currentCycle.reviewEndAt?.getTime() === currentCycle.applicationEndAt.getTime();
        const scheduleUpdate = followsApplicationEnd
          ? { ...update, reviewEndAt: update.applicationEndAt }
          : update;
        this.lifecycle.assertSchedule({ ...currentCycle.toObject(), ...dto, ...scheduleUpdate });

        updated = currentCycle;
        if (Object.keys(update).length > 0 || isReplacingCriteria) {
          const cycleUpdate: Record<string, unknown> = { $set: scheduleUpdate };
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
            {
              _id: cycleId,
              status: currentCycle.status,
              ...(canExtendExpiredCycle ? {} : { applicationEndAt: { $gt: new Date() } }),
            },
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
          const transitionResult = await this.lifecycle.applyStatusTransitionWithEffects(
            user,
            updated!,
            requestedStatus,
            session,
          );
          updated = transitionResult.cycle;
          closedRejectedNotifications = transitionResult.closedRejectedNotifications;
        }
        await this.audit.createAudit(
          user,
          isReplacingCriteria ? 'REPLACE_SCORING_VERSION' : 'UPDATE',
          cycleId,
          mapCycle(cycle),
          mapCycle(updated!),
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
    const wasInProgress = initialStatus === 'IN_PROGRESS';
    const isNowInProgress = requestedStatus === 'IN_PROGRESS';
    if (!wasInProgress && isNowInProgress && this.notificationsService) {
      void this.notificationsService
        .notifyCycleOpened(cycleId)
        .catch((err) => this.logger.error(`notifyCycleOpened failed for ${cycleId}`, err));
    }
    this.notifyClosedOutcomes(cycleId, closedRejectedNotifications);
    return mapCycle(updated!);
  }

  async deleteCycle(
    user: AuthUser,
    cycleId: string,
    adminReason?: string,
    finalizePromotion?: boolean,
  ) {
    await this.access.requireManagedCycle(user, cycleId);
    if (!user.roleCodes.some((role) => role === 'MAJOR_HEAD' || role === 'SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Bạn không có quyền xóa đợt xét tuyển này.');
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && !adminReason?.trim()) {
      throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
    }
    const session = await this.connection.startSession();
    let paperFormFileIds: string[] = [];
    let closedOutcomes: ClosedOutcomes = [];
    try {
      await session.withTransaction(async () => {
        closedOutcomes = [];
        const currentCycle = await this.cycleModel.findById(cycleId).session(session).exec();
        if (!currentCycle || currentCycle.deletedAt) {
          throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
        }
        const supportsDeleteOutcomeChoice =
          currentCycle.type === 'PROMOTION' || currentCycle.type === 'ADMISSION';
        if (
          finalizePromotion !== undefined &&
          (!supportsDeleteOutcomeChoice || currentCycle.status !== 'IN_PROGRESS')
        ) {
          throw new ConflictException('Đợt xét duyệt không còn đang diễn ra. Vui lòng tải lại.');
        }
        if (finalizePromotion) {
          closedOutcomes = await this.lifecycle.finalizeCycleOutcomes(
            currentCycle,
            session,
            user.id,
          );
        }

        if (
          currentCycle.status === 'ENDED' ||
          currentCycle.type === 'PROMOTION' ||
          (currentCycle.type === 'ADMISSION' && currentCycle.status === 'IN_PROGRESS')
        ) {
          const now = new Date();
          const closure =
            currentCycle.status === 'ENDED'
              ? {}
              : {
                  endReason: finalizePromotion ? 'MANUAL' : 'CANCELLED',
                  endedAt: now,
                  intakePaused: false,
                  status: 'ENDED',
                };
          const beforeState = mapCycle(currentCycle);
          await this.cycleModel.findByIdAndUpdate(
            cycleId,
            { $set: { deletedAt: now, rosterLockKey: null, ...closure } },
            { session },
          );
          await this.audit.createAudit(
            user,
            'DELETE',
            cycleId,
            beforeState,
            closure.endReason ? { ...closure, deletedAt: now } : null,
            adminReason?.trim() || null,
            session,
          );
          return;
        }

        const [enrollmentCount, progressionCount] = await Promise.all([
          this.enrollmentModel.countDocuments({ entryCycleId: cycleId }).session(session).exec(),
          this.enrollmentModel
            .countDocuments({ 'progressionHistory.evaluationCycleId': cycleId })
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
          currentCycle.status === 'IN_PROGRESS' ||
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
        paperFormFileIds = applications.flatMap((application) =>
          application.paperFormFileId ? [application.paperFormFileId] : [],
        );
        await this.applicationModel.deleteMany({ evaluationCycleId: cycleId }, { session });
        await this.enrollmentModel.updateMany(
          { 'progressionHistory.evaluationCycleId': cycleId },
          { $pull: { progressionHistory: { evaluationCycleId: cycleId } } },
          { session },
        );
        await this.cycleModel.findByIdAndDelete(cycleId, { session });
        await this.audit.createAudit(
          user,
          'DELETE',
          cycleId,
          mapCycle(currentCycle),
          null,
          adminReason?.trim() || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (paperFormFileIds.length > 0) {
      await this.fileStorage.removeUnreferencedFiles(paperFormFileIds);
    }
    this.notifyClosedOutcomes(cycleId, closedOutcomes);
    return null;
  }

  private notifyClosedOutcomes(cycleId: string, outcomes: ClosedOutcomes) {
    if (
      outcomes.length > 0 &&
      typeof this.notificationsService?.notifyCycleClosedOutcomes === 'function'
    ) {
      void this.notificationsService
        .notifyCycleClosedOutcomes(cycleId, outcomes)
        .catch((err) => this.logger.error(`notifyCycleClosedOutcomes failed for ${cycleId}`, err));
    }
  }
}
