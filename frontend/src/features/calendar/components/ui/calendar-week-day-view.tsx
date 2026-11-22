'use client';

import { Check, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  computeOverlapColumns,
  isSameCalendarDay,
  splitDayItems,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import { CALENDAR_SOURCE_STYLES } from './calendar-styles';

const HOUR_HEIGHT = 56;
const PX_PER_MINUTE = HOUR_HEIGHT / 60;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface CalendarWeekDayViewProps {
  mode: 'week' | 'day';
  days: Date[];
  items: CalendarItem[];
  onSelectItem: (item: CalendarItem) => void;
  onCreateAt: (day: Date, hour: number) => void;
  onFocusDay: (day: Date) => void;
  onToggleTask: (item: CalendarItem) => void;
}

function formatHm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export function CalendarWeekDayView({
  mode,
  days,
  items,
  onSelectItem,
  onCreateAt,
  onFocusDay,
  onToggleTask,
}: CalendarWeekDayViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [today] = useState(() => new Date());
  const hasToday = days.some((d) => isSameCalendarDay(d, today));
  const firstDayKey = days[0] ? toLocalDateKey(days[0]) : '';

  useEffect(() => {
    if (!scrollRef.current) {
      return;
    }
    const targetHour = hasToday ? Math.max(0, new Date().getHours() - 1) : 7;
    scrollRef.current.scrollTop = targetHour * HOUR_HEIGHT;
  }, [mode, firstDayKey, hasToday]);

  const dayColumns = useMemo(
    () =>
      days.map((day) => {
        const { milestones, tasks, timed } = splitDayItems(items, day);
        const positioned = computeOverlapColumns(timed, day, PX_PER_MINUTE);
        return {
          key: toLocalDateKey(day),
          day,
          milestones,
          tasks,
          positioned,
        };
      }),
    [days, items],
  );

  const hasAllDayBanner = dayColumns.some(
    (col) => col.milestones.length > 0 || col.tasks.length > 0,
  );
  const minGridWidthClass = mode === 'week' ? 'min-w-[740px]' : 'min-w-0';
  const gridColsClass = mode === 'week' ? 'grid-cols-7' : 'grid-cols-1';
  const currentTimeTopPx = (today.getHours() * 60 + today.getMinutes()) * PX_PER_MINUTE;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div ref={scrollRef} className="flex-1 overflow-auto">
        <div className={minGridWidthClass}>
          {/* Sticky Header + All-day Milestones & Task Deadlines */}
          <div className="border-line/70 bg-drive-surface sticky top-0 z-20 border-b shadow-2xs">
            {/* Day Column Headers */}
            <div className="flex">
              <div className="border-line/60 text-fg-subtle flex w-14 shrink-0 items-center justify-center border-r text-[10px] font-semibold uppercase">
                GMT+7
              </div>
              <div className={`grid flex-1 ${gridColsClass}`}>
                {dayColumns.map(({ key, day }) => {
                  const isToday = isSameCalendarDay(day, today);
                  const weekdayLabel = new Intl.DateTimeFormat('vi-VN', {
                    weekday: 'short',
                  }).format(day);

                  return (
                    <div
                      key={key}
                      className="border-line/60 flex flex-col items-center justify-center border-r py-2 last:border-r-0"
                    >
                      <span
                        className={`text-[11px] font-semibold uppercase ${
                          isToday ? 'text-drive-blue' : 'text-fg-subtle'
                        }`}
                      >
                        {weekdayLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFocusDay(day)}
                        className={`mt-1 flex size-8 cursor-pointer items-center justify-center rounded-full text-sm font-bold transition-colors ${
                          isToday
                            ? 'bg-drive-blue text-white shadow-xs'
                            : 'text-fg hover:bg-surface-2'
                        }`}
                      >
                        {day.getDate()}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* All-Day Banner Row: Cycle Milestones + Task Deadlines */}
            {hasAllDayBanner && (
              <div className="border-line/60 bg-drive-bg/50 flex border-t">
                <div className="border-line/60 text-fg-subtle flex w-14 shrink-0 items-center justify-center border-r px-1 text-center text-[10px] font-semibold">
                  Mốc & Hạn
                </div>
                <div className={`grid max-h-28 flex-1 overflow-y-auto ${gridColsClass}`}>
                  {dayColumns.map(({ key, milestones, tasks }) => (
                    <div
                      key={key}
                      className="border-line/60 space-y-1 border-r p-1.5 last:border-r-0"
                    >
                      {milestones.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectItem(m)}
                          className={`flex w-full cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-[11px] transition-colors ${CALENDAR_SOURCE_STYLES.CYCLE.pillClass}`}
                        >
                          <span className="shrink-0 font-bold">{formatHm(m.startTime)}</span>
                          <span className="min-w-0 flex-1 truncate font-medium">{m.title}</span>
                        </button>
                      ))}

                      {tasks.map((t) => {
                        const isDone = Boolean(t.isCompleted);
                        return (
                          <div
                            key={t.id}
                            className={`flex w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors ${CALENDAR_SOURCE_STYLES.TASK.pillClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => onToggleTask(t)}
                              aria-label={
                                isDone ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'
                              }
                              className={`flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded-full border ${
                                isDone
                                  ? 'border-amber-700 bg-amber-700 text-white'
                                  : 'border-amber-600/80 bg-white/80'
                              }`}
                            >
                              {isDone && <Check className="size-2 stroke-[3]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectItem(t)}
                              className="min-w-0 flex-1 cursor-pointer text-left"
                            >
                              <span
                                className={`block truncate font-medium ${
                                  isDone ? 'line-through opacity-65' : ''
                                }`}
                              >
                                {t.title}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 24-Hour Timeline Body */}
          <div className="relative flex" style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}>
            {/* Time Axis */}
            <div className="border-line/60 bg-drive-surface w-14 shrink-0 border-r select-none">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="text-fg-subtle pr-2 text-right text-[11px]"
                >
                  <span className="relative -top-2 inline-block">
                    {hour > 0 ? formatHourLabel(hour) : ''}
                  </span>
                </div>
              ))}
            </div>

            {/* Day Columns */}
            <div className={`relative grid flex-1 ${gridColsClass}`}>
              {dayColumns.map(({ key, day, positioned }) => {
                const isToday = isSameCalendarDay(day, today);
                return (
                  <div key={key} className="border-line/60 relative border-r last:border-r-0">
                    {HOURS.map((hour) => (
                      <button
                        key={hour}
                        type="button"
                        onClick={() => onCreateAt(day, hour)}
                        aria-label={`Tạo sự kiện ngày ${day.getDate()}/${day.getMonth() + 1} lúc ${formatHourLabel(hour)}`}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                        className="border-line/40 hover:bg-drive-blue-container/20 block w-full cursor-pointer border-b text-left transition-colors"
                      />
                    ))}

                    {isToday && (
                      <div
                        style={{ top: `${currentTimeTopPx}px` }}
                        className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                      >
                        <div className="bg-danger -ml-1 size-2 rounded-full" />
                        <div className="bg-danger h-[2px] flex-1" />
                      </div>
                    )}

                    {positioned.map(({ item, colIndex, totalCols, topPx, heightPx }) => {
                      const leftPct = (colIndex / totalCols) * 100;
                      const widthPct = (1 / totalCols) * 100;
                      const timeRange = `${formatHm(item.startTime)} – ${formatHm(item.endTime)}`;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectItem(item);
                          }}
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                          }}
                          className="absolute z-10 flex cursor-pointer flex-col overflow-hidden rounded-xl border border-emerald-500/40 bg-emerald-50/95 p-1.5 text-left text-xs text-emerald-950 shadow-2xs transition-shadow hover:shadow-md dark:border-emerald-700/60 dark:bg-emerald-950/85 dark:text-emerald-100"
                        >
                          <p className="truncate leading-tight font-semibold">{item.title}</p>
                          <p className="mt-0.5 text-[10px] opacity-80">{timeRange}</p>
                          {item.location && heightPx >= 52 && (
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] opacity-80">
                              <MapPin className="size-2.5 shrink-0" />
                              <span className="truncate">{item.location}</span>
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
