import {
  ConflictException,
  ForbiddenException,
  type Logger,
  NotFoundException,
} from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import { isRosterCycleType } from '../../cycles/cycle-type';
import type { CycleAccess } from '../../cycles/services/cycle-access';
import { seedMandatoryRosterForCycle } from '../../cycles/services/cycle-roster-seeding.util';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { PausedCycleReopenCandidate } from '../scoring.types';
import { buildCycleScoringSnapshot } from './cycle-snapshot.util';
import type { ScoringAudit } from './scoring-audit';

export interface PendingStudentNotification {
  cycleId: string;
  cycleName: string;
  studentIds: string[];
}

export function collectStudentsToNotify(
  appsToDelete: Array<Record<string, any>>,
  affectedCycles: Array<{ cycleId: string; cycleName: string; cycleType: string }>,
): PendingStudentNotification[] {
  const cycleById = new Map(affectedCycles.map((c) => [c.cycleId, c]));
  const studentsByCycle = new Map<string, Set<string>>();
  for (const app of appsToDelete) {
    const cycleId = String(app.evaluationCycleId);
    const cycleInfo = cycleById.get(cycleId);
    const touchedByStudent =
      cycleInfo?.cycleType === 'ADMISSION' ||
      app.status !== 'DRAFT' ||
      (Array.isArray(app.attachedAchievements) && app.attachedAchievements.length > 0) ||
      Boolean(app.paperFormFileId);
    if (!touchedByStudent || !app.studentId) {
      continue;
    }
    const set = studentsByCycle.get(cycleId) ?? new Set<string>();
    set.add(String(app.studentId));
    studentsByCycle.set(cycleId, set);
  }
  const out: PendingStudentNotification[] = [];
  for (const [cycleId, studentSet] of studentsByCycle.entries()) {
    out.push({
      cycleId,
      cycleName: cycleById.get(cycleId)?.cycleName ?? cycleId,
      studentIds: [...studentSet],
    });
  }
  return out;
}

