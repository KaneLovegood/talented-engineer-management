'use client';

import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

import {
  buildCalendarMonthCells,
  buildYearPage,
  type CalendarMonth,
  getTodayIso,
  getYearPageStart,
  isIsoDateDisabled,
  isMonthDisabled,
  isYearDisabled,
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  MONTH_LABELS_VI,
  parseIsoDate,
  resolveInitialViewMonth,
  shiftCalendarMonth,
  WEEKDAY_LABELS_VI,
  YEAR_PAGE_SIZE,
} from './date-input-utils';

export interface DatePickerCalendarProps {
  selectedIso: string;
  minIso?: string;
  maxIso?: string;
  isMobile: boolean;
  onSelectDate: (iso: string) => void;
  onClear: () => void;
}

type CalendarView = 'days' | 'months' | 'years';

function resolveDayButtonClass({
  inCurrentMonth,
  isDisabled,
  isSelected,
  isToday,
}: {
  inCurrentMonth: boolean;
  isDisabled: boolean;
  isSelected: boolean;
  isToday: boolean;
}): string {
  if (isSelected && isToday) {
    return 'bg-drive-blue text-drive-blue-on font-semibold ring-2 ring-accent/40 ring-offset-1 ring-offset-surface';
  }
  if (isSelected) {
    return 'bg-drive-blue text-drive-blue-on font-semibold shadow-2xs';
  }
  if (isDisabled) {
    return 'cursor-not-allowed text-fg-subtle/35 line-through decoration-fg-subtle/30';
  }
  if (isToday) {
    return 'ring-1 ring-inset ring-accent text-accent font-semibold hover:bg-accent-soft/50';
  }
  if (inCurrentMonth) {
    return 'text-fg hover:bg-surface-2';
  }
  return 'text-fg-subtle/55 hover:bg-surface-2 hover:text-fg-muted';
}

function resolveMonthButtonClass({
  isDisabled,
  isSelectedMonth,
  isViewedMonth,
}: {
  isDisabled: boolean;
  isSelectedMonth: boolean;
  isViewedMonth: boolean;
}): string {
  if (isDisabled) {
    return 'cursor-not-allowed text-fg-subtle/35';
  }
  if (isSelectedMonth) {
    return 'bg-drive-blue text-drive-blue-on font-semibold shadow-2xs';
  }
  if (isViewedMonth) {
    return 'bg-accent-soft text-accent font-semibold';
  }
  return 'text-fg hover:bg-surface-2';
}

function resolveYearButtonClass({
  isDisabled,
  isSelectedYear,
  isViewedYear,
}: {
  isDisabled: boolean;
  isSelectedYear: boolean;
  isViewedYear: boolean;
}): string {
  if (isDisabled) {
    return 'cursor-not-allowed text-fg-subtle/35';
  }
  if (isSelectedYear) {
    return 'bg-drive-blue text-drive-blue-on font-semibold shadow-2xs';
  }
  if (isViewedYear) {
    return 'bg-accent-soft text-accent font-semibold';
  }
  return 'text-fg hover:bg-surface-2';
}

