import { ConflictException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { StudentAchievementDocument } from '../../achievements/schemas/student-achievement.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { CycleAccess } from '../../cycles/services/cycle-access';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { findCriterionType } from '../criterion-catalog';
import type {
  ActiveEditBlockerReason,
  ActiveEditCycleImpact,
  EvaluationCriterionResponse,
} from '../scoring.types';
import type { ScoringValidatorService } from '../scoring-validator.service';
import type { ScoringValidationRules } from './scoring-validation-rules';

export const EMPTY_RESET_PROPOSAL = {
  status: 'DRAFT' as const,
  proposedCandidateIds: [],
  proposedByUserId: null,
  proposedAt: null,
  proposalNotes: null,
  academicAffairsReviewedByUserId: null,
  academicAffairsReviewedAt: null,
  academicAffairsNotes: null,
  rectorDecision: null,
  rectorReviewedByUserId: null,
  rectorReviewedAt: null,
  rectorNotes: null,
  rectorDecisionNo: null,
  rectorDecisionDate: null,
  rectorSignerName: null,
  academicAffairsReturnedByUserId: null,
  academicAffairsReturnedAt: null,
  academicAffairsReturnNotes: null,
  publishedAt: null,
  publishedByUserId: null,
};

function pushBlocker(
  list: ActiveEditBlockerReason[],
  code: ActiveEditBlockerReason['code'],
  message: string,
): void {
  if (!list.some((item) => item.code === code)) {
    list.push({ code, message });
  }
}

export async function evaluateActiveEditImpact(
  user: AuthUser,
  versionId: string,
  deps: {
    applicationModel: Model<ApplicationDocument>;
    cycleModel: Model<EvaluationCycleDocument>;
    enrollmentModel: Model<ProgramEnrollmentDocument>;
    programModel: Model<ProgramDocument>;
  },
  cycleAccess: CycleAccess,
  session?: ClientSession,
): Promise<{
  affectedCycles: ActiveEditCycleImpact[];
  blockers: ActiveEditBlockerReason[];
  canUnlock: boolean;
  totalApplications: number;
  totalSubmittedApplications: number;
}> {
  const cycles = (await deps.cycleModel
    .find({
      deletedAt: null,
      scoringRuleSetVersionId: versionId,
      status: { $ne: 'ENDED' },
    })
    .session(session ?? null)
    .lean()
    .exec()) as Array<Record<string, any>>;

  if (!cycles.length) {
    return {
      affectedCycles: [],
      blockers: [],
      canUnlock: true,
      totalApplications: 0,
      totalSubmittedApplications: 0,
    };
  }

  const cycleIds = cycles.map((cycle) => String(cycle._id));
  const programIds = [...new Set(cycles.map((cycle) => String(cycle.programId)))];
  const [programs, applications] = await Promise.all([
    deps.programModel
      .find({ _id: { $in: programIds } })
      .session(session ?? null)
      .lean()
      .exec() as Promise<Array<Record<string, any>>>,
    deps.applicationModel
      .find({ evaluationCycleId: { $in: cycleIds } })
      .select({ _id: 1, evaluationCycleId: 1, outcomeStatus: 1, status: 1 })
      .session(session ?? null)
      .lean()
      .exec() as Promise<Array<Record<string, any>>>,
  ]);

  const programById = new Map(programs.map((program) => [String(program._id), program]));
  const appsByCycleId = new Map<string, Array<Record<string, any>>>();
  for (const app of applications) {
    const cid = String(app.evaluationCycleId);
    const list = appsByCycleId.get(cid) ?? [];
    list.push(app);
    appsByCycleId.set(cid, list);
  }

  const enrollmentCycleSet = new Set<string>();
  const enrollments = (await deps.enrollmentModel
    .find({
      $or: [
        { entryCycleId: { $in: cycleIds } },
        { 'progressionHistory.evaluationCycleId': { $in: cycleIds } },
      ],
    })
    .select({ entryCycleId: 1, 'progressionHistory.evaluationCycleId': 1 })
    .session(session ?? null)
    .lean()
    .exec()) as Array<Record<string, any>>;
  for (const enrollment of enrollments) {
    if (enrollment.entryCycleId) {
      enrollmentCycleSet.add(String(enrollment.entryCycleId));
    }
    for (const item of enrollment.progressionHistory ?? []) {
      if (item?.evaluationCycleId) {
        enrollmentCycleSet.add(String(item.evaluationCycleId));
      }
    }
  }

  const overallBlockers: ActiveEditBlockerReason[] = [];
  const affectedCycles: ActiveEditCycleImpact[] = [];
  let totalApplications = 0;
  let totalSubmittedApplications = 0;

  for (const cycle of cycles) {
    const cycleId = String(cycle._id);
    const program = programById.get(String(cycle.programId));
    const cycleApps = appsByCycleId.get(cycleId) ?? [];
    const submittedCount = cycleApps.filter((app) => app.status !== 'DRAFT').length;
    totalApplications += cycleApps.length;
    totalSubmittedApplications += submittedCount;

    const reasons: ActiveEditBlockerReason[] = [];
    if (cycle.proposal?.status === 'APPROVED_BY_RECTOR') {
      pushBlocker(
        reasons,
        'APPROVED_PROPOSAL',
        'Đợt đã có danh sách được Ban Giám hiệu phê duyệt.',
      );
    }
    const publishedAt = cycle.proposal?.publishedAt;
    if (publishedAt !== null && publishedAt !== undefined) {
      pushBlocker(reasons, 'PUBLISHED_PROPOSAL', 'Đợt đã công bố kết quả chính thức.');
    }
    if (cycleApps.some((app) => app.status === 'CLASS_ASSIGNED')) {
      pushBlocker(reasons, 'CLASS_ASSIGNED_APPLICATION', 'Đợt đã có hồ sơ được xếp lớp.');
    }
    if (
      cycleApps.some(({ outcomeStatus }) => outcomeStatus !== null && outcomeStatus !== undefined)
    ) {
      pushBlocker(
        reasons,
        'OUTCOME_RECORDED',
        'Đợt đã chốt kết quả rèn luyện/hoàn thành cho sinh viên.',
      );
    }
    if (enrollmentCycleSet.has(cycleId)) {
      pushBlocker(
        reasons,
        'PROGRAM_ENROLLMENT_EXISTS',
        'Đợt đã phát sinh bản ghi nhập học/tiến trình.',
      );
    }
    if (!program || !cycleAccess.canManageProgram(user, program as any)) {
      pushBlocker(
        reasons,
        'CYCLE_PERMISSION_DENIED',
        'Bạn không có quyền quản lý một hoặc nhiều đợt đang dùng bộ tiêu chí này.',
      );
    }

    for (const reason of reasons) {
      pushBlocker(overallBlockers, reason.code, reason.message);
    }

    affectedCycles.push({
      cycleId,
      cycleName: String(cycle.name ?? cycleId),
      cycleType: (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION'
        ? cycle.type
        : 'ADMISSION') as ActiveEditCycleImpact['cycleType'],
      cycleStatus: String(cycle.status ?? 'DRAFT'),
      programId: String(cycle.programId),
      programCode: String(program?.code ?? ''),
      programName: String(program?.name ?? cycle.programId),
      submittedApplicationCount: submittedCount,
      totalApplicationCount: cycleApps.length,
      canUnlock: reasons.length === 0,
      blockerReasons: reasons,
    });
  }

  return {
    affectedCycles,
    blockers: overallBlockers,
    canUnlock: overallBlockers.length === 0,
    totalApplications,
    totalSubmittedApplications,
  };
}

export async function collectIsolatedDeclarationCleanupIds(
  cycleIds: string[],
  achievementModel: Model<StudentAchievementDocument>,
  applicationModel: Model<ApplicationDocument>,
  session: ClientSession,
): Promise<string[]> {
  if (!cycleIds.length) {
    return [];
  }
  const isolatedItems = (await achievementModel
    .find({
      declarationCycleId: { $in: cycleIds },
      inWarehouse: false,
    })
    .select({ _id: 1 })
    .session(session)
    .lean()
    .exec()) as Array<{ _id: string }>;

  if (!isolatedItems.length) {
    return [];
  }

  const candidateIds = isolatedItems.map((item) => String(item._id));
  const remainingApps = (await applicationModel
    .find({
      evaluationCycleId: { $nin: cycleIds },
      $or: [
        { 'attachedAchievements.achievementId': { $in: candidateIds } },
        { 'attachedAchievements.achievementSnapshot._id': { $in: candidateIds } },
      ],
    })
    .select({ attachedAchievements: 1 })
    .session(session)
    .lean()
    .exec()) as Array<Record<string, any>>;

  const referencedElsewhere = new Set<string>();
  for (const app of remainingApps) {
    for (const item of app.attachedAchievements ?? []) {
      if (item?.achievementId) {
        referencedElsewhere.add(String(item.achievementId));
      }
      if (item?.achievementSnapshot?._id) {
        referencedElsewhere.add(String(item.achievementSnapshot._id));
      }
    }
  }

  return candidateIds.filter((id) => !referencedElsewhere.has(id));
}

export function assertVersionCriteriaAndFormReady(
  criteria: EvaluationCriterionResponse[],
  activeForm: { blocks?: Array<{ content?: unknown }> } | null | undefined,
  validator: ScoringValidatorService,
  validationRules: ScoringValidationRules,
): void {
  if (!criteria.length) {
    throw new ConflictException('Cần ít nhất một tiêu chí trước khi hoàn tất chỉnh sửa.');
  }
  if (activeForm && Array.isArray(activeForm.blocks)) {
    const validCodes = new Set(criteria.map((c) => c.code.toUpperCase()));
    const orphanedSet = new Set<string>();
    const pattern = /\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
    for (const block of activeForm.blocks) {
      if (typeof block?.content !== 'string') {
        continue;
      }
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(block.content)) !== null) {
        const code = match[1].toUpperCase();
        if (!validCodes.has(code)) {
          orphanedSet.add(code);
        }
      }
    }
    if (orphanedSet.size > 0) {
      throw new ConflictException(
        `Mẫu đơn xét tuyển còn gắn mã tiêu chí đã bị xóa (${[...orphanedSet].join(', ')}). Vui lòng cập nhật mẫu đơn trước khi hoàn tất.`,
      );
    }
  }
  for (const criterion of criteria) {
    const criterionDto = {
      ...criterion,
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
      gpaConfig: criterion.gpaConfig ?? undefined,
      creditConfig: criterion.creditConfig ?? undefined,
      professionalTrainingConfig: criterion.professionalTrainingConfig ?? undefined,
      rules: criterion.rules.map((rule) => ({
        ruleType: rule.ruleType,
        metricCode: rule.metricCode,
        minValue: rule.minValue ?? undefined,
        minInclusive: rule.minInclusive ?? undefined,
        maxValue: rule.maxValue ?? undefined,
        maxInclusive: rule.maxInclusive ?? undefined,
        categoryValue: rule.categoryValue ?? undefined,
        convertedScore: rule.convertedScore,
      })),
    };
    validator.validateCriterion(criterionDto);
    const definition = criterion.criterionTypeCode
      ? findCriterionType(criterion.criterionTypeCode)
      : undefined;
    if (definition) {
      validationRules.validateRulesForDefinition(criterionDto, definition);
    }
  }
}