export async function dispatchResetNotificationsHelper(
  notificationsService: NotificationsService | undefined,
  logger: Logger,
  ruleSetName: string,
  batches: PendingStudentNotification[],
): Promise<number> {
  if (!notificationsService || !batches.length) {
    return 0;
  }
  let notified = 0;
  for (const batch of batches) {
    const content = NotificationTemplates.cycleResetForRuleSetEdit(batch.cycleName, ruleSetName);
    for (const studentId of batch.studentIds) {
      try {
        await notificationsService.createNotification({
          channel: 'BOTH',
          data: { cycleId: batch.cycleId, cycleName: batch.cycleName, ruleSetName },
          message: content.message,
          recipientUserId: studentId,
          title: content.title,
          type: 'CYCLE_RESET_FOR_RULE_SET_EDIT',
        });
        notified += 1;
      } catch (error) {
        logger.error(
          `Failed to send cycle reset notification to ${studentId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }
  return notified;
}

export async function syncPausedCyclesOnComplete(params: {
  applicationModel: Model<ApplicationDocument>;
  audit: ScoringAudit;
  cycleAccess: CycleAccess;
  cycleModel: Model<EvaluationCycleDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  programModel: Model<ProgramDocument>;
  ruleSet: Record<string, any>;
  session: ClientSession;
  updatedVersion: Record<string, any>;
  user: AuthUser;
  versionId: string;
}): Promise<PausedCycleReopenCandidate[]> {
  const {
    applicationModel,
    audit,
    cycleAccess,
    cycleModel,
    enrollmentModel,
    programModel,
    ruleSet,
    session,
    updatedVersion,
    user,
    versionId,
  } = params;
  const snapshot = buildCycleScoringSnapshot(ruleSet, updatedVersion, versionId);
  const pausedCycles = await cycleModel
    .find({ deletedAt: null, pausedForRuleSetEditVersionId: versionId })
    .session(session)
    .exec();

  const programIds = [...new Set(pausedCycles.map((cycle) => String(cycle.programId)))];
  const programs = programIds.length
    ? ((await programModel
        .find({ _id: { $in: programIds } })
        .session(session)
        .lean()
        .exec()) as Array<Record<string, any>>)
    : [];
  const programById = new Map(programs.map((program) => [String(program._id), program]));
  const result: PausedCycleReopenCandidate[] = [];

  for (const cycle of pausedCycles) {
    const program = programById.get(String(cycle.programId));
    if (!program || !cycleAccess.canManageProgram(user, program as any)) {
      throw new ForbiddenException('Bạn không có quyền đồng bộ đợt xét tuyển bị tạm dừng.');
    }
    const wasInProgress = cycle.status === 'IN_PROGRESS';
    if (wasInProgress && isRosterCycleType(cycle.type)) {
      await seedMandatoryRosterForCycle(
        cycle,
        { applicationModel, cycleModel, enrollmentModel, programModel },
        session,
      );
    }

    const setFields: Record<string, unknown> = {
      pausedForRuleSetEditVersionId: null,
      scoringRuleSetSnapshot: snapshot,
      ...(snapshot.applicationFormTemplate
        ? { applicationFormTemplate: snapshot.applicationFormTemplate }
        : {}),
      ...(wasInProgress ? {} : { intakePaused: false }),
      ...(cycle.sourceKstnYear !== undefined ? { sourceKstnYear: cycle.sourceKstnYear } : {}),
      ...(cycle.targetKstnYear !== undefined ? { targetKstnYear: cycle.targetKstnYear } : {}),
    };

    await cycleModel.updateOne(
      { _id: cycle._id, pausedForRuleSetEditVersionId: versionId },
      { $set: setFields },
      { session },
    );
    await audit.createAudit(
      user,
      'CYCLE_SYNCED_AFTER_RULE_SET_EDIT',
      'EvaluationCycle',
      String(cycle._id),
      { versionId },
      session,
    );

    const isExpired = cycle.applicationEndAt.getTime() <= Date.now();
    result.push({
      cycleId: String(cycle._id),
      cycleName: cycle.name,
      cycleType: (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION'
        ? cycle.type
        : 'ADMISSION') as PausedCycleReopenCandidate['cycleType'],
      cycleStatus: cycle.status,
      intakePaused: wasInProgress,
      wasInProgress,
      canReopen: wasInProgress && !isExpired,
      cannotReopenReason: !wasInProgress
        ? 'Đợt ở trạng thái Nháp, hãy bắt đầu thủ công khi sẵn sàng.'
        : isExpired
          ? 'Đã quá hạn nộp hồ sơ.'
          : null,
    });
  }
  return result;
}

export async function reopenPausedCyclesInTx(params: {
  audit: ScoringAudit;
  cycleAccess: CycleAccess;
  cycleIds: string[];
  cycleModel: Model<EvaluationCycleDocument>;
  programModel: Model<ProgramDocument>;
  session: ClientSession;
  user: AuthUser;
  versionId: string;
}): Promise<void> {
  const { audit, cycleAccess, cycleIds, cycleModel, programModel, session, user, versionId } =
    params;
  for (const cycleId of cycleIds) {
    const cycle = await cycleModel.findById(cycleId).session(session).exec();
    if (!cycle || cycle.deletedAt) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await programModel.findById(cycle.programId).session(session).exec();
    if (!program || !cycleAccess.canManageProgram(user, program)) {
      throw new ForbiddenException('Bạn không có quyền mở lại đợt xét tuyển này.');
    }
    if (cycle.pausedForRuleSetEditVersionId) {
      throw new ConflictException({
        code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT',
        message: 'Bộ tiêu chí chưa hoàn tất chỉnh sửa.',
      });
    }
    if (cycle.status !== 'IN_PROGRESS' || cycle.applicationEndAt.getTime() <= Date.now()) {
      throw new ConflictException({
        code: 'CYCLE_CANNOT_REOPEN',
        message: 'Đợt không đủ điều kiện mở lại (không đang diễn ra hoặc đã quá hạn nộp).',
      });
    }
    await cycleModel.updateOne(
      { _id: cycleId, pausedForRuleSetEditVersionId: null, status: 'IN_PROGRESS' },
      { $set: { intakePaused: false } },
      { session },
    );
    await audit.createAudit(
      user,
      'REOPEN_AFTER_RULE_SET_EDIT',
      'EvaluationCycle',
      cycleId,
      { versionId },
      session,
    );
  }
}
