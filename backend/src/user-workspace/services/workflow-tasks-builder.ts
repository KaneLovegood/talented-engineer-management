import type { EvaluationCycleEntity } from '../../achievements/schemas/program-cycle.schema';
import type { EmbeddedProgramClass } from '../../programs/schemas/program.schema';
import type {
  TaskResponse,
  WorkflowTaskStage,
  WorkflowTaskState,
} from '../user-workspace.types';

export const PROPOSAL_SUBMITTED_SET = new Set([
  'SUBMITTED_TO_ACADEMIC_AFFAIRS',
  'SUBMITTED_TO_RECTOR',
  'WAITING_ACADEMIC_AFFAIRS_RETURN',
  'APPROVED_BY_RECTOR',
]);

export const AA_REVIEWED_SET = new Set([
  'SUBMITTED_TO_RECTOR',
  'WAITING_ACADEMIC_AFFAIRS_RETURN',
  'APPROVED_BY_RECTOR',
]);

export const RECTOR_DECIDED_SET = new Set([
  'WAITING_ACADEMIC_AFFAIRS_RETURN',
  'APPROVED_BY_RECTOR',
]);

export interface LeanProgram {
  _id: string;
  classes?: EmbeddedProgramClass[];
  code: string;
  createdAt?: Date;
  facultyCode: string;
  majorCode: string;
  name: string;
  status: string;
}

export interface LeanCycle {
  _id: string;
  createdAt?: Date;
  name: string;
  programId: string;
  proposal?: EvaluationCycleEntity['proposal'];
  reviewEndAt?: Date;
  roundNumber?: number;
  status: string;
  updatedAt?: Date;
}

export interface CycleAppStats {
  approvedOrAssignedCount: number;
  pendingCount: number;
}

