'use client';

import {
  computeCycleScheduleProgress,
  type ScheduleBadgeTone,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import { CycleScheduleCalendarCard } from '@/features/admission-cycles/components/shared/cycle-schedule-calendar-card';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleDetailScheduleCardProps {
  cycle: AdmissionCycle;
  endParts?: { date: string; time: string };
  startParts?: { date: string; time: string };
}

const HEADER_BADGE_CLASSES: Record<ScheduleBadgeTone, string> = {
  amber:
    'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
  blue: 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
  rose: 'border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
  slate:
    'border-slate-200/90 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
};

/**
 * Display-mode schedule card delegating to the unified calendar-only `CycleScheduleCalendarCard`
 * with a `Mở lịch` button for the 2-month inspection modal.
 */
export function CycleDetailScheduleCard({ cycle }: CycleDetailScheduleCardProps) {
  const schedule = computeCycleScheduleProgress(cycle);
  const badgeLabel =
    schedule.totalDays !== null && cycle.status === 'IN_PROGRESS'
      ? `${schedule.badgeLabel} · Tổng ${schedule.totalDays} ngày`
      : schedule.badgeLabel;

  return (
    <CycleScheduleCalendarCard
      mode="view"
      cycleName={cycle.name}
      startDate={cycle.applicationStartAt}
      endDate={cycle.applicationEndAt}
      endedAt={cycle.status === 'ENDED' ? cycle.endedAt : null}
      badgeLabel={badgeLabel}
      badgeClassName={HEADER_BADGE_CLASSES[schedule.badgeTone]}
    />
  );
}