export function DatePickerCalendar({
  isMobile,
  maxIso,
  minIso,
  onClear,
  onSelectDate,
  selectedIso,
}: DatePickerCalendarProps) {
  const [view, setView] = useState<CalendarView>('days');
  const [viewMonth, setViewMonth] = useState<CalendarMonth>(() =>
    resolveInitialViewMonth(selectedIso, minIso, maxIso),
  );
  const [yearPageStart, setYearPageStart] = useState<number>(() =>
    getYearPageStart(viewMonth.year),
  );

  const todayIso = useMemo(() => getTodayIso(), []);
  const selectedParts = useMemo(() => parseIsoDate(selectedIso), [selectedIso]);
  const cells = useMemo(
    () => buildCalendarMonthCells(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month],
  );
  const yearPage = useMemo(() => buildYearPage(yearPageStart), [yearPageStart]);

  const isTodayDisabled = isIsoDateDisabled(todayIso, minIso, maxIso);

  let isPrevDisabled: boolean;
  let isNextDisabled: boolean;
  let prevAriaLabel = 'Tháng trước';
  let nextAriaLabel = 'Tháng sau';

  if (view === 'days') {
    isPrevDisabled = viewMonth.year <= MIN_CALENDAR_YEAR && viewMonth.month <= 0;
    isNextDisabled = viewMonth.year >= MAX_CALENDAR_YEAR && viewMonth.month >= 11;
  } else if (view === 'months') {
    isPrevDisabled = viewMonth.year <= MIN_CALENDAR_YEAR;
    isNextDisabled = viewMonth.year >= MAX_CALENDAR_YEAR;
    prevAriaLabel = 'Năm trước';
    nextAriaLabel = 'Năm sau';
  } else {
    isPrevDisabled = yearPageStart <= MIN_CALENDAR_YEAR;
    isNextDisabled = yearPageStart + YEAR_PAGE_SIZE > MAX_CALENDAR_YEAR;
    prevAriaLabel = '12 năm trước';
    nextAriaLabel = '12 năm sau';
  }

  const handlePrev = () => {
    if (view === 'days') {
      setViewMonth((prev) => shiftCalendarMonth(prev, -1));
      return;
    }
    if (view === 'months') {
      setViewMonth((prev) => ({
        ...prev,
        year: Math.max(MIN_CALENDAR_YEAR, prev.year - 1),
      }));
      return;
    }
    setYearPageStart((prev) => Math.max(MIN_CALENDAR_YEAR, prev - YEAR_PAGE_SIZE));
  };

  const handleNext = () => {
    if (view === 'days') {
      setViewMonth((prev) => shiftCalendarMonth(prev, 1));
      return;
    }
    if (view === 'months') {
      setViewMonth((prev) => ({
        ...prev,
        year: Math.min(MAX_CALENDAR_YEAR, prev.year + 1),
      }));
      return;
    }
    setYearPageStart((prev) =>
      prev + YEAR_PAGE_SIZE <= MAX_CALENDAR_YEAR ? prev + YEAR_PAGE_SIZE : prev,
    );
  };

  const handleToggleMonthView = () => {
    setView((prev) => (prev === 'months' ? 'days' : 'months'));
  };

  const handleToggleYearView = () => {
    if (view === 'years') {
      setView('days');
      return;
    }
    setYearPageStart(getYearPageStart(viewMonth.year));
    setView('years');
  };

  const firstYearInPage = yearPage[0] ?? viewMonth.year;
  const lastYearInPage = yearPage[yearPage.length - 1] ?? viewMonth.year;
  const yearRangeLabel =
    firstYearInPage === lastYearInPage
      ? `${firstYearInPage}`
      : `${firstYearInPage}–${lastYearInPage}`;

  return (
    <div className="select-none">
      {/* Header Bar */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            aria-expanded={view === 'months'}
            aria-label="Chọn tháng"
            onClick={handleToggleMonthView}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
              isMobile ? 'h-9 px-2.5 text-sm' : 'h-7 px-2.5 text-xs',
              view === 'months' ? 'bg-accent-soft text-accent' : 'text-fg hover:bg-surface-2',
            )}
          >
            <span>Tháng {viewMonth.month + 1}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'size-3.5 transition-transform duration-150',
                view === 'months' && 'rotate-180',
              )}
            />
          </button>

          <button
            type="button"
            aria-expanded={view === 'years'}
            aria-label="Chọn năm"
            onClick={handleToggleYearView}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full font-semibold whitespace-nowrap tabular-nums transition-colors focus-visible:ring-2 focus-visible:outline-none',
              isMobile ? 'h-9 px-2.5 text-sm' : 'h-7 px-2.5 text-xs',
              view === 'years' ? 'bg-accent-soft text-accent' : 'text-fg hover:bg-surface-2',
            )}
          >
            <span>{view === 'years' ? yearRangeLabel : viewMonth.year}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'size-3.5 transition-transform duration-150',
                view === 'years' && 'rotate-180',
              )}
            />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={isPrevDisabled}
            aria-label={prevAriaLabel}
            onClick={handlePrev}
            className={cn(
              'text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35',
              isMobile ? 'size-9' : 'size-7',
            )}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={isNextDisabled}
            aria-label={nextAriaLabel}
            onClick={handleNext}
            className={cn(
              'text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35',
              isMobile ? 'size-9' : 'size-7',
            )}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Calendar Grid Body */}
      <div className={cn('flex flex-col', isMobile ? 'min-h-[288px]' : 'min-h-[226px]')}>
        {view === 'days' && (
          <div>
            <div className="mb-1 grid grid-cols-7 text-center">
              {WEEKDAY_LABELS_VI.map((label) => (
                <span
                  key={label}
                  className={cn(
                    'text-fg-subtle text-[11px] font-semibold select-none',
                    isMobile ? 'py-1' : 'py-0.5',
                  )}
                >
                  {label}
                </span>
              ))}
            </div>

            <div
              className={cn(
                'grid grid-cols-7 text-center tabular-nums',
                isMobile ? 'gap-y-1' : 'gap-y-0.5',
              )}
            >
              {cells.map((cell) => {
                const isSelected = cell.iso === selectedIso;
                const isToday = cell.iso === todayIso;
                const isDisabled = isIsoDateDisabled(cell.iso, minIso, maxIso);

                return (
                  <div key={cell.iso} className="flex items-center justify-center">
                    <button
                      type="button"
                      disabled={isDisabled}
                      aria-label={cell.ariaLabel}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      onClick={() => onSelectDate(cell.iso)}
                      className={cn(
                        'focus-visible:ring-accent focus-visible:ring-offset-surface flex items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
                        !isDisabled && 'cursor-pointer',
                        isMobile ? 'size-10 max-w-full text-sm' : 'size-8 text-xs',
                        resolveDayButtonClass({
                          inCurrentMonth: cell.inCurrentMonth,
                          isDisabled,
                          isSelected,
                          isToday,
                        }),
                      )}
                    >
                      {cell.day}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {view === 'months' && (
          <div className="grid flex-1 grid-cols-3 content-center gap-2 py-1">
            {MONTH_LABELS_VI.map((label, monthIdx) => {
              const isDisabled = isMonthDisabled(viewMonth.year, monthIdx, minIso, maxIso);
              const isSelectedMonth =
                selectedParts?.year === viewMonth.year && selectedParts?.month === monthIdx;
              const isViewedMonth = monthIdx === viewMonth.month;

              return (
                <button
                  key={label}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelectedMonth}
                  onClick={() => {
                    setViewMonth((prev) => ({ year: prev.year, month: monthIdx }));
                    setView('days');
                  }}
                  className={cn(
                    'focus-visible:ring-accent focus-visible:ring-offset-surface rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
                    !isDisabled && 'cursor-pointer',
                    isMobile ? 'h-11 text-sm' : 'h-9 text-xs',
                    resolveMonthButtonClass({
                      isDisabled,
                      isSelectedMonth,
                      isViewedMonth,
                    }),
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {view === 'years' && (
          <div className="grid flex-1 grid-cols-3 content-center gap-2 py-1 tabular-nums">
            {yearPage.map((year) => {
              const isDisabled = isYearDisabled(year, minIso, maxIso);
              const isSelectedYear = selectedParts?.year === year;
              const isViewedYear = year === viewMonth.year;

              return (
                <button
                  key={year}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelectedYear}
                  onClick={() => {
                    setViewMonth((prev) => ({ year, month: prev.month }));
                    setView('months');
                  }}
                  className={cn(
                    'focus-visible:ring-accent focus-visible:ring-offset-surface rounded-xl transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
                    !isDisabled && 'cursor-pointer',
                    isMobile ? 'h-11 text-sm' : 'h-9 text-xs',
                    resolveYearButtonClass({
                      isDisabled,
                      isSelectedYear,
                      isViewedYear,
                    }),
                  )}
                >
                  {year}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="border-line/70 mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5">
        <button
          type="button"
          disabled={!selectedIso}
          onClick={onClear}
          className={cn(
            'text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 cursor-pointer rounded-full font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
            isMobile ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-xs',
          )}
        >
          Xóa
        </button>

        <button
          type="button"
          disabled={isTodayDisabled}
          onClick={() => onSelectDate(todayIso)}
          className={cn(
            'bg-accent-soft/60 text-accent hover:bg-accent-soft focus-visible:ring-accent/40 cursor-pointer rounded-full font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
            isMobile ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-xs',
          )}
        >
          Hôm nay
        </button>
      </div>
    </div>
  );
}
