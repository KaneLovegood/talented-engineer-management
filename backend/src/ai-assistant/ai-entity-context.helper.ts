import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import type { AiToolExecutionResult } from './ai-assistant.types';

export interface ParsedPageEntity {
  classId?: string;
  entityId: string;
  entityType: 'cycle' | 'application' | 'program' | 'ruleSet';
}

const RESERVED_SEGMENTS = new Set(['new', 'create', 'edit', 'members', 'faculties', 'majors']);

function isLikelyEntityId(segment: string | undefined): segment is string {
  if (!segment) {
    return false;
  }
  const clean = segment.trim();
  if (!clean || clean.length < 4 || clean.length > 80) {
    return false;
  }
  if (RESERVED_SEGMENTS.has(clean.toLowerCase())) {
    return false;
  }
  return /^[a-zA-Z0-9_-]+$/.test(clean);
}

export function parseEntityFromPath(currentPath?: string): ParsedPageEntity | null {
  if (!currentPath?.trim()) {
    return null;
  }
  const [rawPathname, rawSearch] = currentPath.trim().split('?');
  const segments = rawPathname.split('/').filter(Boolean);

  if (segments[0] !== 'dashboard') {
    return null;
  }

  const section = segments[1];
  const candidateId = segments[2];

  if ((section === 'admission-cycles' || section === 'cycles') && isLikelyEntityId(candidateId)) {
    return { entityId: candidateId, entityType: 'cycle' };
  }
  if (section === 'applications' && isLikelyEntityId(candidateId)) {
    return { entityId: candidateId, entityType: 'application' };
  }
  if (section === 'programs' && isLikelyEntityId(candidateId)) {
    const classId =
      segments[3] === 'classes' && isLikelyEntityId(segments[4]) ? segments[4] : undefined;
    return { classId, entityId: candidateId, entityType: 'program' };
  }
  if (section === 'scoring' && rawSearch) {
    const params = new URLSearchParams(rawSearch);
    const id = params.get('id') ?? undefined;
    if (isLikelyEntityId(id)) {
      return { entityId: id, entityType: 'ruleSet' };
    }
  }
  return null;
}

export interface EntityContextDeps {
  cyclesService: {
    listCycles: (user: AuthUser, query: Record<string, unknown>) => Promise<unknown>;
  };
  programsService: { listPrograms: (user: AuthUser) => Promise<unknown> };
  reviewerScope: {
    getReviewerApplicationStats: (
      user: AuthUser,
      query: { cycleId?: string; programId?: string },
    ) => Promise<unknown>;
  };
  safeCall: <T>(fn: () => Promise<T>, fallback: T) => Promise<T>;
  studentApplications: {
    getAdmissionCycles: (user: AuthUser) => Promise<unknown[]>;
    getMyApplications: (user: AuthUser) => Promise<unknown[]>;
  };
}

function extractItems<T>(raw: unknown): T[] {
  if (!raw) {
    return [];
  }
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  const items = (raw as { items?: unknown }).items;
  return Array.isArray(items) ? (items as T[]) : [];
}

