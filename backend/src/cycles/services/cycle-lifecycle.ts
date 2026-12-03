import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { ScoringRuleSetDocument } from '../../scoring/schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../../scoring/schemas/scoring-set-version.schema';
import { ensureCycleSnapshotForOpen } from '../../scoring/services/cycle-snapshot.util';
import { canTransition, type CycleStatus, cycleTransitionErrorMessage } from '../cycle-status';
import {
  EARLY_END_DECISION_REASON,
  isRosterCycleType,
  PENDING_SUBMITTED_APPLICATION_STATUSES,
  UNSUBMITTED_END_DECISION_REASON,
} from '../cycle-type';
import type { UpdateCycleDto } from '../dto/update-cycle.dto';
import type { CycleAccess } from './cycle-access';
import type { CycleAudit } from './cycle-audit';
import { mapCycle } from './cycle-mapper';
import {
  completeApprovedRosterApplications,
  promoteApprovedRosterApplications,
  retainUnapprovedRosterApplications,
} from './cycle-roster-progression';
import { seedMandatoryRosterForCycle } from './cycle-roster-seeding.util';

/** Statuses where a PROMOTION/COMPLETION cycle owns its program's roster lock. */
const ROSTER_LOCK_STATUSES: readonly CycleStatus[] = ['IN_PROGRESS'];

