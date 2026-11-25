'use client';

import { useMemo, useState } from 'react';

import { DateInput } from '@/components/ui/date-input';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  applyDurationPresetDays,
  combineLocalDateAndTime,
  extractLocalTime,
  formatDayKey,
  parseDayKey,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

import { CycleFormBand } from './cycle-f-band';
import { GoogleMiniCalendar, toDayKeyOrNull } from './google-mini-calendar';

const DAY_MS = 24 * 60 * 60 * 1000;
const DURATION_PRESETS = [7, 14, 21, 30] as const;

function getNextDayKey(dayKey: string): string | null {
  const parsed = parseDayKey(dayKey);
  if (!parsed) {
    return null;
  }
  return formatDayKey(new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + 1));
}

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
 * Concept G Band 2 — Unified editable Schedule band shared by Create & Draft Edit:
 * Left label rail shows "Thời gian nhận hồ sơ *" + live duration badge;
 * Right axis pairs tonal Start/End inputs + presets on the left with interactive Google Calendar on the right.
 */
export function CycleScheduleFormCard({
  endDate,
  isEndBeforeStart: externalEndBeforeStart,
  isStartInPast = false,
  onEndDateChange,
  onStartDateChange,
  startDate,
}: CycleScheduleFormCardProps) {
  const [activeRole, setActiveRole] = useState<'start' | 'end'>('start');

  const startParts = parseCalendarDateParts(startDate);
  const endParts = parseCalendarDateParts(endDate);
  const startTime = extractLocalTime(startDate, '08:00');
  const endTime = extractLocalTime(endDate, '23:59');
  const startDayKey = toDayKeyOrNull(startDate);
  const endDayKey = toDayKeyOrNull(endDate);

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

  const isStartInvalid = !startParts;
  const isEndInvalid = isEndBeforeStart || !endParts;

  const minEndDayKey =
    startDayKey && startTime === '23:59' ? getNextDayKey(startDayKey) : startDayKey;

  const handleCalendarDaySelect = (dayKey: string) => {
    if (activeRole === 'start') {
      onStartDateChange(combineLocalDateAndTime(dayKey, startTime));
      setActiveRole('end');
      return;
    }

    let nextEndTime = endTime;
    if (startDayKey && dayKey === startDayKey && nextEndTime <= startTime) {
      nextEndTime = '23:59';
    }
    onEndDateChange(combineLocalDateAndTime(dayKey, nextEndTime));
  };

  const handleDateInputChange = (role: 'start' | 'end', dayKey: string) => {
    if (!dayKey) {
      if (role === 'start') {
        onStartDateChange('');
      } else {
        onEndDateChange('');
      }
      return;
    }

    if (role === 'start') {
      onStartDateChange(combineLocalDateAndTime(dayKey, startTime));
      return;
    }

    let nextEndTime = endTime;
    if (startDayKey && dayKey === startDayKey && nextEndTime <= startTime) {
      nextEndTime = '23:59';
    }
    onEndDateChange(combineLocalDateAndTime(dayKey, nextEndTime));
  };

  const handleTimeChange = (role: 'start' | 'end', nextTime: string) => {
    const current = role === 'start' ? startDate : endDate;
    const parsed = current ? new Date(current) : new Date();
    const dayKey = formatDayKey(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
    const nextValue = combineLocalDateAndTime(dayKey, nextTime);
    if (role === 'start') {
      onStartDateChange(nextValue);
    } else {
      onEndDateChange(nextValue);
    }
  };

  const handleApplyPreset = (days: number) => {
    const nextEnd = applyDurationPresetDays(startDate, endDate, days);
    if (nextEnd) {
      onEndDateChange(nextEnd);
    }
  };

  let scheduleErrorMessage: string | null = null;
  if (isStartInvalid) {
    scheduleErrorMessage = 'Vui lòng chọn ngày bắt đầu nhận hồ sơ.';
  } else if (!endParts) {
    scheduleErrorMessage = 'Vui lòng chọn ngày kết thúc nhận hồ sơ.';
  } else if (isEndBeforeStart) {
    scheduleErrorMessage = 'Thời gian kết thúc phải sau thời gian bắt đầu.';
  }

  let badgeLabel = 'Chưa chọn';
  let badgeClassName = 'bg-drive-card text-slate-600 dark:bg-neutral-800 dark:text-neutral-300';
  if (isEndBeforeStart) {
    badgeLabel = 'Lịch chưa hợp lệ';
    badgeClassName =
      'border border-rose-200/80 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200';
  } else if (isStartInPast) {
    badgeLabel = 'Bắt đầu đã qua';
    badgeClassName =
      'border border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200';
  } else if (durationDays !== null) {
    badgeLabel = `${durationDays} ngày`;
    badgeClassName =
      'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200';
  }

  let startFieldBorder = 'border-slate-200/90 hover:border-slate-300 dark:border-neutral-700';
  if (isStartInvalid) {
    startFieldBorder = 'border-rose-400 dark:border-rose-600';
  } else if (activeRole === 'start') {
    startFieldBorder =
      'border-emerald-600 ring-2 ring-emerald-500/15 dark:border-emerald-500 dark:ring-emerald-500/20';
  }

  let endFieldBorder = 'border-slate-200/90 hover:border-slate-300 dark:border-neutral-700';
  if (isEndInvalid) {
    endFieldBorder = 'border-rose-400 dark:border-rose-600';
  } else if (activeRole === 'end') {
    endFieldBorder =
      'border-drive-blue ring-2 ring-blue-500/15 dark:border-blue-400 dark:ring-blue-500/20';
  }

  return (
    <CycleFormBand
      title="Thời gian nhận hồ sơ"
      required
      badge={
        <span
          className={cn(
            'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums',
            badgeClassName,
          )}
        >
          {badgeLabel}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* Left Tonal Panel: Start/End Inputs + Presets */}
        <div className="bg-drive-card/60 flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 lg:col-span-7 dark:bg-neutral-800/60">
          <div className="space-y-3.5">
            {/* Start Row */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-500"
                  />
                  <span>Bắt đầu</span>
                </span>
                {activeRole === 'start' && (
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Chọn trên lịch
                  </span>
                )}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_8.75rem] gap-2">
                <div className="relative" onPointerDown={() => setActiveRole('start')}>
                  <label htmlFor="cycle-start-date" className="sr-only">
                    Ngày bắt đầu
                  </label>
                  <DateInput
                    id="cycle-start-date"
                    value={startDayKey ?? ''}
                    error={isStartInvalid}
                    onFocus={() => setActiveRole('start')}
                    onChange={(dayKey) => handleDateInputChange('start', dayKey)}
                    className={cn(
                      'min-h-10 rounded-xl bg-white py-1.5 pr-9 pl-3 text-sm font-semibold text-slate-900 tabular-nums transition-colors placeholder:font-normal placeholder:text-slate-400 focus:ring-2 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500',
                      startParts?.weekdayLabel && 'sm:pr-20',
                      startFieldBorder,
                    )}
                  />
                  {startParts?.weekdayLabel && (
                    <span className="pointer-events-none absolute top-1/2 right-9 hidden -translate-y-1/2 text-xs text-slate-400 sm:inline dark:text-neutral-500">
                      {startParts.weekdayLabel}
                    </span>
                  )}
                </div>

                <div>
                  <label htmlFor="cycle-start-time" className="sr-only">
                    Giờ bắt đầu
                  </label>
                  <input
                    id="cycle-start-time"
                    type="time"
                    value={startTime}
                    onFocus={() => setActiveRole('start')}
                    onChange={(event) => {
                      if (event.target.value) {
                        handleTimeChange('start', event.target.value);
                      }
                    }}
                    className={cn(
                      'min-h-10 w-full cursor-pointer rounded-xl border bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 tabular-nums transition-colors outline-none dark:bg-neutral-900 dark:text-neutral-100',
                      isStartInvalid
                        ? 'border-rose-400 focus:border-rose-500 dark:border-rose-600'
                        : 'focus:border-drive-blue border-slate-200/90 hover:border-slate-300 focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700',
                    )}
                  />
                </div>
              </div>
            </div>

            {/* End Row */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300">
                  <span aria-hidden="true" className="bg-drive-blue size-2 shrink-0 rounded-full" />
                  <span>Kết thúc</span>
                </span>
                {activeRole === 'end' && (
                  <span className="text-drive-blue text-xs font-medium dark:text-blue-300">
                    Chọn trên lịch
                  </span>
                )}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_8.75rem] gap-2">
                <div className="relative" onPointerDown={() => setActiveRole('end')}>
                  <label htmlFor="cycle-end-date" className="sr-only">
                    Ngày kết thúc
                  </label>
                  <DateInput
                    id="cycle-end-date"
                    value={endDayKey ?? ''}
                    min={minEndDayKey ?? undefined}
                    error={isEndInvalid}
                    onFocus={() => setActiveRole('end')}
                    onChange={(dayKey) => handleDateInputChange('end', dayKey)}
                    className={cn(
                      'min-h-10 rounded-xl bg-white py-1.5 pr-9 pl-3 text-sm font-semibold text-slate-900 tabular-nums transition-colors placeholder:font-normal placeholder:text-slate-400 focus:ring-2 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500',
                      endParts?.weekdayLabel && 'sm:pr-20',
                      endFieldBorder,
                    )}
                  />
                  {endParts?.weekdayLabel && (
                    <span className="pointer-events-none absolute top-1/2 right-9 hidden -translate-y-1/2 text-xs text-slate-400 sm:inline dark:text-neutral-500">
                      {endParts.weekdayLabel}
                    </span>
                  )}
                </div>

                <div>
                  <label htmlFor="cycle-end-time" className="sr-only">
                    Giờ kết thúc
                  </label>
                  <input
                    id="cycle-end-time"
                    type="time"
                    value={endTime}
                    onFocus={() => setActiveRole('end')}
                    onChange={(event) => {
                      if (event.target.value) {
                        handleTimeChange('end', event.target.value);
                      }
                    }}
                    className={cn(
                      'min-h-10 w-full cursor-pointer rounded-xl border bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900 tabular-nums transition-colors outline-none dark:bg-neutral-900 dark:text-neutral-100',
                      isEndInvalid
                        ? 'border-rose-400 focus:border-rose-500 dark:border-rose-600'
                        : 'focus:border-drive-blue border-slate-200/90 hover:border-slate-300 focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700',
                    )}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Duration Presets + Error */}
          <div className="border-t border-slate-200/70 pt-3 dark:border-neutral-700/70">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-slate-500 dark:text-neutral-400">
                Chọn nhanh:
              </span>
              {DURATION_PRESETS.map((days) => {
                const isActivePreset = !isEndBeforeStart && durationDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={isActivePreset}
                    onClick={() => handleApplyPreset(days)}
                    className={cn(
                      'min-h-7.5 cursor-pointer rounded-full border px-3 py-0.5 text-xs font-medium tabular-nums transition-colors',
                      isActivePreset
                        ? 'bg-drive-blue-container text-drive-blue-on-container border-transparent font-semibold dark:bg-blue-950/80 dark:text-blue-200'
                        : 'border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:text-neutral-100',
                    )}
                  >
                    {days} ngày
                  </button>
                );
              })}
            </div>

            {scheduleErrorMessage && (
              <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                {scheduleErrorMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right: Twin Tonal Interactive Google Calendar (Cn → T7, fixed 6 rows) */}
        <div className="bg-drive-card/60 flex min-w-0 flex-col justify-between rounded-2xl p-4 sm:p-5 lg:col-span-5 dark:bg-neutral-800/60">
          <GoogleMiniCalendar
            anchorDate={activeRole === 'end' ? endDate : startDate}
            className="flex-1 bg-transparent p-0 dark:bg-transparent"
            endDate={endDate}
            interactive
            minDayKey={activeRole === 'end' ? minEndDayKey : null}
            onSelectDay={handleCalendarDaySelect}
            startDate={startDate}
            wide
          />
        </div>
      </div>
    </CycleFormBand>
  );
}
