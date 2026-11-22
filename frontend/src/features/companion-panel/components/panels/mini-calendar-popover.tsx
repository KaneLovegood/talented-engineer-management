'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { useCalendarRange } from '@/features/companion-panel/hooks/use-companion-calendar';
import {
  buildDayDotMap,
  getMonthCalendarDays,
  getMonthRange,
  isSameCalendarDay,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

interface MiniCalendarPopoverProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

/** Google Drive-style mini month calendar popover for picking a day in the companion calendar. */
export function MiniCalendarPopover({ selectedDate, onSelectDate }: MiniCalendarPopoverProps) {
  const [viewMonth, setViewMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );

  useEffect(() => {
    setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  }, [selectedDate]);

  const [today] = useState(() => new Date());
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const days = useMemo(() => getMonthCalendarDays(year, month), [year, month]);
  const { from, to } = useMemo(() => getMonthRange(year, month, false), [year, month]);
  const { items } = useCalendarRange(from, to, true);
  const dotMap = useMemo(
    () =>
      buildDayDotMap(
        items,
        days.map((d) => d.date),
      ),
    [items, days],
  );

  const monthLabel = new Intl.DateTimeFormat('vi-VN', {
    month: 'long',
    year: 'numeric',
  }).format(viewMonth);

  const handlePrevMonth = () => {
    setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setViewMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  return (
    <div
      role="dialog"
      aria-label="Chọn ngày"
      className="border-line/70 bg-surface animate-in fade-in zoom-in-95 absolute top-full left-3 z-40 mt-1.5 w-[264px] rounded-2xl border p-3.5 shadow-xl duration-150 dark:border-neutral-700/80 dark:bg-neutral-900"
    >
      {/* Month & Year Header */}
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="text-fg text-sm font-medium capitalize">{monthLabel}</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Tháng trước"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Tháng sau"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label} className="text-fg-subtle py-1 text-[11px] font-medium select-none">
            {label}
          </span>
        ))}
      </div>

      {/* 6x7 Day Grid */}
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {days.map((day) => {
          const isSelected = isSameCalendarDay(day.date, selectedDate);
          const isToday = isSameCalendarDay(day.date, today);
          const dots = dotMap.get(toLocalDateKey(day.date));

          return (
            <button
              key={day.date.toISOString()}
              type="button"
              onClick={() => onSelectDate(day.date)}
              aria-label={new Intl.DateTimeFormat('vi-VN', {
                dateStyle: 'full',
              }).format(day.date)}
              aria-pressed={isSelected}
              className={`mx-auto flex h-9 w-8 cursor-pointer flex-col items-center justify-center rounded-full text-xs transition-colors ${
                isSelected
                  ? 'bg-[#c2e7ff] font-semibold text-[#041e49] dark:bg-blue-900/80 dark:text-blue-100'
                  : isToday
                    ? 'ring-primary text-primary hover:bg-surface-2 font-semibold ring-1'
                    : day.inCurrentMonth
                      ? 'text-fg hover:bg-surface-2'
                      : 'text-fg-subtle/45 hover:bg-surface-2'
              }`}
            >
              <span className="leading-none">{day.date.getDate()}</span>
              <span className="mt-0.5 flex h-1.5 items-center justify-center gap-0.5">
                {dots?.hasCycle && (
                  <span aria-hidden="true" className="bg-drive-blue size-1 rounded-full" />
                )}
                {dots?.hasPersonal && (
                  <span aria-hidden="true" className="size-1 rounded-full bg-emerald-500" />
                )}
                {dots?.hasTask && (
                  <span aria-hidden="true" className="size-1 rounded-full bg-amber-500" />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
