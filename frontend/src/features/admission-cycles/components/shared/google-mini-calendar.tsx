'use client';

import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  addMonthsToYearMonth,
  formatDayKey,
  resolveInitialYearMonth,
  type YearMonth,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import { cn } from '@/lib/utils';

// Exact Google Calendar Vietnam order: Sunday → Saturday
const WEEKDAYS = ['Cn', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
const MONTH_LABELS = [
  'Th1',
  'Th2',
  'Th3',
  'Th4',
  'Th5',
  'Th6',
  'Th7',
  'Th8',
  'Th9',
  'Th10',
  'Th11',
  'Th12',
] as const;

export interface GoogleMiniCalendarDay {
  dayNumber: number;
  fullDate: string;
  isCurrentMonth: boolean;
  isDisabled: boolean;
  isEnd: boolean;
  isStart: boolean;
  isToday: boolean;
  key: string;
}

export function toDayKeyOrNull(isoOrLocal?: string | null): string | null {
  if (!isoOrLocal) {
    return null;
  }
  const parsed = new Date(isoOrLocal);
  return Number.isNaN(parsed.getTime()) ? null : formatDayKey(parsed);
}

function formatFullViDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}/${date.getFullYear()}`;
}

/**
 * Builds a fixed 6-row (42-cell) Sunday-first calendar grid matching Google Calendar
 * so height never changes between months.
 */
function buildGoogleMonthDays(params: {
  endDayKey: string | null;
  minDayKey: string | null;
  month: number;
  startDayKey: string | null;
  todayKey: string;
  year: number;
}): GoogleMiniCalendarDay[] {
  const { endDayKey, minDayKey, month, startDayKey, todayKey, year } = params;
  const firstOfMonth = new Date(year, month, 1);
  const offsetToSunday = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const gridStart = new Date(year, month, 1 - offsetToSunday);

  const cells: GoogleMiniCalendarDay[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const key = formatDayKey(d);
    cells.push({
      dayNumber: d.getDate(),
      fullDate: formatFullViDate(d),
      isCurrentMonth: d.getMonth() === month && d.getFullYear() === year,
      isDisabled: Boolean(minDayKey && key < minDayKey),
      isEnd: key === endDayKey,
      isStart: key === startDayKey,
      isToday: key === todayKey,
      key,
    });
  }
  return cells;
}

function resolveDayCircleClass(cell: GoogleMiniCalendarDay, interactive: boolean): string {
  if (cell.isStart && cell.isEnd) {
    return cn(
      'bg-drive-blue font-semibold text-white',
      cell.isToday
        ? 'border-2 border-white bg-clip-padding ring-2 ring-emerald-500/80 dark:border-neutral-900'
        : 'ring-2 ring-emerald-500/70 ring-offset-1 dark:ring-offset-neutral-900',
    );
  }
  if (cell.isEnd) {
    return cn(
      'bg-drive-blue font-semibold text-white',
      cell.isToday &&
        'ring-drive-blue border-2 border-white bg-clip-padding ring-2 dark:border-neutral-900',
    );
  }
  if (cell.isStart) {
    return cn(
      'bg-emerald-600 font-semibold text-white dark:bg-emerald-500',
      cell.isToday &&
        'border-2 border-white bg-clip-padding ring-2 ring-emerald-600 dark:border-neutral-900 dark:ring-emerald-500',
    );
  }
  if (interactive && cell.isDisabled) {
    return 'cursor-not-allowed text-slate-300 dark:text-neutral-600';
  }
  if (cell.isToday) {
    return cn(
      'font-semibold text-slate-900 ring-1 ring-slate-400/80 ring-inset dark:text-neutral-100 dark:ring-neutral-500',
      interactive && 'hover:bg-white dark:hover:bg-neutral-700/80',
    );
  }
  if (!cell.isCurrentMonth) {
    return cn(
      'text-slate-400 dark:text-neutral-500',
      interactive && 'hover:bg-white dark:hover:bg-neutral-700/80',
    );
  }
  return cn(
    'text-slate-700 dark:text-neutral-200',
    interactive && 'hover:bg-white dark:hover:bg-neutral-700/80',
  );
}

interface GoogleMiniCalendarProps {
  /** Anchor date string used to sync displayed month when external anchor changes. */
  anchorDate?: string | null;
  /** Increment to force jumping back to `anchorDate` even if its month hasn't changed. */
  anchorVersion?: number;
  className?: string;
  endDate?: string | null;
  interactive?: boolean;
  minDayKey?: string | null;
  onSelectDay?: (dayKey: string) => void;
  startDate?: string | null;
  /** Wider landscape spacing when the calendar spans the full card width. */
  wide?: boolean;
}

/**
 * Authentic Google Calendar sidebar mini-month:
 * - Sunday–Saturday (`Cn T2 T3 T4 T5 T6 T7`)
 * - Fixed 6 rows (42 cells) — never changes height across months
 * - Start (emerald) and End (blue) markers with hover time tooltip, zero connecting range bar
 */
export function GoogleMiniCalendar({
  anchorDate,
  anchorVersion = 0,
  className,
  endDate,
  interactive = false,
  minDayKey = null,
  onSelectDay,
  startDate,
  wide = false,
}: GoogleMiniCalendarProps) {
  const anchorMonth = useMemo(
    () => resolveInitialYearMonth(anchorDate ?? startDate),
    [anchorDate, startDate],
  );
  const anchorKey = `${anchorMonth.year}-${anchorMonth.month}-${anchorVersion}`;
  const [monthState, setMonthState] = useState<{ anchorKey: string; value: YearMonth }>({
    anchorKey,
    value: anchorMonth,
  });
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);

  const displayedMonth = monthState.anchorKey === anchorKey ? monthState.value : anchorMonth;
  const todayKey = formatDayKey(new Date());
  const startDayKey = toDayKeyOrNull(startDate);
  const endDayKey = toDayKeyOrNull(endDate);
  const startParts = parseCalendarDateParts(startDate);
  const endParts = parseCalendarDateParts(endDate);

  const days = useMemo(
    () =>
      buildGoogleMonthDays({
        endDayKey,
        minDayKey: interactive ? minDayKey : null,
        month: displayedMonth.month,
        startDayKey,
        todayKey,
        year: displayedMonth.year,
      }),
    [displayedMonth, endDayKey, interactive, minDayKey, startDayKey, todayKey],
  );

  const resolveTooltipContent = (cell: GoogleMiniCalendarDay): string | null => {
    const todayPrefix = cell.isToday ? 'Hôm nay · ' : '';
    if (cell.isStart && cell.isEnd && startParts && endParts) {
      return `${todayPrefix}Bắt đầu đợt ${startParts.time} · Kết thúc đợt ${endParts.time} (${cell.fullDate})`;
    }
    if (cell.isStart && startParts) {
      return `${todayPrefix}Bắt đầu đợt · ${startParts.time} (${startParts.weekdayLabel}, ${startParts.fullDate})`;
    }
    if (cell.isEnd && endParts) {
      return `${todayPrefix}Kết thúc đợt · ${endParts.time} (${endParts.weekdayLabel}, ${endParts.fullDate})`;
    }
    return null;
  };

  const handlePrev = () => {
    if (isMonthPickerOpen) {
      setMonthState({
        anchorKey,
        value: { month: displayedMonth.month, year: displayedMonth.year - 1 },
      });
      return;
    }
    setMonthState({ anchorKey, value: addMonthsToYearMonth(displayedMonth, -1) });
  };

  const handleNext = () => {
    if (isMonthPickerOpen) {
      setMonthState({
        anchorKey,
        value: { month: displayedMonth.month, year: displayedMonth.year + 1 },
      });
      return;
    }
    setMonthState({ anchorKey, value: addMonthsToYearMonth(displayedMonth, 1) });
  };

  return (
    <div
      className={cn(
        'bg-drive-card/70 flex w-full shrink-0 flex-col rounded-xl dark:bg-neutral-800/60',
        wide ? 'px-4 py-3' : 'p-3',
        className,
      )}
    >
      {/* Fixed single-line Google Calendar header: Month Year on left, < > on right */}
      <div className="mb-1 flex h-7 items-center justify-between gap-1 px-0.5">
        {interactive ? (
          <button
            type="button"
            aria-expanded={isMonthPickerOpen}
            onClick={() => setIsMonthPickerOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-xs font-semibold whitespace-nowrap text-slate-800 transition-colors hover:bg-white dark:text-neutral-100 dark:hover:bg-neutral-700/80"
          >
            <span>
              {isMonthPickerOpen
                ? `Năm ${displayedMonth.year}`
                : `Tháng ${displayedMonth.month + 1}, ${displayedMonth.year}`}
            </span>
            <ChevronDown
              className={cn(
                'size-3.5 text-slate-500 transition-transform dark:text-neutral-400',
                isMonthPickerOpen && 'rotate-180',
              )}
            />
          </button>
        ) : (
          <span className="truncate px-1 text-xs font-semibold whitespace-nowrap text-slate-800 dark:text-neutral-100">
            Tháng {displayedMonth.month + 1}, {displayedMonth.year}
          </span>
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            aria-label={isMonthPickerOpen ? 'Năm trước' : 'Tháng trước'}
            onClick={handlePrev}
            className="grid size-6 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={isMonthPickerOpen ? 'Năm sau' : 'Tháng sau'}
            onClick={handleNext}
            className="grid size-6 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>

      {isMonthPickerOpen ? (
        <div className="my-auto grid h-[12.25rem] grid-cols-3 content-center gap-1.5 py-1">
          {MONTH_LABELS.map((label, monthIdx) => {
            const isCurrent = monthIdx === displayedMonth.month;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setMonthState({
                    anchorKey,
                    value: { month: monthIdx, year: displayedMonth.year },
                  });
                  setIsMonthPickerOpen(false);
                }}
                className={cn(
                  'h-8 cursor-pointer rounded-full text-xs font-medium transition-colors',
                  isCurrent
                    ? 'bg-drive-blue text-white'
                    : 'text-slate-700 hover:bg-white dark:text-neutral-200 dark:hover:bg-neutral-700',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="my-auto py-1">
          {/* Google Calendar Vietnam Weekdays: Cn → T7 */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((day) => (
              <span
                key={day}
                className="py-0.5 text-xs font-medium text-slate-500 dark:text-neutral-400"
              >
                {day}
              </span>
            ))}
          </div>

          {/* Fixed 6-row (42 cells) Day Grid */}
          <div className="grid grid-cols-7 gap-y-0.5 text-center tabular-nums">
            {days.map((cell) => {
              const tooltipContent = resolveTooltipContent(cell);
              const dayNode = interactive ? (
                <button
                  type="button"
                  disabled={cell.isDisabled}
                  aria-current={cell.isToday ? 'date' : undefined}
                  aria-label={tooltipContent ?? cell.fullDate}
                  aria-pressed={cell.isStart || cell.isEnd}
                  onClick={() => onSelectDay?.(cell.key)}
                  className={cn(
                    'grid size-7 place-items-center rounded-full text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
                    !cell.isDisabled && 'cursor-pointer',
                    resolveDayCircleClass(cell, true),
                  )}
                >
                  {cell.dayNumber}
                </button>
              ) : (
                <span
                  aria-current={cell.isToday ? 'date' : undefined}
                  tabIndex={tooltipContent ? 0 : undefined}
                  className={cn(
                    'grid size-7 place-items-center rounded-full text-xs outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40',
                    tooltipContent && 'cursor-default',
                    resolveDayCircleClass(cell, false),
                  )}
                >
                  {cell.dayNumber}
                </span>
              );

              return (
                <div key={cell.key} className="flex items-center justify-center">
                  {tooltipContent ? (
                    <SimpleTooltip content={tooltipContent} delay={80}>
                      {dayNode}
                    </SimpleTooltip>
                  ) : (
                    dayNode
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
