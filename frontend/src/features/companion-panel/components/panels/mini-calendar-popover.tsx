'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  getMonthCalendarDays,
  isSameCalendarDay,
} from '@/features/companion-panel/lib/calendar-day';

const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

interface MiniCalendarPopoverProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

/** Google Drive-style mini month calendar popover for picking a day in the companion calendar. */
export function MiniCalendarPopover({
  selectedDate,
  onSelectDate,
}: MiniCalendarPopoverProps) {
  const [viewMonth, setViewMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );

  useEffect(() => {
    setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  }, [selectedDate]);

  const today = new Date();
  const days = getMonthCalendarDays(viewMonth.getFullYear(), viewMonth.getMonth());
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
      className="absolute top-full left-3 z-40 mt-1.5 w-[264px] rounded-2xl border border-line/70 bg-surface p-3.5 shadow-xl animate-in fade-in zoom-in-95 duration-150 dark:border-neutral-700/80 dark:bg-neutral-900"
    >
      {/* Month & Year Header */}
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="text-sm font-medium text-fg capitalize">{monthLabel}</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Tháng trước"
            className="flex size-7 cursor-pointer items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Tháng sau"
            className="flex size-7 cursor-pointer items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_LABELS.map((label) => (
          <span
            key={label}
            className="py-1 text-[11px] font-medium text-fg-subtle select-none"
          >
            {label}
          </span>
        ))}
      </div>

      {/* 6x7 Day Grid */}
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {days.map((day) => {
          const isSelected = isSameCalendarDay(day.date, selectedDate);
          const isToday = isSameCalendarDay(day.date, today);

          return (
            <button
              key={day.date.toISOString()}
              type="button"
              onClick={() => onSelectDate(day.date)}
              aria-label={new Intl.DateTimeFormat('vi-VN', {
                dateStyle: 'full',
              }).format(day.date)}
              aria-pressed={isSelected}
              className={`mx-auto flex size-8 cursor-pointer items-center justify-center rounded-full text-xs transition-colors ${
                isSelected
                  ? 'bg-[#c2e7ff] font-semibold text-[#041e49] dark:bg-blue-900/80 dark:text-blue-100'
                  : isToday
                    ? 'ring-1 ring-primary font-semibold text-primary hover:bg-surface-2'
                    : day.inCurrentMonth
                      ? 'text-fg hover:bg-surface-2'
                      : 'text-fg-subtle/45 hover:bg-surface-2'
              }`}
            >
              {day.date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
