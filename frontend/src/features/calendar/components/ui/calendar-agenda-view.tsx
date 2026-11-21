'use client';

import { CalendarDays, Check, MapPin, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import {
  groupItemsByDay,
  isSameCalendarDay,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import { CALENDAR_SOURCE_STYLES } from './calendar-styles';

interface CalendarAgendaViewProps {
  days: Date[];
  items: CalendarItem[];
  onSelectItem: (item: CalendarItem) => void;
  onToggleTask: (item: CalendarItem) => void;
  onCreate: () => void;
}

function formatHm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function CalendarAgendaView({
  days,
  items,
  onSelectItem,
  onToggleTask,
  onCreate,
}: CalendarAgendaViewProps) {
  const [today] = useState(() => new Date());
  const grouped = useMemo(() => groupItemsByDay(items, days), [items, days]);

  const nonEmptyDays = useMemo(
    () => days.filter((day) => (grouped.get(toLocalDateKey(day))?.length ?? 0) > 0),
    [days, grouped],
  );

  if (nonEmptyDays.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={<CalendarDays />}
          title="Không có lịch trình nào trong 30 ngày tới"
          description="Thử bật thêm nguồn lịch ở bộ lọc hoặc tạo một sự kiện cá nhân mới."
          variant="dashed"
          action={
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              onClick={onCreate}
            >
              <Plus className="size-4" />
              <span>Tạo sự kiện</span>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="bg-drive-bg/40 flex-1 overflow-y-auto p-3 sm:p-5">
      <div className="mx-auto max-w-4xl space-y-4">
        {nonEmptyDays.map((day) => {
          const key = toLocalDateKey(day);
          const dayItems = grouped.get(key) ?? [];
          const isToday = isSameCalendarDay(day, today);
          const weekdayLabel = new Intl.DateTimeFormat('vi-VN', { weekday: 'short' }).format(day);
          const monthLabel = new Intl.DateTimeFormat('vi-VN', {
            month: 'short',
            year: 'numeric',
          }).format(day);

          return (
            <section
              key={key}
              className="border-line/70 bg-drive-surface flex flex-col gap-3 rounded-2xl border p-4 shadow-2xs sm:flex-row sm:gap-5"
            >
              {/* Date Column */}
              <div className="flex shrink-0 items-center gap-3 sm:w-32 sm:flex-col sm:items-start sm:gap-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex size-9 items-center justify-center rounded-full text-sm font-bold ${
                      isToday
                        ? 'bg-drive-blue text-white'
                        : 'bg-drive-bg text-fg border-line border'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                  <div>
                    <p className="text-fg text-xs font-semibold capitalize">{weekdayLabel}</p>
                    <p className="text-fg-subtle text-[11px] capitalize">{monthLabel}</p>
                  </div>
                </div>
                {isToday && (
                  <span className="bg-drive-blue-container text-drive-blue-on-container rounded-full px-2 py-0.5 text-[10px] font-semibold">
                    Hôm nay
                  </span>
                )}
              </div>

              {/* Day Items Stack */}
              <div className="min-w-0 flex-1 space-y-2">
                {dayItems.map((item) => {
                  const style = CALENDAR_SOURCE_STYLES[item.source];
                  const isTask = item.source === 'TASK';
                  const isDone = Boolean(item.isCompleted);
                  const timeLabel =
                    item.source === 'PERSONAL'
                      ? `${formatHm(item.startTime)} – ${formatHm(item.endTime)}`
                      : formatHm(item.startTime);

                  return (
                    <div
                      key={item.id}
                      className={`group flex items-center gap-3 rounded-xl border p-3 transition-all hover:shadow-xs ${style.cardClass}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-8 w-1 shrink-0 rounded-full ${style.accentBarClass}`}
                      />

                      {isTask && (
                        <button
                          type="button"
                          onClick={() => onToggleTask(item)}
                          aria-label={isDone ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'}
                          className={`flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                            isDone
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-amber-500 bg-white hover:border-amber-600'
                          }`}
                        >
                          {isDone && <Check className="size-3 stroke-[3]" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-fg-subtle text-[11px] font-semibold">
                            {timeLabel}
                          </span>
                          <span className="bg-drive-surface border-line text-fg-muted rounded-full border px-2 py-0.5 text-[10px] font-semibold">
                            {style.shortLabel}
                          </span>
                          {item.programName && (
                            <span className="text-drive-blue truncate text-[11px] font-medium">
                              {item.programName}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-fg mt-0.5 truncate text-sm font-semibold ${
                            isDone ? 'line-through opacity-65' : ''
                          }`}
                        >
                          {item.title}
                        </p>
                        {item.location && (
                          <p className="text-fg-muted mt-0.5 flex items-center gap-1 text-xs">
                            <MapPin className="size-3 shrink-0" />
                            <span className="truncate">{item.location}</span>
                          </p>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