function toIsoOrNull(val?: Date | string | null): string | null {
  if (!val) {
    return null;
  }
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function buildWorkflowTask(params: {
  actionHref: string;
  completedAt: string | null;
  createdAt: string;
  cycleId: string | null;
  cycleName: string | null;
  dueDate: string | null;
  pendingCount?: number | null;
  program: LeanProgram;
  requiresMyAction: boolean;
  stage: WorkflowTaskStage;
  stageState: WorkflowTaskState;
  stepOrder: number;
  subtitle: string;
  title: string;
  totalSteps: number;
}): TaskResponse {
  return {
    actionHref: params.actionHref,
    completedAt: params.stageState === 'COMPLETED' ? params.completedAt : null,
    createdAt: params.createdAt,
    cycleId: params.cycleId,
    cycleName: params.cycleName,
    dueDate: params.dueDate,
    id:
      params.stage === 'CREATE_CYCLE'
        ? `wf:CREATE_CYCLE:${params.program._id}`
        : `wf:${params.stage}:${params.program._id}:${params.cycleId ?? 'none'}`,
    isCompleted: params.stageState === 'COMPLETED',
    pendingCount: params.pendingCount ?? null,
    programCode: params.program.code,
    programId: params.program._id,
    programName: params.program.name,
    requiresMyAction: params.requiresMyAction,
    source: 'WORKFLOW',
    stage: params.stage,
    stageState: params.stageState,
    stepOrder: params.stepOrder,
    subtitle: params.subtitle,
    title: params.title,
    totalSteps: params.totalSteps,
  };
}

export function buildUnitPipeline(input: {
  appStats: CycleAppStats;
  canAnnounceClass: boolean;
  canCreateCycle: boolean;
  enrolledCount: number;
  isSystemAdmin: boolean;
  primaryClass: EmbeddedProgramClass | null;
  primaryCycle: LeanCycle | null;
  program: LeanProgram;
}): TaskResponse[] {
  const {
    appStats,
    canAnnounceClass,
    canCreateCycle,
    enrolledCount,
    isSystemAdmin,
    primaryClass,
    primaryCycle,
    program,
  } = input;

  const totalSteps = isSystemAdmin ? 6 : 4;
  const baseCreated = toIsoOrNull(program.createdAt) ?? new Date().toISOString();
  const createCycleHref = `/dashboard/admission-cycles/new?programId=${program._id}`;
  const classHref = primaryClass
    ? `/dashboard/programs/${program._id}/classes/${String(primaryClass._id)}${
        primaryCycle ? `?cycleId=${primaryCycle._id}` : ''
      }`
    : `/dashboard/programs/${program._id}`;
  const cycleId = primaryCycle?._id ?? null;
  const cycleName = primaryCycle?.name ?? null;
  const proposal = primaryCycle?.proposal;
  const proposalStatus = proposal?.status ?? 'DRAFT';
  const hasCycle = Boolean(primaryCycle);
  const hasSubmittedProposal = PROPOSAL_SUBMITTED_SET.has(proposalStatus);
  const isRejected = proposalStatus === 'REJECTED';
  const isApproved = proposalStatus === 'APPROVED_BY_RECTOR';
  const isAnnounced = Boolean(primaryClass?.isAnnounced);

  const tasks: TaskResponse[] = [];

  // Step 1: Mở đợt xét duyệt
  const step1State: WorkflowTaskState = hasCycle ? 'COMPLETED' : 'ACTIVE';
  tasks.push(
    buildWorkflowTask({
      actionHref: createCycleHref,
      completedAt: toIsoOrNull(primaryCycle?.createdAt),
      createdAt: baseCreated,
      cycleId,
      cycleName,
      dueDate: null,
      program,
      requiresMyAction: step1State === 'ACTIVE' && canCreateCycle,
      stage: 'CREATE_CYCLE',
      stageState: step1State,
      stepOrder: 1,
      subtitle: hasCycle ? 'Đã mở đợt' : 'Chưa tạo đợt xét duyệt',
      title: hasCycle ? 'Tạo đợt xét duyệt' : `Tạo đợt cho ${program.code}`,
      totalSteps,
    }),
  );

  // Step 2: Duyệt hồ sơ sinh viên
  const reviewDone =
    hasCycle &&
    appStats.pendingCount === 0 &&
    (appStats.approvedOrAssignedCount > 0 || enrolledCount > 0 || hasSubmittedProposal);
  const step2State: WorkflowTaskState = !hasCycle
    ? 'UPCOMING'
    : appStats.pendingCount > 0
      ? 'ACTIVE'
      : reviewDone
        ? 'COMPLETED'
        : 'UPCOMING';

  tasks.push(
    buildWorkflowTask({
      actionHref: cycleId ? `/dashboard/admission-cycles/${cycleId}/applications` : createCycleHref,
      completedAt: toIsoOrNull(proposal?.proposedAt ?? primaryCycle?.updatedAt),
      createdAt: toIsoOrNull(primaryCycle?.createdAt) ?? baseCreated,
      cycleId,
      cycleName,
      dueDate: toIsoOrNull(primaryCycle?.reviewEndAt),
      pendingCount: appStats.pendingCount,
      program,
      requiresMyAction: step2State === 'ACTIVE',
      stage: 'REVIEW_APPLICATIONS',
      stageState: step2State,
      stepOrder: 2,
      subtitle: !hasCycle
        ? 'Sau bước 1'
        : appStats.pendingCount > 0
          ? 'Chờ duyệt'
          : reviewDone
            ? 'Đã duyệt xong'
            : 'Chưa có hồ sơ',
      title:
        appStats.pendingCount > 0
          ? `Duyệt ${appStats.pendingCount} hồ sơ chờ xử lý`
          : 'Duyệt hồ sơ sinh viên',
      totalSteps,
    }),
  );

  // Step 3: Trình danh sách lên Phòng Đào tạo
  const readyToSubmit =
    hasCycle &&
    (proposalStatus === 'DRAFT' || isRejected) &&
    appStats.pendingCount === 0 &&
    (enrolledCount > 0 || appStats.approvedOrAssignedCount > 0);
  const step3State: WorkflowTaskState = !hasCycle
    ? 'UPCOMING'
    : hasSubmittedProposal
      ? 'COMPLETED'
      : readyToSubmit
        ? 'ACTIVE'
        : 'UPCOMING';

  tasks.push(
    buildWorkflowTask({
      actionHref: classHref,
      completedAt: toIsoOrNull(proposal?.proposedAt),
      createdAt: toIsoOrNull(primaryCycle?.createdAt) ?? baseCreated,
      cycleId,
      cycleName,
      dueDate: toIsoOrNull(primaryCycle?.reviewEndAt),
      program,
      requiresMyAction: step3State === 'ACTIVE',
      stage: 'SUBMIT_PROPOSAL',
      stageState: step3State,
      stepOrder: 3,
      subtitle: isRejected
        ? 'Cần điều chỉnh'
        : hasSubmittedProposal
          ? 'Đã gửi'
          : readyToSubmit
            ? 'Sẵn sàng trình'
            : 'Sau khi duyệt hồ sơ',
      title: isRejected
        ? 'Điều chỉnh & gửi lại Phòng Đào tạo'
        : 'Trình Phòng Đào tạo',
      totalSteps,
    }),
  );

  // System Admin sees intermediate Phòng Đào tạo & Ban Giám hiệu steps inside the same pipeline
  if (isSystemAdmin) {
    const approvalHref = cycleId ? `/dashboard/final-results/${cycleId}` : '/dashboard/final-results';
    const step4State: WorkflowTaskState = !hasCycle
      ? 'UPCOMING'
      : AA_REVIEWED_SET.has(proposalStatus)
        ? 'COMPLETED'
        : proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
          ? 'ACTIVE'
          : 'UPCOMING';
    tasks.push(
      buildWorkflowTask({
        actionHref: approvalHref,
        completedAt: toIsoOrNull(proposal?.academicAffairsReviewedAt),
        createdAt: toIsoOrNull(proposal?.proposedAt ?? primaryCycle?.createdAt) ?? baseCreated,
        cycleId,
        cycleName,
        dueDate: null,
        program,
        requiresMyAction: step4State === 'ACTIVE',
        stage: 'ACADEMIC_AFFAIRS_REVIEW',
        stageState: step4State,
        stepOrder: 4,
        subtitle: hasCycle ? 'Phòng Đào tạo duyệt' : 'Sau bước trình duyệt',
        title: 'Duyệt & trình Ban Giám hiệu',
        totalSteps,
      }),
    );

    const step5State: WorkflowTaskState = !hasCycle
      ? 'UPCOMING'
      : RECTOR_DECIDED_SET.has(proposalStatus)
        ? 'COMPLETED'
        : proposalStatus === 'SUBMITTED_TO_RECTOR'
          ? 'ACTIVE'
          : 'UPCOMING';
    tasks.push(
      buildWorkflowTask({
        actionHref: approvalHref,
        completedAt: toIsoOrNull(proposal?.rectorReviewedAt),
        createdAt:
          toIsoOrNull(proposal?.academicAffairsReviewedAt ?? primaryCycle?.createdAt) ??
          baseCreated,
        cycleId,
        cycleName,
        dueDate: null,
        program,
        requiresMyAction: step5State === 'ACTIVE',
        stage: 'RECTOR_APPROVAL',
        stageState: step5State,
        stepOrder: 5,
        subtitle: hasCycle ? 'Ban Giám hiệu duyệt' : 'Sau bước Phòng Đào tạo',
        title: 'Phê duyệt danh sách',
        totalSteps,
      }),
    );
  }

  // Final Step: Công bố danh sách lớp
  const announceOrder = isSystemAdmin ? 6 : 4;
  const stepFinalState: WorkflowTaskState = !hasCycle
    ? 'UPCOMING'
    : isAnnounced
      ? 'COMPLETED'
      : isApproved
        ? 'ACTIVE'
        : 'UPCOMING';
  tasks.push(
    buildWorkflowTask({
      actionHref: classHref,
      completedAt: toIsoOrNull(primaryClass?.announcedAt),
      createdAt:
        toIsoOrNull(proposal?.academicAffairsReturnedAt ?? primaryCycle?.createdAt) ?? baseCreated,
      cycleId,
      cycleName,
      dueDate: null,
      program,
      requiresMyAction: stepFinalState === 'ACTIVE' && canAnnounceClass,
      stage: 'ANNOUNCE_CLASS',
      stageState: stepFinalState,
      stepOrder: announceOrder,
      subtitle: isAnnounced
        ? 'Đã công bố'
        : isApproved
          ? 'Sẵn sàng công bố'
          : 'Sau khi phê duyệt',
      title: primaryClass?.code
        ? `Công bố lớp ${primaryClass.code}`
        : 'Công bố danh sách lớp',
      totalSteps,
    }),
  );

  return tasks;
}

export function buildAcademicAffairsPipeline(
  program: LeanProgram,
  cycle: LeanCycle | null,
  primaryClass: EmbeddedProgramClass | null,
): TaskResponse[] {
  if (!cycle?.proposal?.status || !PROPOSAL_SUBMITTED_SET.has(cycle.proposal.status)) {
    return [];
  }

  const proposal = cycle.proposal;
  const status = proposal.status;
  const baseCreated =
    toIsoOrNull(proposal.proposedAt ?? cycle.createdAt) ?? new Date().toISOString();
  const approvalHref = `/dashboard/final-results/${cycle._id}`;
  const classLabel = primaryClass?.code ? ` lớp ${primaryClass.code}` : '';

  const step1State: WorkflowTaskState = AA_REVIEWED_SET.has(status) ? 'COMPLETED' : 'ACTIVE';
  const step2State: WorkflowTaskState = RECTOR_DECIDED_SET.has(status) ? 'COMPLETED' : 'UPCOMING';
  const step3State: WorkflowTaskState =
    status === 'APPROVED_BY_RECTOR'
      ? 'COMPLETED'
      : status === 'WAITING_ACADEMIC_AFFAIRS_RETURN'
        ? 'ACTIVE'
        : 'UPCOMING';

  return [
    buildWorkflowTask({
      actionHref: approvalHref,
      completedAt: toIsoOrNull(proposal.academicAffairsReviewedAt),
      createdAt: baseCreated,
      cycleId: cycle._id,
      cycleName: cycle.name,
      dueDate: null,
      program,
      requiresMyAction: step1State === 'ACTIVE',
      stage: 'ACADEMIC_AFFAIRS_REVIEW',
      stageState: step1State,
      stepOrder: 1,
      subtitle: 'Kiểm tra & trình duyệt',
      title: `Duyệt danh sách${classLabel}`,
      totalSteps: 3,
    }),
    buildWorkflowTask({
      actionHref: approvalHref,
      completedAt: toIsoOrNull(proposal.rectorReviewedAt),
      createdAt: toIsoOrNull(proposal.academicAffairsReviewedAt) ?? baseCreated,
      cycleId: cycle._id,
      cycleName: cycle.name,
      dueDate: null,
      program,
      requiresMyAction: false,
      stage: 'RECTOR_APPROVAL',
      stageState: step2State,
      stepOrder: 2,
      subtitle: step2State === 'COMPLETED' ? 'Đã phê duyệt' : 'Đang chờ duyệt',
      title: 'Chờ Ban Giám hiệu duyệt',
      totalSteps: 3,
    }),
    buildWorkflowTask({
      actionHref: approvalHref,
      completedAt: toIsoOrNull(proposal.academicAffairsReturnedAt),
      createdAt: toIsoOrNull(proposal.rectorReviewedAt) ?? baseCreated,
      cycleId: cycle._id,
      cycleName: cycle.name,
      dueDate: null,
      program,
      requiresMyAction: step3State === 'ACTIVE',
      stage: 'RETURN_RESULT',
      stageState: step3State,
      stepOrder: 3,
      subtitle:
        step3State === 'ACTIVE'
          ? 'Trả về đơn vị'
          : step3State === 'COMPLETED'
            ? 'Đã trả kết quả'
            : 'Sau khi phê duyệt',
      title: `Trả kết quả${classLabel}`,
      totalSteps: 3,
    }),
  ];
}

export function buildRectorPipeline(
  program: LeanProgram,
  cycle: LeanCycle | null,
  primaryClass: EmbeddedProgramClass | null,
): TaskResponse[] {
  if (!cycle?.proposal?.status || !AA_REVIEWED_SET.has(cycle.proposal.status)) {
    return [];
  }

  const proposal = cycle.proposal;
  const status = proposal.status;
  const baseCreated =
    toIsoOrNull(proposal.academicAffairsReviewedAt ?? cycle.createdAt) ?? new Date().toISOString();
  const approvalHref = `/dashboard/final-results/${cycle._id}`;
  const classLabel = primaryClass?.code ? ` lớp ${primaryClass.code}` : '';
  const step2State: WorkflowTaskState = RECTOR_DECIDED_SET.has(status) ? 'COMPLETED' : 'ACTIVE';

  return [
    buildWorkflowTask({
      actionHref: approvalHref,
      completedAt: toIsoOrNull(proposal.academicAffairsReviewedAt),
      createdAt: toIsoOrNull(proposal.proposedAt) ?? baseCreated,
      cycleId: cycle._id,
      cycleName: cycle.name,
      dueDate: null,
      program,
      requiresMyAction: false,
      stage: 'ACADEMIC_AFFAIRS_REVIEW',
      stageState: 'COMPLETED',
      stepOrder: 1,
      subtitle: 'Đã trình duyệt',
      title: 'Phòng Đào tạo trình duyệt',
      totalSteps: 2,
    }),
    buildWorkflowTask({
      actionHref: approvalHref,
      completedAt: toIsoOrNull(proposal.rectorReviewedAt),
      createdAt: baseCreated,
      cycleId: cycle._id,
      cycleName: cycle.name,
      dueDate: null,
      program,
      requiresMyAction: step2State === 'ACTIVE',
      stage: 'RECTOR_APPROVAL',
      stageState: step2State,
      stepOrder: 2,
      subtitle: step2State === 'ACTIVE' ? 'Chờ phê duyệt' : 'Đã phê duyệt',
      title: `Phê duyệt danh sách${classLabel}`,
      totalSteps: 2,
    }),
  ];
}