export async function resolveCurrentPageEntityContext(
  deps: EntityContextDeps,
  user: AuthUser,
  currentPath?: string,
): Promise<AiToolExecutionResult | null> {
  const parsed = parseEntityFromPath(currentPath);
  if (!parsed) {
    return null;
  }

  const isStudent = user.roleCodes.includes('STUDENT');

  if (parsed.entityType === 'cycle') {
    if (isStudent) {
      const [openCycles, myApps] = await Promise.all([
        deps.safeCall(() => deps.studentApplications.getAdmissionCycles(user), []),
        deps.safeCall(() => deps.studentApplications.getMyApplications(user), []),
      ]);
      const cycle = (openCycles as Array<Record<string, unknown>>).find(
        (c) => String(c.id ?? c._id) === parsed.entityId,
      );
      if (!cycle) {
        return null;
      }
      const myApp = (myApps as Array<Record<string, unknown>>).find(
        (a) => String(a.cycleId) === parsed.entityId,
      );
      const criteria = Array.isArray(cycle.criteria) ? cycle.criteria : [];
      return {
        citations: [{ label: `Đợt đang xem: ${String(cycle.name ?? '')}`, source: 'page_entity' }],
        data: {
          applicationEndAt: cycle.applicationEndAt ?? null,
          criteriaCount: criteria.length,
          entityType: 'cycle',
          id: parsed.entityId,
          intakePaused: Boolean(cycle.intakePaused),
          myApplicationStatus: myApp ? String(myApp.status ?? '') : 'Chưa nộp hồ sơ',
          myApplicationTotalScore: myApp ? Number(myApp.totalScore ?? 0) : null,
          name: String(cycle.name ?? ''),
          roundNumber: cycle.roundNumber ?? null,
          type: cycle.type ?? null,
        },
        name: 'get_current_page_entity_context',
      };
    }

    const [cyclesRaw, statsRaw] = await Promise.all([
      deps.safeCall(() => deps.cyclesService.listCycles(user, {}), []),
      deps.safeCall(
        () => deps.reviewerScope.getReviewerApplicationStats(user, { cycleId: parsed.entityId }),
        null,
      ),
    ]);
    const cycles = extractItems<Record<string, unknown>>(cyclesRaw);
    const cycle = cycles.find((c) => String(c.id ?? c._id) === parsed.entityId);
    if (!cycle) {
      return null;
    }
    const byCycle = ((statsRaw as { byCycle?: Array<Record<string, unknown>> } | null)?.byCycle ??
      []) as Array<Record<string, unknown>>;
    const cycleStats = byCycle.find((item) => String(item.cycleId) === parsed.entityId);
    return {
      citations: [{ label: `Đợt đang xem: ${String(cycle.name ?? '')}`, source: 'page_entity' }],
      data: {
        applicationEndAt: cycle.applicationEndAt ?? null,
        applicationStats: cycleStats ?? null,
        entityType: 'cycle',
        id: parsed.entityId,
        intakePaused: Boolean(cycle.intakePaused),
        name: String(cycle.name ?? ''),
        reviewEndAt: cycle.reviewEndAt ?? null,
        status: cycle.status ?? null,
        type: cycle.type ?? null,
      },
      name: 'get_current_page_entity_context',
    };
  }

  if (parsed.entityType === 'application' && isStudent) {
    const myApps = await deps.safeCall(() => deps.studentApplications.getMyApplications(user), []);
    const app = (myApps as Array<Record<string, unknown>>).find(
      (a) => String(a.id ?? a._id) === parsed.entityId,
    );
    if (!app) {
      return null;
    }
    const items = Array.isArray(app.items) ? (app.items as Array<Record<string, unknown>>) : [];
    const needingAttention = items
      .filter((it) => it.status === 'NEEDS_SUPPLEMENT' || it.status === 'REJECTED')
      .map((it) => ({
        comment: it.reviewComment ?? it.comment ?? null,
        criterionCode: it.criterionCode,
        status: it.status,
      }));
    return {
      citations: [
        { label: `Hồ sơ đang xem: ${String(app.cycleName ?? '')}`, source: 'page_entity' },
      ],
      data: {
        cycleName: app.cycleName ?? null,
        entityType: 'application',
        id: parsed.entityId,
        itemsCount: items.length,
        itemsNeedingAttention: needingAttention,
        status: app.status ?? null,
        submittedAt: app.submittedAt ?? null,
        totalScore: app.totalScore ?? 0,
      },
      name: 'get_current_page_entity_context',
    };
  }

  if (parsed.entityType === 'program' && !isStudent) {
    const programsRaw = await deps.safeCall(() => deps.programsService.listPrograms(user), []);
    const programs = extractItems<Record<string, unknown>>(programsRaw);
    const program = programs.find((p) => String(p.id ?? p._id) === parsed.entityId);
    if (!program) {
      return null;
    }
    return {
      citations: [
        { label: `Chương trình đang xem: ${String(program.name ?? '')}`, source: 'page_entity' },
      ],
      data: {
        classId: parsed.classId ?? null,
        code: program.code ?? null,
        entityType: 'program',
        entryCohortCode: program.entryCohortCode ?? null,
        id: parsed.entityId,
        name: String(program.name ?? ''),
        status: program.status ?? null,
      },
      name: 'get_current_page_entity_context',
    };
  }

  return null;
}

