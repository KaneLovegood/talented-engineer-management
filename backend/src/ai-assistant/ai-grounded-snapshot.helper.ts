import { formatPageEntitySnapshot } from './ai-entity-context.helper';

export const COMPACT_SNAPSHOT_CHAR_LIMIT = 2000;
export const RICH_SNAPSHOT_CHAR_LIMIT = 4800;

function formatDateCompact(raw: unknown): string {
  if (!raw) {
    return 'chưa rõ';
  }
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) {
    return String(raw);
  }
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const SNAPSHOT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  APPROVED: 'Đã duyệt / Trúng tuyển',
  CLASS_ASSIGNED: 'Đã xếp lớp',
  COMPLETED: 'Đã hoàn thành',
  CONTINUED: 'Đủ điều kiện chuyển tiếp',
  DRAFT: 'Bản nháp',
  ENDED: 'Đã kết thúc',
  IN_PROGRESS: 'Đang diễn ra',
  NEEDS_SUPPLEMENT: 'Yêu cầu bổ sung minh chứng',
  PENDING: 'Đang chờ xét duyệt',
  PROPOSED: 'Đang trình phê duyệt',
  REJECTED: 'Không đạt / Từ chối',
  SUBMITTED: 'Đã nộp',
  UNDER_REVIEW: 'Đang thẩm định',
};

const SNAPSHOT_ENUM_TOKEN_RE = new RegExp(
  `\\b(${Object.keys(SNAPSHOT_STATUS_LABELS).join('|')})\\b`,
  'g',
);

function labelStatusVi(raw: unknown): string {
  const key = String(raw ?? '').trim();
  return SNAPSHOT_STATUS_LABELS[key] ?? (key || 'chưa rõ');
}

function translateSnapshotEnums(text: string): string {
  return text.replaceAll(SNAPSHOT_ENUM_TOKEN_RE, (token) => SNAPSHOT_STATUS_LABELS[token] ?? token);
}

function truncateExcerpt(raw: string, maxChars: number): string {
  const clean = raw.trim();
  if (clean.length <= maxChars) {
    return clean;
  }
  const cut = clean.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf('\n'), cut.lastIndexOf(' '));
  const safeCut = lastBreak > Math.floor(maxChars * 0.8) ? cut.slice(0, lastBreak) : cut;
  return `${safeCut.trimEnd()}...`;
}

function formatSelectionLines(
  selections: Array<Record<string, unknown>>,
  isRich: boolean,
): string[] {
  const out: string[] = [];
  for (const sel of selections.slice(0, isRich ? 6 : 3)) {
    const code = String(sel.criterionCode ?? '');
    const selItems = (sel.items as Array<Record<string, unknown>>) ?? [];
    if (selItems.length === 0) {
      out.push(`  * ${code}: chưa có mục minh chứng`);
      continue;
    }
    for (const item of selItems.slice(0, isRich ? 2 : 1)) {
      const status = labelStatusVi(item.reviewStatus ?? item.status);
      const comment = item.reviewerComment ?? item.comment;
      out.push(`  * ${code}: ${status}${comment ? ` — Nhận xét: ${String(comment)}` : ''}`);
    }
  }
  return out;
}

function formatLegacyReviewItems(items: Array<Record<string, unknown>>, isRich: boolean): string[] {
  return items.slice(0, isRich ? 6 : 3).map((it) => {
    const scoreText = it.score === undefined ? '' : ` (${String(it.score)}đ)`;
    const commentText = it.comment ? ` — Nhận xét: ${String(it.comment)}` : '';
    return `  * ${String(it.criterionCode ?? '')}: ${labelStatusVi(it.status)}${scoreText}${commentText}`;
  });
}

function formatStaffPrioritySnapshot(
  reviewData: Record<string, unknown>,
  priorityQueue: Array<Record<string, unknown>>,
  isRich: boolean,
): string[] {
  const cycleLabel = reviewData.cycleName ? ` đợt "${String(reviewData.cycleName)}"` : '';
  const countsPart =
    reviewData.totalApplications === undefined
      ? ''
      : ` (Tổng ${String(reviewData.totalApplications)}, Chờ duyệt: ${String(reviewData.pendingCount ?? 0)}, Cần bổ sung: ${String(reviewData.needsSupplementCount ?? 0)}, Nộp lại: ${String(reviewData.resubmittedCount ?? 0)})`;
  const lines = [`Danh sách hồ sơ ưu tiên xử lý${cycleLabel}${countsPart}:`];
  for (const p of priorityQueue.slice(0, isRich ? 6 : 3)) {
    const cycleSuffix = p.cycleName ? ` — Đợt ${String(p.cycleName)}` : '';
    const resubmitTag = p.requiresCriteriaResubmission ? ' [Vừa nộp lại]' : '';
    lines.push(
      `- ${String(p.studentName ?? '')} (${String(p.studentCode ?? '')})${cycleSuffix}: ${labelStatusVi(p.status)}${resubmitTag}`,
    );
  }
  return lines;
}

