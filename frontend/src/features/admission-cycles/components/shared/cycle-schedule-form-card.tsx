'use client';

import { useMemo } from 'react';

import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

import { CycleScheduleCalendarCard } from './cycle-schedule-calendar-card';

const DAY_MS = 24 * 60 * 60 * 1000;

interface CycleScheduleFormCardProps {
  cycleName?: string;
  endDate: string;
  isEndBeforeStart?: boolean;
  isStartInPast?: boolean;
  minStartDate?: string;
  onEndDateChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  startDate: string;
  status?: AdmissionCycleStatus;
}

/**
 * Edit/Create schedule card delegating to the unified calendar-first `CycleScheduleCalendarCard`,
 * allowing direct range selection on the calendar and via the expanded 2-month modal.
 */
export function CycleScheduleFormCard({
  cycleName,
  endDate,
  isEndBeforeStart: externalEndBeforeStart,
  isStartInPast = false,
  minStartDate,
  onEndDateChange,
  onStartDateChange,
  startDate,
}: CycleScheduleFormCardProps) {
  const { durationDays, isEndBeforeStart } = useMemo(() => {
    const startObj = startDate ? new Date(startDate) : null;
    const endObj = endDate ? new Date(endDate) : null;
    const startMs = startObj ? startObj.getTime() : Number.NaN;
    const endMs = endObj ? endObj.getTime() : Number.NaN;
    const validDates = Number.isFinite(startMs) && Number.isFinite(endMs);
    const computedEndBeforeStart = validDates && endMs <= startMs;
    let days: number | null = null;
    if (validDates && endMs > startMs && startObj && endObj) {
      const startDayMs = new Date(
        startObj.getFullYear(),
        startObj.getMonth(),
        startObj.getDate(),
      ).getTime();
      const endDayMs = new Date(
        endObj.getFullYear(),
        endObj.getMonth(),
        endObj.getDate(),
      ).getTime();
      days = Math.max(1, Math.round((endDayMs - startDayMs) / DAY_MS));
    }

    return {
      durationDays: days,
      isEndBeforeStart: externalEndBeforeStart ?? computedEndBeforeStart,
    };
  }, [endDate, externalEndBeforeStart, startDate]);

  const badge = useMemo(() => {
    if (isEndBeforeStart) {
      return {
        className:
          'border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
        label: 'Khoảng thời gian chưa hợp lệ',
      };
    }
    if (isStartInPast) {
      return {
        className:
          'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
        label: 'Thời gian bắt đầu đã qua',
      };
    }
    if (durationDays !== null) {
      return {
        className:
          'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
        label: `Tổng ${durationDays} ngày`,
      };
    }
    return {
      className:
        'border-slate-200/90 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
      label: 'Chưa chọn lịch',
    };
  }, [durationDays, isEndBeforeStart, isStartInPast]);

  return (
    <CycleScheduleCalendarCard
      mode="edit"
      cycleName={cycleName}
      startDate={startDate}
      endDate={endDate}
      minStartDate={minStartDate}
      isStartInPast={isStartInPast}
      isEndBeforeStart={isEndBeforeStart}
      badgeLabel={badge.label}
      badgeClassName={badge.className}
      onStartDateChange={onStartDateChange}
      onEndDateChange={onEndDateChange}
    />
  );
}