export function formatPageEntitySnapshot(data: Record<string, unknown> | undefined): string | null {
  if (!data || !data.entityType) {
    return null;
  }
  const type = String(data.entityType);
  if (type === 'cycle') {
    const parts = [
      `ĐỐI TƯỢNG ĐANG MỞ TRÊN MÀN HÌNH — Đợt "${String(data.name ?? '')}"`,
      data.status ? `trạng thái: ${String(data.status)}` : '',
      data.intakePaused ? 'đang tạm dừng nhận hồ sơ' : '',
      data.myApplicationStatus ? `hồ sơ của bạn: ${String(data.myApplicationStatus)}` : '',
      data.criteriaCount !== undefined ? `${String(data.criteriaCount)} tiêu chí` : '',
    ].filter(Boolean);
    if (data.applicationStats && typeof data.applicationStats === 'object') {
      parts.push(`thống kê hồ sơ đợt này: ${JSON.stringify(data.applicationStats)}`);
    }
    return parts.join(' | ');
  }
  if (type === 'application') {
    const attn = Array.isArray(data.itemsNeedingAttention)
      ? (data.itemsNeedingAttention as Array<Record<string, unknown>>)
      : [];
    const lines = [
      `ĐỐI TƯỢNG ĐANG MỞ TRÊN MÀN HÌNH — Hồ sơ đợt "${String(data.cycleName ?? '')}" | trạng thái: ${String(data.status ?? '')} | tổng điểm: ${String(data.totalScore ?? 0)}`,
    ];
    for (const item of attn.slice(0, 4)) {
      lines.push(
        `  * Tiêu chí ${String(item.criterionCode ?? '')}: ${String(item.comment ?? 'Cần bổ sung minh chứng')}`,
      );
    }
    return lines.join('\n');
  }
  if (type === 'program') {
    return `ĐỐI TƯỢNG ĐANG MỞ TRÊN MÀN HÌNH — Chương trình "${String(data.name ?? '')}" (mã ${String(data.code ?? '')}, khóa ${String(data.entryCohortCode ?? '')}, trạng thái ${String(data.status ?? '')})`;
  }
  return null;
}

export function buildPersonalReminderProposal(
  args: Record<string, unknown>,
): AiToolExecutionResult {
  const rawType = String(args.type ?? 'CREATE_TASK').toUpperCase();
  const type: 'CREATE_TASK' | 'CREATE_CALENDAR_EVENT' =
    rawType === 'CREATE_CALENDAR_EVENT' ? 'CREATE_CALENDAR_EVENT' : 'CREATE_TASK';
  const rawTitle = typeof args.title === 'string' ? args.title.trim() : '';
  const title = rawTitle.length > 160 ? `${rawTitle.slice(0, 160)}...` : rawTitle;
  if (!title) {
    return {
      data: { error: 'Thiếu tiêu đề nhiệm vụ hoặc sự kiện nhắc lịch.' },
      name: 'propose_personal_reminder',
    };
  }

  const toIsoOrNull = (val: unknown): string | null => {
    if (typeof val !== 'string' || !val.trim()) {
      return null;
    }
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };

  const dueDate = toIsoOrNull(args.dueDate);
  const startTime =
    toIsoOrNull(args.startTime) ??
    dueDate ??
    (type === 'CREATE_CALENDAR_EVENT' ? new Date(Date.now() + 86_400_000).toISOString() : null);
  const endTime =
    toIsoOrNull(args.endTime) ??
    (startTime ? new Date(new Date(startTime).getTime() + 3_600_000).toISOString() : null);
  const rawLoc = typeof args.location === 'string' ? args.location.trim() : '';
  const location = rawLoc ? rawLoc.slice(0, 120) : null;

  const pendingAction = {
    dueDate: type === 'CREATE_TASK' ? dueDate : null,
    endTime: type === 'CREATE_CALENDAR_EVENT' ? endTime : null,
    id: uuidv7(),
    location: type === 'CREATE_CALENDAR_EVENT' ? location : null,
    startTime: type === 'CREATE_CALENDAR_EVENT' ? startTime : null,
    status: 'pending' as const,
    title,
    type,
  };

  return {
    data: {
      message:
        'Đã tạo thẻ đề xuất nhắc việc chờ người dùng bấm Xác nhận trên giao diện. Hãy thông báo ngắn gọn để họ kiểm tra và bấm Xác nhận.',
      pendingAction,
    },
    name: 'propose_personal_reminder',
    pendingAction,
  };
}