function formatStudentReviewApps(apps: Array<Record<string, unknown>>, isRich: boolean): string[] {
  const lines = ['Chi tiết thẩm định hồ sơ cá nhân:'];
  for (const app of apps.slice(0, isRich ? 3 : 2)) {
    const reason = app.decisionReason ? ` | Lý do: ${String(app.decisionReason)}` : '';
    lines.push(
      `- "${String(app.cycleName ?? '')}": ${labelStatusVi(app.status)}, tổng điểm ${String(app.totalScore ?? 0)}${reason}`,
    );
    const selections = (app.selections as Array<Record<string, unknown>>) ?? [];
    if (selections.length > 0) {
      lines.push(...formatSelectionLines(selections, isRich));
    } else {
      lines.push(
        ...formatLegacyReviewItems((app.items as Array<Record<string, unknown>>) ?? [], isRich),
      );
    }
  }
  return lines;
}

function formatReviewSnapshot(
  reviewData: Record<string, unknown> | undefined,
  isRich: boolean,
): string[] {
  if (!reviewData) {
    return [];
  }
  const apps = (reviewData.applications as Array<Record<string, unknown>>) ?? [];
  if (apps.length > 0) {
    return formatStudentReviewApps(apps, isRich);
  }

  const priorityQueue =
    (reviewData.priorityQueue as Array<Record<string, unknown>>) ??
    (reviewData.priorityApplications as Array<Record<string, unknown>>) ??
    [];
  if (priorityQueue.length > 0 || reviewData.totalApplications !== undefined) {
    return formatStaffPrioritySnapshot(reviewData, priorityQueue, isRich);
  }

  const message = typeof reviewData.message === 'string' ? reviewData.message.trim() : '';
  return message ? [`Chi tiết hồ sơ: ${message}`] : [];
}

interface StaffProgramsSummarySnapshot {
  activeCount?: number;
  recentPrograms?: Array<{
    code?: string | null;
    entryCohortCode?: string | null;
    name?: string | null;
    status?: string | null;
  }>;
  total?: number;
}

function formatStaffStatusSnapshot(
  appStats: { byStatus?: Record<string, number>; total?: number } | undefined,
  cyclesSummary:
    | {
        inProgressCount?: number;
        recentCycles?: Array<{ name?: string; reviewEndAt?: string | null; status?: string }>;
        total?: number;
      }
    | undefined,
  programsSummary: StaffProgramsSummarySnapshot | undefined,
  isRich: boolean,
): string[] {
  const byStatus = appStats?.byStatus ?? {};
  const lines: string[] = [];
  if (programsSummary && (programsSummary.total ?? 0) > 0) {
    lines.push(
      `Chương trình KSTN trong phạm vi: Tổng ${String(programsSummary.total ?? 0)} (Đang hoạt động: ${String(programsSummary.activeCount ?? 0)}).`,
    );
    for (const prog of (programsSummary.recentPrograms ?? []).slice(0, isRich ? 6 : 4)) {
      const meta = [
        prog.code ? `Mã ${prog.code}` : '',
        prog.entryCohortCode ? `Khóa ${prog.entryCohortCode}` : '',
        prog.status ? labelStatusVi(prog.status) : '',
      ]
        .filter(Boolean)
        .join(', ');
      lines.push(`  - ${String(prog.name ?? '')}${meta ? ` (${meta})` : ''}`);
    }
  }
  lines.push(
    `Thống kê phạm vi: ${String(cyclesSummary?.total ?? 0)} đợt (${String(cyclesSummary?.inProgressCount ?? 0)} đang diễn ra), ${String(appStats?.total ?? 0)} hồ sơ (Chờ duyệt: ${String(byStatus.PENDING ?? 0)}, Cần bổ sung: ${String(byStatus.NEEDS_SUPPLEMENT ?? 0)}, Đã duyệt: ${String(byStatus.APPROVED ?? 0)}, Từ chối: ${String(byStatus.REJECTED ?? 0)}).`,
  );
  for (const cyc of (cyclesSummary?.recentCycles ?? []).slice(0, isRich ? 5 : 3)) {
    lines.push(
      `  - Đợt ${String(cyc.name ?? '')} (${labelStatusVi(cyc.status)}, hạn duyệt ${formatDateCompact(cyc.reviewEndAt)})`,
    );
  }
  return lines;
}

