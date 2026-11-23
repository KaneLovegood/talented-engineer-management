'use client';

import { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  computeCycleScheduleProgress,
  parseCalendarDateParts,
  type ScheduleBadgeTone,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import { GoogleMiniCalendar } from '@/features/admission-cycles/components/shared/google-mini-calendar';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { cn, formatDateTime } from '@/lib/utils';

interface CycleDetailScheduleCardProps {
  cycle: AdmissionCycle;
  endParts?: { date: string; time: string };
  startParts?: { date: string; time: string };
  wide?: boolean;
}

const BADGE_CLASSES: Record<ScheduleBadgeTone, string> = {
  amber:
    'border border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
  blue: 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
  rose: 'border border-rose-200/80 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
  slate: 'bg-drive-card text-slate-700 dark:bg-neutral-800 dark:text-neutral-300',
};

/** Renders the concise schedule status pill placed inside Band 2's left label rail. */
export function CycleDetailScheduleBadge({ cycle }: { cycle: AdmissionCycle }) {
  const schedule = computeCycleScheduleProgress(cycle);
  const label =
    schedule.totalDays !== null
      ? `${schedule.badgeLabel} · ${schedule.totalDays} ngày`
      : schedule.badgeLabel;

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums',
        BADGE_CLASSES[schedule.badgeTone],
      )}
    >
      {label}
    </span>
  );
}

/**
 * Twin Material 3 tonal Google Calendar panel for Band 2 (View mode):
 * Houses the Google Calendar (`Cn T2..T7`, fixed 6 rows) AND its legend inside ONE unified
 * tonal container so top/bottom baselines match `CycleDetailReviewChart` pixel-for-pixel.
 */
export function CycleDetailScheduleCard({ cycle, wide = false }: CycleDetailScheduleCardProps) {
  const [focusState, setFocusState] = useState<{ seq: number; target: 'start' | 'end' }>({
    seq: 0,
    target: 'start',
  });

  const start = parseCalendarDateParts(cycle.applicationStartAt);
  const end = parseCalendarDateParts(cycle.applicationEndAt);
  const endedAt = cycle.status === 'ENDED' ? cycle.endedAt : null;

  const startTooltip = start
    ? `Bắt đầu đợt · ${start.time} (${start.weekdayLabel}, ${start.fullDate})`
    : null;
  const endTooltip = end
    ? `Kết thúc đợt · ${end.time} (${end.weekdayLabel}, ${end.fullDate})`
    : null;

  return (
    <div className="bg-drive-card/60 flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60">
      <GoogleMiniCalendar
        anchorDate={focusState.target === 'end' ? cycle.applicationEndAt : cycle.applicationStartAt}
        anchorVersion={focusState.seq}
        className="flex-1 bg-transparent p-0 dark:bg-transparent"
        endDate={cycle.applicationEndAt}
        startDate={cycle.applicationStartAt}
        wide={wide}
      />

      <div
        className={cn(
          'flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200/70 pt-2.5 text-xs text-slate-500 tabular-nums dark:border-neutral-700/70 dark:text-neutral-400',
          endedAt ? 'justify-between' : 'justify-center',
        )}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1">
          <SimpleTooltip content={startTooltip} delay={80}>
            <button
              type="button"
              onClick={() => setFocusState((prev) => ({ seq: prev.seq + 1, target: 'start' }))}
              className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 transition-colors hover:text-slate-900 dark:text-neutral-300 dark:hover:text-neutral-100"
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-500"
              />
              <span>Bắt đầu đợt</span>
            </button>
          </SimpleTooltip>

          <SimpleTooltip content={endTooltip} delay={80}>
            <button
              type="button"
              onClick={() => setFocusState((prev) => ({ seq: prev.seq + 1, target: 'end' }))}
              className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 transition-colors hover:text-slate-900 dark:text-neutral-300 dark:hover:text-neutral-100"
            >
              <span aria-hidden="true" className="bg-drive-blue size-2 shrink-0 rounded-full" />
              <span>Kết thúc đợt</span>
            </button>
          </SimpleTooltip>

          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full ring-1 ring-slate-400/80 ring-inset dark:ring-neutral-500"
            />
            <span>Hôm nay</span>
          </span>
        </div>

        {endedAt && <span>Đóng thực tế: {formatDateTime(endedAt)}</span>}
      </div>
    </div>
  );
}
