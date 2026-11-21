'use client';

import { Check } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  type CalendarGridDay,
  groupItemsByDay,
  isSameCalendarDay,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import { CALENDAR_SOURCE_STYLES } from './calendar-styles';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

interface CalendarMonthViewProps {
  gridCells: CalendarGridDay[];
  items: CalendarItem[];
  onSelectItem: (item: CalendarItem) => void;
  onCreateAt: (day: Date) => void;
  onFocusDay: (day: Date) => void;
  onToggleTask: (item: CalendarItem) => void;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function CalendarMonthView({
  gridCells,
  items,
  onSelectItem,
  onCreateAt,
  onFocusDay,
  onToggleTask,
}: CalendarMonthViewProps) {
  const [today] = useState(() => new Date());
  const grouped = useMemo(
    () =>
      groupItemsByDay(
        items,
        gridCells.map((c) => c.date),
      ),
    [items, gridCells],
  );

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Weekday Header */}
      <div className="border-line/70 bg-drive-bg/70 grid shrink-0 grid-cols-7 border-b">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-fg-subtle py-2 text-center text-[11px] font-semibold tracking-wider uppercase"
          >
            {label}
          </div>
        ))}
      </div>

      {/* 6x7 Month Cells */}
      <div className="grid flex-1 grid-cols-7 overflow-y-auto lg:grid-rows-6 lg:overflow-hidden">
        {gridCells.map((cell, index) => {
          const dayKey = toLocalDateKey(cell.date);
          const dayItems = grouped.get(dayKey) ?? [];
          const isToday = isSameCalendarDay(cell.date, today);
          const visibleItems = dayItems.slice(0, 3);
          const overflowCount = dayItems.length - visibleItems.length;
          const isLastCol = (index + 1) % 7 === 0;
          const isLastRow = index >= 35;

          return (
            <div
              key={dayKey}
              onClick={() => onCreateAt(cell.date)}
              className={`hover:bg-drive-bg/50 flex min-h-[94px] cursor-pointer flex-col p-1.5 transition-colors sm:min-h-[110px] lg:min-h-0 ${
                !isLastCol ? 'border-line/60 border-r' : ''
              } ${!isLastRow ? 'border-line/60 border-b' : ''} ${
                cell.inCurrentMonth ? 'bg-drive-surface' : 'bg-drive-bg/35'
              }`}
            >
              {/* Day Number */}
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onFocusDay(cell.date);
                  }}
                  aria-label={`Xem ngày ${cell.date.getDate()}/${cell.date.getMonth() + 1}`}
                  className={`flex size-6 cursor-pointer items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    isToday
                      ? 'bg-drive-blue text-white shadow-2xs'
                      : cell.inCurrentMonth
                        ? 'text-fg hover:bg-surface-2'
                        : 'text-fg-subtle/50 hover:bg-surface-2'
                  }`}
                >
                  {cell.date.getDate()}
                </button>
              </div>

              {/* Compact Event Pills */}
              <div className="min-w-0 flex-1 space-y-1">
                {visibleItems.map((item) => {
                  const style = CALENDAR_SOURCE_STYLES[item.source];
                  const isTask = item.source === 'TASK';
                  const isDone = Boolean(item.isCompleted);

                  return (
                    <div
                      key={item.id}
                      onClick={(e) => e.stopPropagation()}
                      className={`flex w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] leading-tight transition-colors ${style.pillClass}`}
                    >
                      {isTask ? (
                        <button
                          type="button"
                          onClick={() => onToggleTask(item)}
                          aria-label={isDone ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'}
                          className={`flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-full border ${
                            isDone
                              ? 'border-amber-700 bg-amber-700 text-white'
                              : 'border-amber-600/80 bg-white/80'
                          }`}
                        >
                          {isDone && <Check className="size-2 stroke-[3]" />}
                        </button>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`size-1.5 shrink-0 rounded-full ${style.dotClass}`}
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 text-left"
                      >
                        {item.source === 'PERSONAL' && (
                          <span className="hidden shrink-0 font-semibold opacity-80 sm:inline">
                            {formatShortTime(item.startTime)}
                          </span>
                        )}
                        <span
                          className={`min-w-0 flex-1 truncate font-medium ${
                            isDone ? 'line-through opacity-65' : ''
                          }`}
                        >
                          {item.title}
                        </span>
                      </button>
                    </div>
                  );
                })}

                {overflowCount > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFocusDay(cell.date);
                    }}
                    className="text-drive-blue hover:bg-drive-blue-container/40 w-full cursor-pointer rounded px-1.5 py-0.5 text-left text-[11px] font-semibold"
                  >
                    +{overflowCount} khác
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
