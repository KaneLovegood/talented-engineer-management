'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { DriveSurface } from '@/components/ui/drive-surface';
import type { CalendarSourceFilterState } from '@/features/calendar/hooks/use-full-calendar';
import {
  buildDayDotMap,
  getMonthGridDaysMondayFirst,
  isSameCalendarDay,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import type {
  CalendarItem,
  CalendarItemSource,
} from '@/features/companion-panel/types/companion.types';

import { CALENDAR_SOURCE_STYLES } from './calendar-styles';

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const SOURCES: readonly CalendarItemSource[] = ['CYCLE', 'PERSONAL', 'TASK'];

interface CalendarSidebarProps {
  anchorDate: Date;
  sidebarMonth: Date;
  onChangeSidebarMonth: (month: Date) => void;
  onSelectDate: (date: Date) => void;
  miniMonthItems: CalendarItem[];
  sourceFilters: CalendarSourceFilterState;
  onToggleSource: (source: CalendarItemSource) => void;
  sourceCounts: Record<CalendarItemSource, number>;
  showCompletedTasks: boolean;
  onToggleCompletedTasks: (show: boolean) => void;
}

export function CalendarSidebar({
  anchorDate,
  sidebarMonth,
  onChangeSidebarMonth,
  onSelectDate,
  miniMonthItems,
  sourceFilters,
  onToggleSource,
  sourceCounts,
  showCompletedTasks,
  onToggleCompletedTasks,
}: CalendarSidebarProps) {
  const [today] = useState(() => new Date());
  const year = sidebarMonth.getFullYear();
  const month = sidebarMonth.getMonth();

  const days = useMemo(() => getMonthGridDaysMondayFirst(year, month), [year, month]);
  const dotMap = useMemo(
    () =>
      buildDayDotMap(
        miniMonthItems,
        days.map((d) => d.date),
      ),
    [miniMonthItems, days],
  );

  const monthLabel = new Intl.DateTimeFormat('vi-VN', {
    month: 'long',
    year: 'numeric',
  }).format(sidebarMonth);

  return (
    <aside className="border-line/60 bg-drive-bg/50 hidden w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r p-4 xl:flex">
      {/* Mini Month Calendar */}
      <div className="border-line/70 bg-drive-surface rounded-2xl border p-3 shadow-2xs">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-fg text-xs font-semibold capitalize">{monthLabel}</span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onChangeSidebarMonth(new Date(year, month - 1, 1))}
              aria-label="Tháng trước"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-6 cursor-pointer items-center justify-center rounded-full"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeSidebarMonth(new Date(year, month + 1, 1))}
              aria-label="Tháng sau"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-6 cursor-pointer items-center justify-center rounded-full"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="mb-1 grid grid-cols-7 text-center">
          {WEEKDAY_HEADERS.map((wd) => (
            <span key={wd} className="text-fg-subtle py-1 text-[10px] font-semibold select-none">
              {wd}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-0.5 text-center">
          {days.map((day) => {
            const isToday = isSameCalendarDay(day.date, today);
            const isSelected = isSameCalendarDay(day.date, anchorDate);
            const dots = dotMap.get(toLocalDateKey(day.date));

            return (
              <button
                key={day.date.toISOString()}
                type="button"
                onClick={() => onSelectDate(day.date)}
                aria-label={new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full' }).format(
                  day.date,
                )}
                aria-pressed={isSelected}
                className={`mx-auto flex h-8 w-7 cursor-pointer flex-col items-center justify-center rounded-full text-[11px] transition-colors ${
                  isToday
                    ? 'bg-drive-blue font-bold text-white'
                    : isSelected
                      ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold'
                      : day.inCurrentMonth
                        ? 'text-fg hover:bg-surface-2'
                        : 'text-fg-subtle/45 hover:bg-surface-2'
                }`}
              >
                <span className="leading-none">{day.date.getDate()}</span>
                <span className="mt-0.5 flex h-1 items-center justify-center gap-0.5">
                  {dots?.hasCycle && (
                    <span
                      aria-hidden="true"
                      className={`size-1 rounded-full ${isToday ? 'bg-white' : 'bg-drive-blue'}`}
                    />
                  )}
                  {dots?.hasPersonal && (
                    <span
                      aria-hidden="true"
                      className={`size-1 rounded-full ${isToday ? 'bg-emerald-200' : 'bg-emerald-500'}`}
                    />
                  )}
                  {dots?.hasTask && (
                    <span
                      aria-hidden="true"
                      className={`size-1 rounded-full ${isToday ? 'bg-amber-200' : 'bg-amber-500'}`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Source Filters */}
      <DriveSurface as="section" className="p-3.5 sm:p-4">
        <h3 className="text-fg-subtle mb-2.5 text-[11px] font-bold tracking-wider uppercase">
          Lịch hiển thị
        </h3>
        <div className="space-y-2">
          {SOURCES.map((source) => {
            const style = CALENDAR_SOURCE_STYLES[source];
            const checked = sourceFilters[source];
            return (
              <label
                key={source}
                className="hover:bg-surface-2 flex cursor-pointer items-center justify-between rounded-xl px-2 py-1.5 text-xs transition-colors"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleSource(source)}
                    className={`size-3.5 cursor-pointer rounded ${style.checkboxClass}`}
                  />
                  <span className="text-fg font-medium">{style.label}</span>
                </span>
                <span className="bg-drive-surface border-line text-fg-subtle rounded-full border px-2 py-0.5 text-[10px] font-semibold">
                  {sourceCounts[source]}
                </span>
              </label>
            );
          })}
        </div>

        <div className="border-line/60 mt-3 border-t pt-3">
          <label className="hover:bg-surface-2 flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1 text-xs transition-colors">
            <input
              type="checkbox"
              checked={showCompletedTasks}
              onChange={(e) => onToggleCompletedTasks(e.target.checked)}
              className="size-3.5 cursor-pointer rounded accent-amber-600"
            />
            <span className="text-fg-muted">Hiện nhiệm vụ đã xong</span>
          </label>
        </div>
      </DriveSurface>

      {/* Period Summary */}
      <div className="border-line/70 bg-drive-surface rounded-2xl border p-3.5 text-xs shadow-2xs">
        <p className="text-fg-subtle mb-2 text-[11px] font-bold tracking-wider uppercase">
          Tổng quan kỳ đang xem
        </p>
        <div className="space-y-1.5">
          {SOURCES.map((source) => {
            const style = CALENDAR_SOURCE_STYLES[source];
            return (
              <div key={source} className="flex items-center justify-between">
                <span className="text-fg-muted flex items-center gap-2">
                  <span aria-hidden="true" className={`size-2 rounded-full ${style.dotClass}`} />
                  {style.shortLabel}
                </span>
                <span className="text-fg font-semibold">{sourceCounts[source]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