function formatStudentApplicationLines(
  applications: Array<{
    cycleName?: string;
    itemsNeedingAttention?: Array<{ comment?: string | null; criterionCode: string }>;
    status?: string;
    totalScore?: number;
  }>,
  isRich: boolean,
): string[] {
  const lines: string[] = [];
  for (const app of applications.slice(0, isRich ? 5 : 3)) {
    lines.push(
      `  - Hồ sơ "${String(app.cycleName ?? '')}": ${labelStatusVi(app.status)}, điểm ${String(app.totalScore ?? 0)}`,
    );
    for (const item of (app.itemsNeedingAttention ?? []).slice(0, isRich ? 4 : 2)) {
      const commentText = item.comment?.trim() ? item.comment : 'Cần bổ sung minh chứng';
      lines.push(`    * Tiêu chí ${item.criterionCode}: ${commentText}`);
    }
  }
  return lines;
}

function formatStudentStatusSnapshot(
  statusObj: Record<string, unknown>,
  isRich: boolean,
): string[] {
  const openCycles = statusObj.openCycles as
    Array<{ applicationEndAt?: string; intakePaused?: boolean; name?: string }> | undefined;
  const applications = statusObj.applications as
    | Array<{
        cycleName?: string;
        itemsNeedingAttention?: Array<{ comment?: string | null; criterionCode: string }>;
        status?: string;
        totalScore?: number;
      }>
    | undefined;
  if (!openCycles && !applications) {
    return [];
  }

  const warehouse = statusObj.achievementWarehouse as
    { approvedCount?: number; maxQuota?: number; totalInWarehouse?: number } | undefined;
  const myClass = statusObj.myClass as { className?: string; programName?: string } | null;
  const coordinators = statusObj.assignedCoordinators as
    Array<{ email?: string; name?: string }> | undefined;

  const lines = [
    `Sinh viên: ${String(openCycles?.length ?? 0)} đợt đang mở, ${String(applications?.length ?? 0)} hồ sơ, kho thành tích ${String(warehouse?.totalInWarehouse ?? 0)}/${String(warehouse?.maxQuota ?? 20)}.`,
  ];
  for (const cyc of (openCycles ?? []).slice(0, isRich ? 5 : 3)) {
    lines.push(
      `  - Đợt mở: ${String(cyc.name ?? '')} (hạn nộp ${formatDateCompact(cyc.applicationEndAt)}${cyc.intakePaused ? ', tạm dừng nhận' : ''})`,
    );
  }
  lines.push(...formatStudentApplicationLines(applications ?? [], isRich));
  if (myClass?.className) {
    lines.push(`  - Lớp KSTN: ${myClass.className} (${String(myClass.programName ?? '')})`);
  }
  if (coordinators && coordinators.length > 0) {
    const coordText = coordinators
      .slice(0, isRich ? 3 : 2)
      .map((c) => `${String(c.name ?? '')}${c.email ? ` (${c.email})` : ''}`)
      .join(', ');
    lines.push(`  - Điều phối viên phụ trách: ${coordText}`);
  }
  return lines;
}

function formatStatusSnapshot(statusData: unknown, isRich: boolean): string[] {
  if (!statusData || typeof statusData !== 'object') {
    return [];
  }
  const statusObj = statusData as Record<string, unknown>;
  const appStats = statusObj.applicationStats as
    { byStatus?: Record<string, number>; total?: number } | undefined;
  const cyclesSummary = statusObj.cyclesSummary as
    | {
        inProgressCount?: number;
        recentCycles?: Array<{ name?: string; reviewEndAt?: string | null; status?: string }>;
        total?: number;
      }
    | undefined;
  const programsSummary = statusObj.programsSummary as StaffProgramsSummarySnapshot | undefined;

  if (appStats || cyclesSummary || programsSummary) {
    return formatStaffStatusSnapshot(appStats, cyclesSummary, programsSummary, isRich);
  }
  return formatStudentStatusSnapshot(statusObj, isRich);
}

