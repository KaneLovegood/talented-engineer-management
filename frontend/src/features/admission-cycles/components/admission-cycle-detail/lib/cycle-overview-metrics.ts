import type { ReviewerApplicationStats } from '@/features/achievements/api/reviewer-applications.api';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

export type ScheduleBadgeTone = 'blue' | 'amber' | 'slate' | 'rose';

export interface CycleScheduleProgress {
  badgeLabel: string;
  badgeTone: ScheduleBadgeTone;
  countdownSubLabel: string;
  elapsedDays: number | null;
  headerSummary: string;
  progressPercent: number;
  totalDays: number | null;
}

export interface CalendarDateParts {
  day: string;
  fullDate: string;
  monthShort: string;
  time: string;
  weekdayLabel: string;
}

const WEEKDAY_LABELS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'] as const;

/** Extracts calendar-leaf parts (month badge, day, Vietnamese weekday, HH:mm, dd/MM/yyyy) in local time. */
export function parseCalendarDateParts(isoString?: string | null): CalendarDateParts | null {
  if (!isoString) {
    return null;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const monthNum = date.getMonth() + 1;
  const monthPadded = String(monthNum).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return {
    day,
    fullDate: `${day}/${monthPadded}/${year}`,
    monthShort: `Th${monthNum}`,
    time: `${hours}:${minutes}`,
    weekdayLabel: WEEKDAY_LABELS[date.getDay()] ?? '',
  };
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Formats a program's display name with its cohort suffix when not already embedded. */
export function formatProgramDisplayName(
  program?: { name: string; entryCohortCode?: string; majorCode?: string } | null,
  fallbackId?: string,
): string {
  if (!program) {
    return fallbackId || '—';
  }
  const cohort = program.entryCohortCode?.trim();
  const cohortNum = cohort?.replace(/^K/i, '');
  const nameLower = program.name.toLowerCase();
  const alreadyHasCohort = Boolean(
    cohort &&
    (nameLower.includes(cohort.toLowerCase()) ||
      (cohortNum && nameLower.includes(`k${cohortNum.toLowerCase()}`))),
  );
  if (alreadyHasCohort) {
    return program.name;
  }
  return cohort ? `${program.name} (${cohort})` : program.name;
}

/** Computes the timeline pill label, tone, countdown sub-label, and elapsed progress from real cycle dates. */
export function computeCycleScheduleProgress(
  cycle: Pick<
    AdmissionCycle,
    'applicationStartAt' | 'applicationEndAt' | 'endReason' | 'status' | 'intakePaused'
  >,
  nowMs: number = Date.now(),
): CycleScheduleProgress {
  const startMs = new Date(cycle.applicationStartAt).getTime();
  const endMs = new Date(cycle.applicationEndAt).getTime();
  const validRange = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs;
  const totalDays = validRange ? Math.max(1, Math.round((endMs - startMs) / DAY_MS)) : null;

  if (cycle.status === 'ENDED' || cycle.status === 'PUBLISHED') {
    const endReasonText =
      cycle.endReason === 'DEADLINE'
        ? 'Hết hạn nhận hồ sơ'
        : cycle.endReason === 'MANUAL'
          ? 'Kết thúc thủ công'
          : 'Đợt đã kết thúc';
    return {
      badgeLabel: 'Đã đóng',
      badgeTone: 'slate',
      countdownSubLabel: endReasonText,
      elapsedDays: totalDays,
      headerSummary: totalDays ? `Tổng ${totalDays} ngày · Đã kết thúc` : 'Đã kết thúc',
      progressPercent: 100,
      totalDays,
    };
  }

  if (cycle.status === 'DRAFT') {
    const headerSummary = totalDays ? `Tổng ${totalDays} ngày · Chưa mở` : 'Bản nháp';
    if (!Number.isFinite(startMs)) {
      return {
        badgeLabel: 'Bản nháp',
        badgeTone: 'amber',
        countdownSubLabel: 'Chưa cấu hình lịch',
        elapsedDays: 0,
        headerSummary,
        progressPercent: 0,
        totalDays,
      };
    }
    const diffMs = startMs - nowMs;
    if (diffMs <= 0) {
      return {
        badgeLabel: 'Quá giờ mở dự kiến',
        badgeTone: 'amber',
        countdownSubLabel: 'Cần cập nhật giờ mở',
        elapsedDays: 0,
        headerSummary,
        progressPercent: 0,
        totalDays,
      };
    }
    const days = Math.ceil(diffMs / DAY_MS);
    if (days >= 1) {
      return {
        badgeLabel: `Mở sau ${days} ngày`,
        badgeTone: 'amber',
        countdownSubLabel: 'Chờ đến giờ mở nhận',
        elapsedDays: 0,
        headerSummary,
        progressPercent: 0,
        totalDays,
      };
    }
    const hours = Math.max(1, Math.ceil(diffMs / HOUR_MS));
    return {
      badgeLabel: `Mở sau ${hours} giờ`,
      badgeTone: 'amber',
      countdownSubLabel: 'Chờ đến giờ mở nhận',
      elapsedDays: 0,
      headerSummary,
      progressPercent: 0,
      totalDays,
    };
  }

  const progressPercent = validRange
    ? Math.max(0, Math.min(100, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100)))
    : 0;
  const elapsedDays =
    totalDays !== null
      ? Math.max(0, Math.min(totalDays, Math.floor(Math.max(0, nowMs - startMs) / DAY_MS)))
      : null;
  const elapsedSummary =
    totalDays !== null && elapsedDays !== null
      ? `Đã qua ${elapsedDays} / ${totalDays} ngày`
      : `${progressPercent}% thời gian`;
  const headerSummary =
    totalDays !== null
      ? `Tổng ${totalDays} ngày · ${progressPercent}% thời gian`
      : `${progressPercent}% thời gian`;

  if (cycle.intakePaused) {
    return {
      badgeLabel: 'Tạm dừng nhận',
      badgeTone: 'rose',
      countdownSubLabel: elapsedSummary,
      elapsedDays,
      headerSummary: totalDays ? `Tổng ${totalDays} ngày · Tạm dừng` : 'Tạm dừng nhận',
      progressPercent,
      totalDays,
    };
  }

  if (!Number.isFinite(endMs)) {
    return {
      badgeLabel: 'Đang mở',
      badgeTone: 'blue',
      countdownSubLabel: elapsedSummary,
      elapsedDays,
      headerSummary,
      progressPercent,
      totalDays,
    };
  }

  const remainMs = endMs - nowMs;
  if (remainMs <= 0) {
    return {
      badgeLabel: 'Hết hạn nhận hồ sơ',
      badgeTone: 'amber',
      countdownSubLabel: 'Đã quá thời hạn nộp',
      elapsedDays: totalDays,
      headerSummary: totalDays ? `Tổng ${totalDays} ngày · Hết hạn nộp` : 'Hết hạn nộp',
      progressPercent: 100,
      totalDays,
    };
  }

  if (remainMs >= DAY_MS) {
    const days = Math.ceil(remainMs / DAY_MS);
    return {
      badgeLabel: `Còn ${days} ngày`,
      badgeTone: 'blue',
      countdownSubLabel: elapsedSummary,
      elapsedDays,
      headerSummary,
      progressPercent,
      totalDays,
    };
  }

  if (remainMs >= HOUR_MS) {
    const hours = Math.ceil(remainMs / HOUR_MS);
    return {
      badgeLabel: `Còn ${hours} giờ`,
      badgeTone: 'amber',
      countdownSubLabel: elapsedSummary,
      elapsedDays,
      headerSummary,
      progressPercent,
      totalDays,
    };
  }

  return {
    badgeLabel: 'Sắp đóng (< 1 giờ)',
    badgeTone: 'amber',
    countdownSubLabel: elapsedSummary,
    elapsedDays,
    headerSummary,
    progressPercent,
    totalDays,
  };
}

export type ReviewSliceKey =
  'approved' | 'confirmed' | 'rejected' | 'supplement' | 'pending' | 'unsubmitted';

export interface ReviewChartSlice {
  color: string;
  count: number;
  key: ReviewSliceKey;
  label: string;
  percent: number;
  targetTab: AppListTab;
}

export interface CycleReviewChartModel {
  chartTotal: number;
  decidedCount: number;
  onlineCount: number;
  paperCount: number;
  passedCount: number;
  reviewedPercent: number;
  slices: ReviewChartSlice[];
  submittedTotal: number;
  unsubmittedCount: number;
}

const DECIDED_STATUS_KEYS = new Set([
  'APPROVED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
  'REJECTED',
]);

/** Aggregates reviewer application stats into non-zero donut chart slices using canonical "duyệt" labels. */
export function buildCycleReviewChartModel(
  stats: ReviewerApplicationStats | undefined,
  options: { isRosterCycle: boolean },
): CycleReviewChartModel {
  const byStatus = stats?.byStatus ?? {};
  const approved = byStatus.APPROVED ?? 0;
  const confirmed =
    (byStatus.CLASS_ASSIGNED ?? 0) + (byStatus.CONTINUED ?? 0) + (byStatus.COMPLETED ?? 0);
  const rejected = byStatus.REJECTED ?? 0;
  const supplement = byStatus.NEEDS_SUPPLEMENT ?? 0;

  let pending = 0;
  for (const [status, count] of Object.entries(byStatus)) {
    if (!DECIDED_STATUS_KEYS.has(status) && status !== 'NEEDS_SUPPLEMENT' && status !== 'DRAFT') {
      pending += count;
    }
  }

  const submittedTotal = stats?.total ?? approved + confirmed + rejected + supplement + pending;
  const unsubmittedCount = options.isRosterCycle ? (stats?.unsubmittedCount ?? 0) : 0;
  const chartTotal = submittedTotal + unsubmittedCount;
  const decidedCount = approved + confirmed + rejected;
  const passedCount = approved + confirmed;
  const reviewedPercent =
    submittedTotal > 0 ? Math.round((decidedCount / submittedTotal) * 100) : 0;

  const rawSlices: Array<Omit<ReviewChartSlice, 'percent'>> = [
    {
      key: 'approved',
      label: 'Đã duyệt đạt',
      count: approved,
      color: '#10B981',
      targetTab: 'DECIDED',
    },
    {
      key: 'confirmed',
      label: 'Đã xác nhận',
      count: confirmed,
      color: '#0B57D0',
      targetTab: 'DECIDED',
    },
    {
      key: 'rejected',
      label: 'Không đạt',
      count: rejected,
      color: '#F43F5E',
      targetTab: 'DECIDED',
    },
    {
      key: 'supplement',
      label: 'Cần bổ sung',
      count: supplement,
      color: '#F59E0B',
      targetTab: 'PENDING',
    },
    { key: 'pending', label: 'Chờ duyệt', count: pending, color: '#64748B', targetTab: 'PENDING' },
  ];

  if (options.isRosterCycle && unsubmittedCount > 0) {
    rawSlices.push({
      key: 'unsubmitted',
      label: 'Chưa nộp',
      count: unsubmittedCount,
      color: '#94A3B8',
      targetTab: 'UNSUBMITTED',
    });
  }

  const slices: ReviewChartSlice[] = rawSlices
    .filter((slice) => slice.count > 0)
    .map((slice) => ({
      ...slice,
      percent: chartTotal > 0 ? Math.round((slice.count / chartTotal) * 100) : 0,
    }));

  return {
    chartTotal,
    decidedCount,
    onlineCount: stats?.bySubmissionMethod?.ONLINE ?? 0,
    paperCount: stats?.bySubmissionMethod?.PAPER ?? 0,
    passedCount,
    reviewedPercent,
    slices,
    submittedTotal,
    unsubmittedCount,
  };
}

export interface CalloutDonutSliceLayout extends ReviewChartSlice {
  anchorX: number;
  anchorY: number;
  arcPath: string;
  bendX: number;
  isFullCircle: boolean;
  lineEndX: number;
  midAngle: number;
  side: 'left' | 'right';
  targetY: number;
  textAnchor: 'start' | 'end';
  textX: number;
}

export interface CalloutDonutConfig {
  bendOffset?: number;
  cx: number;
  cy: number;
  height: number;
  innerR: number;
  lineOffset?: number;
  outerR: number;
}

const DEFAULT_DONUT_CONFIG: CalloutDonutConfig = {
  bendOffset: 18,
  cx: 380,
  cy: 128,
  height: 256,
  innerR: 60,
  lineOffset: 48,
  outerR: 88,
};

/** Computes donut arc paths and collision-free radial+elbow callout lines for each slice. */
export function computeCalloutDonutLayout(
  slices: ReviewChartSlice[],
  config: CalloutDonutConfig = DEFAULT_DONUT_CONFIG,
): CalloutDonutSliceLayout[] {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  if (total <= 0 || slices.length === 0) {
    return [];
  }

  const { bendOffset = 18, cx, cy, height, innerR, lineOffset = 48, outerR } = config;
  const isSingleSlice = slices.length === 1;
  const gapAngle = isSingleSlice ? 0 : 0.026;

  let cursorAngle = -Math.PI / 2;
  const computed = slices.map((slice) => {
    const span = (slice.count / total) * Math.PI * 2;
    const effectiveGap = Math.min(gapAngle, span * 0.25);
    const start = cursorAngle + effectiveGap / 2;
    const end = cursorAngle + span - effectiveGap / 2;
    const midAngle = isSingleSlice ? 0 : cursorAngle + span / 2;
    cursorAngle += span;

    let arcPath = '';
    if (!isSingleSlice) {
      const p1x = cx + outerR * Math.cos(start);
      const p1y = cy + outerR * Math.sin(start);
      const p2x = cx + outerR * Math.cos(end);
      const p2y = cy + outerR * Math.sin(end);
      const p3x = cx + innerR * Math.cos(end);
      const p3y = cy + innerR * Math.sin(end);
      const p4x = cx + innerR * Math.cos(start);
      const p4y = cy + innerR * Math.sin(start);
      const largeArc = end - start > Math.PI ? 1 : 0;

      arcPath = [
        `M ${p1x.toFixed(2)} ${p1y.toFixed(2)}`,
        `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2x.toFixed(2)} ${p2y.toFixed(2)}`,
        `L ${p3x.toFixed(2)} ${p3y.toFixed(2)}`,
        `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4x.toFixed(2)} ${p4y.toFixed(2)}`,
        'Z',
      ].join(' ');
    }

    const side: 'left' | 'right' = Math.cos(midAngle) >= 0 ? 'right' : 'left';
    const anchorX = cx + (outerR + 3) * Math.cos(midAngle);
    const anchorY = cy + (outerR + 3) * Math.sin(midAngle);
    const rawTargetY = cy + (outerR + bendOffset) * Math.sin(midAngle);

    return {
      ...slice,
      anchorX,
      anchorY,
      arcPath,
      bendX: anchorX,
      isFullCircle: isSingleSlice,
      lineEndX: anchorX,
      midAngle,
      side,
      targetY: rawTargetY,
      textAnchor: (side === 'right' ? 'start' : 'end') as 'start' | 'end',
      textX: anchorX,
    };
  });

  // Two-pass vertical collision relaxation per side so labels never overlap
  const minGap = 40;
  const minY = 28;
  const maxY = height - 28;

  for (const side of ['right', 'left'] as const) {
    const group = computed
      .filter((item) => item.side === side)
      .sort((a, b) => a.targetY - b.targetY);

    for (let i = 0; i < group.length; i += 1) {
      if (group[i].targetY < minY) {
        group[i].targetY = minY;
      }
      if (i > 0 && group[i].targetY - group[i - 1].targetY < minGap) {
        group[i].targetY = group[i - 1].targetY + minGap;
      }
    }

    for (let i = group.length - 1; i >= 0; i -= 1) {
      if (group[i].targetY > maxY) {
        group[i].targetY = maxY;
      }
      if (i < group.length - 1 && group[i + 1].targetY - group[i].targetY < minGap) {
        group[i].targetY = group[i + 1].targetY - minGap;
      }
    }
  }

  for (const item of computed) {
    const isRight = item.side === 'right';
    const rawBendX = cx + (outerR + bendOffset) * Math.cos(item.midAngle);
    item.bendX = isRight
      ? Math.max(rawBendX, item.anchorX + 10)
      : Math.min(rawBendX, item.anchorX - 10);
    item.lineEndX = isRight
      ? Math.max(cx + outerR + lineOffset, item.bendX + 18)
      : Math.min(cx - outerR - lineOffset, item.bendX - 18);
    item.textX = isRight ? item.lineEndX + 8 : item.lineEndX - 8;
  }

  return computed;
}