/** Vòng đời trạng thái đợt + roster + lịch, tách từ program-cycles.service.ts. */
export class CycleLifecycle {
  private readonly logger = new Logger(CycleLifecycle.name);

  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly access: CycleAccess,
    private readonly audit: CycleAudit,
    private readonly notificationsService?: NotificationsService,
    private readonly ruleSetModel?: Model<ScoringRuleSetDocument>,
    private readonly ruleSetVersionModel?: Model<ScoringRuleSetVersionDocument>,
  ) {}

  async endExpiredCycles(): Promise<void> {
    // Deadlines close intake only; results are finalized explicitly by a manager.
  }

  async updateIntakePaused(user: AuthUser, cycleId: string, intakePaused: boolean) {
    const cycle = await this.access.requireManagedCycle(user, cycleId);
    if (!intakePaused && cycle.pausedForRuleSetEditVersionId) {
      throw new ConflictException({
        code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT',
        message:
          'Đợt đang tạm dừng để chỉnh sửa bộ tiêu chí. Hãy hoàn tất chỉnh sửa bộ tiêu chí trước khi mở lại.',
        versionId: cycle.pausedForRuleSetEditVersionId,
      });
    }
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const updated = await this.cycleModel.findOneAndUpdate(
          {
            _id: cycleId,
            status: 'IN_PROGRESS',
            applicationEndAt: { $gt: new Date() },
            intakePaused: cycle.intakePaused ?? false,
            ...(intakePaused ? {} : { pausedForRuleSetEditVersionId: null }),
          },
          { $set: { intakePaused } },
          { returnDocument: 'after', session },
        );
        if (!updated) {
          throw new ConflictException({ code: 'CYCLE_NOT_OPEN' });
        }
        await this.audit.createAudit(
          user,
          'UPDATE_INTAKE_PAUSED',
          cycleId,
          mapCycle(cycle),
          mapCycle(updated),
          null,
          session,
        );
        return mapCycle(updated);
      });
    } finally {
      await session.endSession();
    }
  }

  async updateStatus(
    user: AuthUser,
    cycleId: string,
    status: CycleStatus,
    newApplicationEndAtStr?: string,
    newReviewEndAtStr?: string,
  ) {
    const cycle = await this.access.requireManagedCycle(user, cycleId);
    const initialStatus = cycle.status;

    const session = await this.connection.startSession();
    let updated: EvaluationCycleDocument | null = null;
    let closedRejectedNotifications: Array<{
      applicationId: string;
      reason: string | null;
      studentId: string;
    }> = [];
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
        const transitionResult = await this.applyStatusTransitionWithEffects(
          user,
          currentCycle,
          status,
          session,
          newApplicationEndAtStr,
          newReviewEndAtStr,
        );
        updated = transitionResult.cycle;
        closedRejectedNotifications = transitionResult.closedRejectedNotifications;
        await this.audit.createAudit(
          user,
          'UPDATE_STATUS',
          cycleId,
          mapCycle(cycle),
          mapCycle(updated),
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
    const wasInProgress = initialStatus === 'IN_PROGRESS';
    const isNowInProgress = status === 'IN_PROGRESS';
    if (!wasInProgress && isNowInProgress && this.notificationsService) {
      void this.notificationsService
        .notifyCycleOpened(cycleId)
        .catch((err) => this.logger.error(`notifyCycleOpened failed for ${cycleId}`, err));
    }
    if (
      status === 'ENDED' &&
      closedRejectedNotifications.length > 0 &&
      typeof this.notificationsService?.notifyCycleClosedOutcomes === 'function'
    ) {
      void this.notificationsService
        .notifyCycleClosedOutcomes(cycleId, closedRejectedNotifications)
        .catch((err) => this.logger.error(`notifyCycleClosedOutcomes failed for ${cycleId}`, err));
    }
    return mapCycle(updated!);
  }

  async applyStatusTransitionWithEffects(
    user: AuthUser,
    currentCycle: EvaluationCycleDocument,
    status: CycleStatus,
    session: ClientSession,
    _newApplicationEndAtStr?: string,
    _newReviewEndAtStr?: string,
  ): Promise<{
    closedRejectedNotifications: Array<{
      applicationId: string;
      reason: string | null;
      studentId: string;
    }>;
    cycle: EvaluationCycleDocument;
  }> {
    if (currentCycle.status === 'ENDED' && status === 'ENDED') {
      return { closedRejectedNotifications: [], cycle: currentCycle };
    }
    if (!canTransition(currentCycle.status, status)) {
      throw new BadRequestException(cycleTransitionErrorMessage(currentCycle.status, status));
    }
    if (
      currentCycle.status === 'DRAFT' &&
      status === 'IN_PROGRESS' &&
      currentCycle.pausedForRuleSetEditVersionId
    ) {
      throw new ConflictException({
        code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT',
        message:
          'Đợt đang tạm khóa do bộ tiêu chí đang được chỉnh sửa. Hãy hoàn tất chỉnh sửa bộ tiêu chí trước khi mở đợt.',
        versionId: currentCycle.pausedForRuleSetEditVersionId,
      });
    }
    if (status === 'IN_PROGRESS') {
      await this.assertProgramHasAssignedStaff(currentCycle.programId, session);
    }

    if (status === 'IN_PROGRESS' && currentCycle.applicationEndAt.getTime() <= Date.now()) {
      throw new ConflictException({ code: 'CYCLE_DEADLINE_PASSED' });
    }

    if (status === 'IN_PROGRESS' && isRosterCycleType(currentCycle.type)) {
      await this.ensureMandatoryRoster(currentCycle, session);
    }
    const ensuredSnapshot =
      status === 'IN_PROGRESS'
        ? await ensureCycleSnapshotForOpen(
            currentCycle,
            {
              ruleSetModel: this.ruleSetModel,
              ruleSetVersionModel: this.ruleSetVersionModel,
            },
            session,
          )
        : null;
    let closedRejectedNotifications: Array<{
      applicationId: string;
      reason: string | null;
      studentId: string;
    }> = [];
    if (status === 'ENDED') {
      closedRejectedNotifications = await this.finalizeCycleOutcomes(
        currentCycle,
        session,
        user.id,
      );
    }

    const setFields: Record<string, unknown> = {
      endedAt: status === 'ENDED' ? new Date() : null,
      endReason: status === 'ENDED' ? 'MANUAL' : null,
      intakePaused: false,
      rosterLockKey: this.resolveRosterLockKey(currentCycle, status),
      status,
      sourceKstnYear: currentCycle.sourceKstnYear,
      targetKstnYear: currentCycle.targetKstnYear,
      ...(ensuredSnapshot && !currentCycle.scoringRuleSetSnapshot
        ? { scoringRuleSetSnapshot: ensuredSnapshot }
        : {}),
    };
    const queryFilter: Record<string, unknown> = {
      _id: currentCycle._id,
      status: currentCycle.status,
    };
    if (status === 'IN_PROGRESS') {
      queryFilter.applicationEndAt = { $gt: new Date() };
      if (currentCycle.status === 'DRAFT') {
        queryFilter.pausedForRuleSetEditVersionId = null;
      }
    }

    const updated = await this.cycleModel.findOneAndUpdate(
      queryFilter,
      { $set: setFields },
      { returnDocument: 'after', session },
    );
    if (!updated) {
      throw new ConflictException({
        code: 'CYCLE_STATUS_CONFLICT',
        message: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
      });
    }
    return { closedRejectedNotifications, cycle: updated };
  }

  /**
   * PROMOTION/COMPLETION cycles hold their program's roster lock while they run,
   * so only one of them can be active per program at a time.
   */
  resolveRosterLockKey(cycle: EvaluationCycleDocument, status: CycleStatus): string | null {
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
  async ensureMandatoryRoster(cycle: EvaluationCycleDocument, session: ClientSession) {
    return seedMandatoryRosterForCycle(
      cycle,
      {
        applicationModel: this.applicationModel,
        cycleModel: this.cycleModel,
        enrollmentModel: this.enrollmentModel,
        programModel: this.programModel,
      },
      session,
    );
  }

  async finalizeCycleOutcomes(
    cycle: EvaluationCycleDocument,
    session: ClientSession,
    actorUserId?: string,
  ): Promise<Array<{ applicationId: string; reason: string | null; studentId: string }>> {
    const statusesToReject = ['DRAFT', ...PENDING_SUBMITTED_APPLICATION_STATUSES] as const;
    const unresolvedQuery = this.applicationModel.find({
      evaluationCycleId: cycle._id,
      status: { $in: statusesToReject },
    });
    if (typeof (unresolvedQuery as any).select === 'function') {
      (unresolvedQuery as any).select({ _id: 1, status: 1, studentId: 1 });
    }
    const rawUnresolved = await unresolvedQuery.session(session).lean().exec();
    // Copy status before updateMany in case shared references in mocks mutate in place.
    const unresolvedApps = rawUnresolved.map((app) => ({
      _id: String(app._id),
      status: app.status,
      studentId: String(app.studentId),
    }));

    if (unresolvedApps.some((app) => app.status === 'DRAFT')) {
      await this.applicationModel.updateMany(
        { evaluationCycleId: cycle._id, status: 'DRAFT' },
        { $set: { decisionReason: UNSUBMITTED_END_DECISION_REASON, status: 'REJECTED' } },
        { session },
      );
    }
    if (
      unresolvedApps.some((app) =>
        PENDING_SUBMITTED_APPLICATION_STATUSES.includes(app.status as any),
      )
    ) {
      await this.applicationModel.updateMany(
        {
          evaluationCycleId: cycle._id,
          status: { $in: PENDING_SUBMITTED_APPLICATION_STATUSES },
        },
        { $set: { decisionReason: EARLY_END_DECISION_REASON, status: 'REJECTED' } },
        { session },
      );
    }

    const models = {
      applicationModel: this.applicationModel,
      enrollmentModel: this.enrollmentModel,
      programModel: this.programModel,
    };
    if (cycle.type === 'PROMOTION') {
      await promoteApprovedRosterApplications(cycle, models, session, actorUserId);
      await retainUnapprovedRosterApplications(cycle, models, session, actorUserId);
    } else if (cycle.type === 'COMPLETION') {
      await completeApprovedRosterApplications(cycle, models, session, actorUserId);
    }

    return unresolvedApps.map((app) => ({
      applicationId: String(app._id),
      reason: app.status === 'DRAFT' ? UNSUBMITTED_END_DECISION_REASON : EARLY_END_DECISION_REASON,
      studentId: String(app.studentId),
    }));
  }

  assertSchedule(input: {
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
    if (
      !Number.isFinite(applicationEndAt) ||
      applicationStartAt >= applicationEndAt ||
      reviewStartAt > reviewEndAt
    ) {
      throw new BadRequestException('Khung thời gian của đợt xét tuyển không hợp lệ.');
    }
    if (applicationEndAt < Date.now()) {
      throw new BadRequestException('Thời gian kết thúc không được ở trong quá khứ.');
    }
  }

  cycleUpdate(dto: UpdateCycleDto): Record<string, unknown> {
    const update: Record<string, unknown> = { ...dto };
    delete update.status;
    delete update.currentScoringRuleSetVersionId;
    delete update.replacementReason;
    if (dto.name !== undefined) {
      const name = dto.name?.trim();
      if (!name) {
        throw new BadRequestException('Vui lòng nhập tên đợt xét duyệt.');
      }
      update.name = name;
    }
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

  async assertProgramHasAssignedStaff(programId: string, session?: ClientSession) {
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

  async updateFormTemplate(user: AuthUser, cycleId: string, template: Record<string, unknown>) {
    const cycle = await this.access.requireManagedCycle(user, cycleId);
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
    return mapCycle(updated);
  }
}