function formatSingleCycleCriteria(
  cyc: Record<string, unknown>,
  criteria: Array<Record<string, unknown>>,
  isRich: boolean,
): string[] {
  const pausedTag = cyc.intakePaused ? ', tạm dừng nhận' : '';
  const statusTag = cyc.status ? `, ${labelStatusVi(cyc.status)}` : '';
  const lines = [
    `- Đợt "${String(cyc.name ?? '')}" (hạn nộp ${formatDateCompact(cyc.applicationEndAt)}${statusTag}${pausedTag}, ${criteria.length} tiêu chí):`,
  ];
  for (const crit of criteria.slice(0, isRich ? 8 : 5)) {
    const mandatory = crit.isMandatory ? ' (bắt buộc)' : '';
    const condition = crit.condition ? ` — ĐK: ${String(crit.condition)}` : '';
    lines.push(
      `  * ${String(crit.name ?? crit.code ?? '')}: tối đa ${String(crit.maxScore ?? 0)} điểm, trọng số ${String(crit.weight ?? 1)}${mandatory}${condition}`,
    );
  }
  return lines;
}

function formatCycleSnapshot(
  cycleData: Record<string, unknown> | undefined,
  isRich: boolean,
): string[] {
  if (!cycleData) {
    return [];
  }
  const singleCycle = cycleData.cycle as Record<string, unknown> | undefined;
  const singleCriteria = (cycleData.criteria as Array<Record<string, unknown>>) ?? [];
  if (singleCycle) {
    return [
      'Chi tiết đợt & tiêu chí đánh giá:',
      ...formatSingleCycleCriteria(singleCycle, singleCriteria, isRich),
    ];
  }

  const cycles = (cycleData.cycles as Array<Record<string, unknown>>) ?? [];
  if (cycles.length > 0) {
    const lines = ['Chi tiết đợt & tiêu chí đánh giá:'];
    for (const cyc of cycles.slice(0, isRich ? 3 : 2)) {
      const criteria = (cyc.criteria as Array<Record<string, unknown>>) ?? [];
      lines.push(...formatSingleCycleCriteria(cyc, criteria, isRich));
    }
    return lines;
  }

  const message = typeof cycleData.message === 'string' ? cycleData.message.trim() : '';
  return message ? [`Đợt & tiêu chí: ${message}`] : [];
}

function formatScheduleSnapshot(
  scheduleData: Record<string, unknown> | undefined,
  isRich: boolean,
): string[] {
  if (!scheduleData) {
    return [];
  }
  const events =
    (scheduleData.upcomingEventsNext14Days as Array<{ startTime?: string; title?: string }>) ?? [];
  const pendingTasks =
    (scheduleData.pendingTasks as Array<{ dueDate?: string | null; title?: string }>) ?? [];
  const unreadNotifs =
    (scheduleData.unreadNotifications as Array<{ message?: string; title?: string }>) ?? [];
  const unreadCount = Number(scheduleData.unreadNotificationsCount ?? unreadNotifs.length);
  const taskCount = Number(scheduleData.pendingTasksCount ?? pendingTasks.length);
  const lines = [
    `Lịch 14 ngày tới: ${events.length} mốc/sự kiện, ${taskCount} nhiệm vụ chưa xong, ${unreadCount} thông báo chưa đọc.`,
  ];

  for (const ev of events.slice(0, isRich ? 5 : 3)) {
    lines.push(`  - Sự kiện ${formatDateCompact(ev.startTime)}: ${String(ev.title ?? '')}`);
  }
  for (const task of pendingTasks.slice(0, isRich ? 4 : 2)) {
    const due = task.dueDate ? ` (hạn ${formatDateCompact(task.dueDate)})` : '';
    lines.push(`  - Nhiệm vụ: ${String(task.title ?? '')}${due}`);
  }
  for (const notif of unreadNotifs.slice(0, isRich ? 4 : 2)) {
    const msg = notif.message ? `: ${truncateExcerpt(notif.message, isRich ? 100 : 60)}` : '';
    lines.push(`  - Thông báo chưa đọc: ${String(notif.title ?? '')}${msg}`);
  }
  return lines;
}

function formatGuidesSnapshot(
  guides: Array<{ label: string; steps: string[] }>,
  hasExactGuideMatch: boolean,
  isRich: boolean,
): string[] {
  if (!hasExactGuideMatch || guides.length === 0) {
    return [];
  }
  return [
    'Hướng dẫn thao tác chính xác trên hệ thống:',
    ...guides
      .slice(0, isRich ? 3 : 2)
      .map((guide) => `- ${guide.label}: ${guide.steps.slice(0, isRich ? 6 : 3).join(' ')}`),
  ];
}

