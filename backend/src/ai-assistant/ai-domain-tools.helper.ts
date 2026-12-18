import type { StudentApplicationResponse } from '../achievements/achievement.types';
import type { StudentApplicationQueryService } from '../achievements/services/student-application-query.service';
import type { AuthUser } from '../auth/auth.types';
import type { ProgramCyclesService } from '../cycles/program-cycles.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { ScoringService } from '../scoring/scoring.service';
import type { CalendarService } from '../user-workspace/services/calendar.service';
import type { TasksService } from '../user-workspace/services/tasks.service';
import {
  selectAdmissionCycle,
  summarizeAdmissionCriterion,
  unresolvedAdmissionCycle,
} from './ai-admission-advice.helper';
import type { AiToolExecutionResult } from './ai-assistant.types';
import { normalizeVietnameseText } from './ai-knowledge.data';
import { sanitizeUntrustedPayload } from './ai-security-guard';

export { runEstimateStudentScoreTool } from './ai-score-estimator.helper';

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

export async function runCycleDetailsAndCriteriaTool(
  deps: DomainToolDeps,
  user: AuthUser,
  cycleQuery?: string,
  contextQuery?: string,
): Promise<AiToolExecutionResult> {
  const isStudent = user.roleCodes.includes('STUDENT');

  if (isStudent) {
    const cycles = await deps.safeCall(() => deps.studentApplications.getAdmissionCycles(user), []);
    const target = selectAdmissionCycle(cycles, cycleQuery, contextQuery);
    if (!target) {
      return {
        citations: [{ label: 'Đợt xét tuyển KSTN', source: 'cycles' }],
        data: sanitizeUntrustedPayload(unresolvedAdmissionCycle(cycles)),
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
          isExpired: target.isExpired,
          status: target.status,
          name: target.name,
          programName: target.programName ?? null,
          roundNumber: target.roundNumber,
          scoringRuleSetTitle: target.scoringRuleSet?.title ?? null,
          type: target.type,
        },
        criteria: target.criteria.map(summarizeAdmissionCriterion),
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
  const target =
    pickCycleByQuery(activeFirst, cycleQuery) ??
    (contextQuery
      ? activeFirst.find((c) => {
          const name = normalizeVietnameseText(c.name ?? '')
            .replaceAll(/[^a-z0-9]+/g, ' ')
            .trim();
          const ctx = ` ${normalizeVietnameseText(contextQuery).replaceAll(/[^a-z0-9]+/g, ' ')} `;
          return name.length >= 4 && ctx.includes(` ${name} `);
        })
      : undefined);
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
      criteria: criteriaList.slice(0, 14).map((c) => {
        const extra = c as unknown as Record<string, unknown>;
        return {
          code: c.code,
          condition: typeof extra.condition === 'string' ? truncate(extra.condition, 200) : null,
          creditConfig: extra.creditConfig ?? null,
          description: truncate(c.description, 200),
          evidence: typeof extra.evidence === 'string' ? truncate(extra.evidence, 160) : null,
          gpaConfig: extra.gpaConfig ?? null,
          isMandatory: c.isMandatory,
          maxScore: c.maxScore,
          name: c.name,
          professionalTrainingConfig: extra.professionalTrainingConfig ?? null,
          scoring: c.scoring ?? null,
          scoringMethods: Array.from(new Set((c.scoring?.groups ?? []).map((g) => g.method))),
          weight: c.weight,
        };
      }),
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
