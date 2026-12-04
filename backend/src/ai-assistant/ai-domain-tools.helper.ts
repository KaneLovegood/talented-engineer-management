import type {
  ActiveCycleCriterionResponse,
  ActiveCycleResponse,
  StudentApplicationResponse,
} from '../achievements/achievement.types';
import type { StudentApplicationQueryService } from '../achievements/services/student-application-query.service';
import type { AuthUser } from '../auth/auth.types';
import type { ProgramCyclesService } from '../cycles/program-cycles.service';
import type { NotificationsService } from '../notifications/notifications.service';
import { scoreCriterion } from '../scoring/criterion-scoring';
import type { ScoringService } from '../scoring/scoring.service';
import type { CalendarService } from '../user-workspace/services/calendar.service';
import type { TasksService } from '../user-workspace/services/tasks.service';
import type { AiToolExecutionResult } from './ai-assistant.types';
import { normalizeVietnameseText } from './ai-knowledge.data';
import { sanitizeUntrustedPayload } from './ai-security-guard';

export interface DomainToolDeps {
  calendarService?: CalendarService;
  cyclesService: ProgramCyclesService;
  notificationsService: NotificationsService;
  safeCall: <T>(fn: () => Promise<T>, fallback: T) => Promise<T>;
  scoringService?: ScoringService;
  studentApplications: StudentApplicationQueryService;
  tasksService?: TasksService;
}

interface StaffCycleLike {
  applicationEndAt?: string | null;
  applicationStartAt?: string | null;
  id?: string;
  intakePaused?: boolean;
  name?: string;
  programId?: string;
  proposal?: { status?: string } | null;
  reviewEndAt?: string | null;
  scoringRuleSetVersionId?: string | null;
  status?: string;
  type?: string;
}