function formatKbSnapshot(
  kbHits: Array<{ excerpt: string; heading: string }>,
  isRich: boolean,
): string[] {
  if (kbHits.length === 0) {
    return [];
  }
  const maxExcerpt = isRich ? 850 : 620;
  return [
    'Tài liệu nghiệp vụ KSTN đã truy xuất:',
    ...kbHits
      .slice(0, isRich ? 4 : 2)
      .map((hit) => `### ${hit.heading}\n${truncateExcerpt(hit.excerpt, maxExcerpt)}`),
  ];
}

function formatRulesSnapshot(rules: {
  allowedEvidenceExtensions?: string;
  contactEmail?: string;
  contactPhone?: string;
  maxEvidenceFileSizeMb?: number;
}): string[] {
  if (
    !rules.allowedEvidenceExtensions &&
    !rules.maxEvidenceFileSizeMb &&
    !rules.contactEmail &&
    !rules.contactPhone
  ) {
    return [];
  }
  const contactParts = [
    rules.contactEmail ? `email hỗ trợ ${rules.contactEmail}` : '',
    rules.contactPhone ? `SĐT ${rules.contactPhone}` : '',
  ].filter(Boolean);
  const contactSuffix = contactParts.length > 0 ? `, ${contactParts.join(', ')}` : '';
  return [
    `Quy định tệp & liên hệ: định dạng ${rules.allowedEvidenceExtensions ?? 'pdf,png,jpg,jpeg'}, tối đa ${String(rules.maxEvidenceFileSizeMb ?? 10)} MB${contactSuffix}.`,
  ];
}

function formatSystemRolesSnapshot(
  rolesData: Record<string, unknown> | undefined,
  isRich: boolean,
): string[] {
  const roles = (rolesData?.roles as Array<Record<string, unknown>>) ?? [];
  if (roles.length === 0) {
    return [];
  }
  const total = Number(rolesData?.totalRoles ?? roles.length);
  const lines = [`Danh sách vai trò trong cơ sở dữ liệu (${total} vai trò đang hoạt động):`];
  for (const r of roles.slice(0, isRich ? 20 : 12)) {
    const scope = r.scopeLabel ? ` (${String(r.scopeLabel)})` : '';
    const desc = r.description
      ? `: ${truncateExcerpt(String(r.description), isRich ? 90 : 50)}`
      : '';
    lines.push(`  - ${String(r.name ?? '')}${scope}${desc}`);
  }
  return lines;
}

export function buildCompactSnapshotText(params: {
  cycleData?: Record<string, unknown>;
  detailLevel?: 'compact' | 'rich';
  guides: Array<{ label: string; steps: string[] }>;
  hasExactGuideMatch: boolean;
  kbHits: Array<{ excerpt: string; heading: string }>;
  pageEntityData?: Record<string, unknown>;
  reviewData?: Record<string, unknown>;
  rules: {
    allowedEvidenceExtensions?: string;
    contactEmail?: string;
    contactPhone?: string;
    maxEvidenceFileSizeMb?: number;
  };
  scheduleData?: Record<string, unknown>;
  statusData?: unknown;
  systemRolesData?: Record<string, unknown>;
}): string {
  const isRich = params.detailLevel === 'rich';
  const entityText = formatPageEntitySnapshot(params.pageEntityData);
  const lines: string[] = [
    ...(entityText ? [translateSnapshotEnums(entityText)] : []),
    ...formatSystemRolesSnapshot(params.systemRolesData, isRich),
    ...formatReviewSnapshot(params.reviewData, isRich),
    ...formatStatusSnapshot(params.statusData, isRich),
    ...formatCycleSnapshot(params.cycleData, isRich),
    ...formatScheduleSnapshot(params.scheduleData, isRich),
    ...formatGuidesSnapshot(params.guides, params.hasExactGuideMatch, isRich),
    ...formatKbSnapshot(params.kbHits, isRich),
    ...formatRulesSnapshot(params.rules),
  ];

  const maxChars = isRich ? RICH_SNAPSHOT_CHAR_LIMIT : COMPACT_SNAPSHOT_CHAR_LIMIT;
  const joined = lines.join('\n');
  return joined.length > maxChars ? joined.slice(0, maxChars) : joined;
}