function truncate(text: string | null | undefined, max: number): string | null {
  if (!text) {
    return null;
  }
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max)}...` : clean;
}

function extractItems<T>(raw: T[] | { items: T[] } | null | undefined): T[] {
  if (!raw) {
    return [];
  }
  return Array.isArray(raw) ? raw : raw.items;
}

function pickCycleByQuery<T extends { id?: string; name?: string; programName?: string }>(
  cycles: T[],
  cycleQuery?: string,
): T | undefined {
  if (!cycles.length) {
    return undefined;
  }
  if (!cycleQuery?.trim()) {
    return cycles[0];
  }
  const needle = normalizeVietnameseText(cycleQuery).trim();
  const matched = cycles.find((c) => {
    const hay = normalizeVietnameseText(`${c.id ?? ''} ${c.name ?? ''} ${c.programName ?? ''}`);
    return hay.includes(needle);
  });
  return matched ?? cycles[0];
}

function summarizeCriterionForPrompt(c: ActiveCycleCriterionResponse) {
  const methods = (c.scoring?.groups ?? []).map((g) => g.method);
  return {
    code: c.code,
    condition: truncate(c.condition, 180),
    description: truncate(c.description, 180),
    evidence: truncate(c.evidence, 180),
    fields: (c.inputSchema ?? []).slice(0, 6).map((f) => ({
      key: f.key,
      label: f.label,
      options: f.options?.slice(0, 8),
      type: f.type,
    })),
    isMandatory: c.isMandatory,
    maxScore: c.maxScore ?? null,
    name: c.name,
    pointsDescription: truncate(c.pointsDescription, 220),
    scoringMethods: Array.from(new Set(methods)),
    weight: c.weight ?? 1,
  };
}

export async function runCycleDetailsAndCriteriaTool(
  deps: DomainToolDeps,
  user: AuthUser,
  cycleQuery?: string,
): Promise<AiToolExecutionResult> {
  const isStudent = user.roleCodes.includes('STUDENT');

  if (isStudent) {
    const cycles = await deps.safeCall(() => deps.studentApplications.getAdmissionCycles(user), []);
    const target = pickCycleByQuery<ActiveCycleResponse>(cycles, cycleQuery);
    if (!target) {
      return {
        citations: [{ label: 'Đợt xét tuyển KSTN', source: 'cycles' }],
        data: {
          cyclesCount: 0,
          message: 'Hiện chưa có đợt xét tuyển đang mở phù hợp với ngành và khóa của bạn.',
        },
        name: 'get_cycle_details_and_criteria',
        suggestedActions: [{ href: '/dashboard/cycles', label: 'Xem đợt xét tuyển' }],
      };
    }

    return {
      citations: [{ label: `Đợt: ${target.name}`, source: 'cycle_criteria' }],
      data: sanitizeUntrustedPayload({
        availableCycles: cycles.slice(0, 5).map((c) => ({ id: c.id, name: c.name })),
        cycle: {
          applicationEndAt: target.applicationEndAt,
          applicationStartAt: target.applicationStartAt,
          criteriaCount: target.criteria.length,
          id: target.id,
          intakePaused: target.intakePaused,
          name: target.name,
          programName: target.programName ?? null,
          roundNumber: target.roundNumber,
          scoringRuleSetTitle: target.scoringRuleSet?.title ?? null,
          type: target.type,
        },
        criteria: target.criteria.slice(0, 12).map(summarizeCriterionForPrompt),
      }),
      name: 'get_cycle_details_and_criteria',
      suggestedActions: [{ href: '/dashboard/cycles', label: 'Mở Đợt xét tuyển' }],
    };
  }

  const permSet = new Set(user.permissions ?? []);
  const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  if (!isSysAdmin && !permSet.has('PROGRAM_CYCLE_READ')) {
    return {
      data: { error: 'Tài khoản của bạn không có quyền xem chi tiết đợt xét duyệt.' },
      name: 'get_cycle_details_and_criteria',
    };
  }

  const rawCycles = await deps.safeCall(() => deps.cyclesService.listCycles(user, {}), []);
  const cycles = extractItems(rawCycles as StaffCycleLike[] | { items: StaffCycleLike[] });
  const activeFirst = [
    ...cycles.filter((c) => c.status === 'IN_PROGRESS'),
    ...cycles.filter((c) => c.status !== 'IN_PROGRESS'),
  ];
  const target = pickCycleByQuery(activeFirst, cycleQuery);
  if (!target?.id) {
    return {
      data: { cyclesCount: 0, message: 'Không tìm thấy đợt xét duyệt nào trong phạm vi của bạn.' },
      name: 'get_cycle_details_and_criteria',
      suggestedActions: [{ href: '/dashboard/admission-cycles', label: 'Mở Đợt xét duyệt' }],
    };
  }

  const cycleId = target.id;
  const detail = await deps.safeCall(() => deps.cyclesService.getCycle(user, cycleId), null);
  const versionId =
    (detail as { scoringRuleSetVersionId?: string | null } | null)?.scoringRuleSetVersionId ??
    target.scoringRuleSetVersionId ??
    null;

  const canReadCriteria = isSysAdmin || permSet.has('CRITERIA_READ');
  const scoringService = deps.scoringService;
  const criteriaList =
    versionId && canReadCriteria && scoringService
      ? await deps.safeCall(() => scoringService.listCriteria(user, versionId), [])
      : [];

  return {
    citations: [{ label: `Đợt: ${target.name ?? target.id}`, source: 'cycle_criteria' }],
    data: sanitizeUntrustedPayload({
      criteria: criteriaList.slice(0, 12).map((c) => ({
        code: c.code,
        description: truncate(c.description, 200),
        isMandatory: c.isMandatory,
        maxScore: c.maxScore,
        name: c.name,
        scoringMethods: Array.from(new Set((c.scoring?.groups ?? []).map((g) => g.method))),
        weight: c.weight,
      })),
      cycle: {
        applicationEndAt: target.applicationEndAt ?? null,
        applicationStartAt: target.applicationStartAt ?? null,
        criterionCount:
          (detail as { criterionCount?: number | null } | null)?.criterionCount ?? null,
        id: target.id,
        intakePaused: target.intakePaused ?? false,
        name: target.name ?? null,
        proposalStatus: target.proposal?.status ?? null,
        reviewEndAt: target.reviewEndAt ?? null,
        scoringRuleSetName:
          (detail as { scoringRuleSetName?: string | null } | null)?.scoringRuleSetName ?? null,
        status: target.status ?? null,
        type: target.type ?? null,
      },
    }),
    name: 'get_cycle_details_and_criteria',
    suggestedActions: [
      { href: '/dashboard/admission-cycles', label: 'Mở Đợt xét duyệt' },
      ...(canReadCriteria ? [{ href: '/dashboard/scoring', label: 'Xem Tiêu chí đánh giá' }] : []),
    ],
  };
}

function parseEstimatorEntries(rawEntries: unknown): Record<string, Record<string, unknown>> {
  let obj: unknown = rawEntries;
  if (typeof rawEntries === 'string') {
    try {
      obj = JSON.parse(rawEntries);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return {};
  }
  const normalized: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      normalized[k.toUpperCase()] = v as Record<string, unknown>;
    } else if (v !== undefined && v !== null) {
      normalized.__FLAT__ = { ...(normalized.__FLAT__ ?? {}), [k]: v };
    }
  }
  return normalized;
}

export async function runEstimateStudentScoreTool(
  deps: DomainToolDeps,
  user: AuthUser,
  args: { cycleQuery?: string; entries?: unknown },
): Promise<AiToolExecutionResult> {
  if (!user.roleCodes.includes('STUDENT')) {
    return {
      data: { error: 'Công cụ ước tính điểm chỉ dành cho tài khoản sinh viên.' },
      name: 'estimate_student_score',
    };
  }

  const cycles = await deps.safeCall(() => deps.studentApplications.getAdmissionCycles(user), []);
  const target = pickCycleByQuery<ActiveCycleResponse>(cycles, args.cycleQuery);
  if (!target) {
    return {
      data: { error: 'Hiện không có đợt xét tuyển đang mở phù hợp để ước tính điểm.' },
      name: 'estimate_student_score',
      suggestedActions: [{ href: '/dashboard/cycles', label: 'Xem đợt xét tuyển' }],
    };
  }

  const parsedEntries = parseEstimatorEntries(args.entries);
  const flatValues = parsedEntries.__FLAT__ ?? {};
  const breakdown: Array<Record<string, unknown>> = [];
  let totalEstimated = 0;
  let totalMaxWeighted = 0;
  let hasDisqualified = false;

  for (const criterion of target.criteria) {
    const codeKey = criterion.code.toUpperCase();
    const attrs = { ...flatValues, ...(parsedEntries[codeKey] ?? {}) };
    const maxScore = Number(criterion.maxScore ?? 0);
    const weight = Number(criterion.weight ?? 1);
    totalMaxWeighted += maxScore * weight;

    if (!criterion.scoring?.groups?.length || Object.keys(attrs).length === 0) {
      breakdown.push({
        criterionCode: criterion.code,
        criterionName: criterion.name,
        estimatedScore: 0,
        maxWeightedScore: maxScore * weight,
        status: 'chua_cung_cap_hoac_cham_thu_cong',
      });
      continue;
    }

    const row = scoreCriterion(
      {
        _id: criterion.code,
        code: criterion.code,
        inputSchema: criterion.inputSchema ?? [],
        maxScore,
        name: criterion.name,
        scoring: criterion.scoring,
        weight,
      },
      [{ achievementSnapshot: { attributes: attrs } }],
    );

    totalEstimated += row.score;
    if (row.disqualified) {
      hasDisqualified = true;
    }

    breakdown.push({
      criterionCode: criterion.code,
      criterionName: criterion.name,
      disqualified: row.disqualified,
      estimatedScore: row.score,
      fellBack: row.fellBack,
      maxWeightedScore: row.maxWeightedScore,
    });
  }

  return {
    citations: [{ label: `Ước tính điểm (${target.name})`, source: 'score_estimator' }],
    data: sanitizeUntrustedPayload({
      breakdown,
      cycleName: target.name,
      disclaimer:
        'Đây là điểm ước tính tham khảo dựa trên công thức tự động của đợt; điểm chính thức phụ thuộc vào kết quả thẩm định minh chứng của Hội đồng KSTN.',
      hasDisqualified,
      totalEstimatedScore: Math.round(totalEstimated * 100) / 100,
      totalMaxWeightedScore: Math.round(totalMaxWeighted * 100) / 100,
    }),
    name: 'estimate_student_score',
    suggestedActions: [{ href: '/dashboard/cycles', label: 'Mở Đợt xét tuyển' }],
  };
}

export async function runApplicationReviewDetailsTool(
  deps: DomainToolDeps,
  user: AuthUser,
  cycleQuery?: string,
): Promise<AiToolExecutionResult> {
  const isStudent = user.roleCodes.includes('STUDENT');

  if (isStudent) {
    const apps = await deps.safeCall(() => deps.studentApplications.getMyApplications(user), []);
    if (!apps.length) {
      return {
        citations: [{ label: 'Hồ sơ của bạn', source: 'applications' }],
        data: { count: 0, message: 'Bạn chưa tạo hoặc nộp hồ sơ xét tuyển nào.' },
        name: 'get_application_review_details',
        suggestedActions: [{ href: '/dashboard/cycles', label: 'Xem đợt xét tuyển' }],
      };
    }

    const detailed = apps.slice(0, 4).map((app: StudentApplicationResponse) => ({
      attemptNumber: app.attemptNumber,
      canEdit: app.canEdit,
      canSubmit: app.canSubmit,
      cycleName: app.cycleName ?? null,
      decisionReason: truncate(app.decisionReason, 240),
      programName: app.programName ?? null,
      requiresCriteriaResubmission: app.requiresCriteriaResubmission,
      selections: (app.selections ?? []).slice(0, 12).map((sel) => ({
        criterionCode: sel.criterionCode,
        items: (sel.items ?? []).slice(0, 4).map((item) => ({
          reviewStatus: item.reviewStatus ?? 'PENDING',
          reviewerComment: truncate(
            typeof item.reviewerComment === 'string' ? item.reviewerComment : null,
            220,
          ),
        })),
      })),
      status: app.status,
      submittedAt: app.submittedAt ?? null,
      totalScore: app.totalScore ?? 0,
    }));

    return {
      citations: [{ label: 'Chi tiết hồ sơ xét tuyển của bạn', source: 'applications' }],
      data: sanitizeUntrustedPayload({ applications: detailed, count: apps.length }),
      name: 'get_application_review_details',
      suggestedActions: [{ href: '/dashboard/applications', label: 'Mở Hồ sơ xét tuyển' }],
    };
  }

  const permSet = new Set(user.permissions ?? []);
  const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  if (!isSysAdmin && !permSet.has('PROGRAM_CYCLE_READ')) {
    return {
      data: { error: 'Tài khoản không có quyền xem danh sách hồ sơ xét duyệt.' },
      name: 'get_application_review_details',
    };
  }

  const rawCycles = await deps.safeCall(() => deps.cyclesService.listCycles(user, {}), []);
  const cycles = extractItems(rawCycles as StaffCycleLike[] | { items: StaffCycleLike[] });
  const activeFirst = [
    ...cycles.filter((c) => c.status === 'IN_PROGRESS'),
    ...cycles.filter((c) => c.status !== 'IN_PROGRESS'),
  ];
  const target = pickCycleByQuery(activeFirst, cycleQuery);
  if (!target?.id) {
    return {
      data: { message: 'Không tìm thấy đợt xét duyệt nào trong phạm vi phụ trách.' },
      name: 'get_application_review_details',
      suggestedActions: [{ href: '/dashboard/admission-cycles', label: 'Mở Đợt xét duyệt' }],
    };
  }

  const cycleId = target.id;
  const apps = await deps.safeCall(() => deps.cyclesService.listApplications(user, cycleId), []);
  const priorityApps = apps
    .filter(
      (a) =>
        a.status === 'PENDING' || a.status === 'NEEDS_SUPPLEMENT' || a.requiresCriteriaResubmission,
    )
    .slice(0, 10)
    .map((a) => ({
      attemptNumber: a.attemptNumber,
      requiresCriteriaResubmission: a.requiresCriteriaResubmission,
      status: a.status,
      studentCode: a.studentCode,
      studentName: a.studentName,
    }));

  return {
    citations: [{ label: `Hồ sơ đợt ${target.name ?? target.id}`, source: 'cycle_applications' }],
    data: sanitizeUntrustedPayload({
      cycleName: target.name ?? null,
      needsSupplementCount: apps.filter((a) => a.status === 'NEEDS_SUPPLEMENT').length,
      pendingCount: apps.filter((a) => a.status === 'PENDING').length,
      priorityQueue: priorityApps,
      resubmittedCount: apps.filter((a) => a.requiresCriteriaResubmission).length,
      totalApplications: apps.length,
    }),
    name: 'get_application_review_details',
    suggestedActions: [
      { href: '/dashboard/applications', label: 'Mở Hồ sơ xét duyệt' },
      { href: '/dashboard/admission-cycles', label: 'Mở Đợt xét duyệt' },
    ],
  };
}

export async function runScheduleAndNotificationsTool(
  deps: DomainToolDeps,
  user: AuthUser,
): Promise<AiToolExecutionResult> {
  const now = new Date();
  const in14Days = new Date(now.getTime() + 14 * 86_400_000);

  const { calendarService, tasksService } = deps;
  const [calendarItems, tasks, notifications] = await Promise.all([
    calendarService
      ? deps.safeCall(() => calendarService.listRange(user, now, in14Days), [])
      : Promise.resolve([]),
    tasksService ? deps.safeCall(() => tasksService.list(user), []) : Promise.resolve([]),
    deps.safeCall(() => deps.notificationsService.listForUser(user), []),
  ]);

  const pendingTasks = tasks.filter((t) => !t.isCompleted).slice(0, 8);
  const unreadNotifications = notifications.filter((n) => !n.read).slice(0, 6);

  return {
    citations: [
      { label: 'Lịch & Nhiệm vụ cá nhân', source: 'user_workspace' },
      { label: 'Thông báo hệ thống', source: 'notifications' },
    ],
    data: sanitizeUntrustedPayload({
      pendingTasks: pendingTasks.map((t) => ({
        dueDate: t.dueDate,
        title: truncate(t.title, 120),
      })),
      pendingTasksCount: tasks.filter((t) => !t.isCompleted).length,
      unreadNotifications: unreadNotifications.map((n) => ({
        createdAt: n.createdAt,
        message: truncate(n.message, 160),
        title: truncate(n.title, 100),
      })),
      unreadNotificationsCount: notifications.filter((n) => !n.read).length,
      upcomingEventsNext14Days: calendarItems.slice(0, 10).map((e) => ({
        milestoneType: e.milestoneType,
        programName: e.programName,
        source: e.source,
        startTime: e.startTime,
        title: truncate(e.title, 120),
      })),
    }),
    name: 'get_my_schedule_and_notifications',
    suggestedActions: [
      { href: '/dashboard/calendar', label: 'Mở Lịch cá nhân' },
      { href: '/dashboard/notifications', label: 'Xem Thông báo' },
    ],
  };
}
