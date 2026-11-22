'use client';

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionCalendar } from '@/features/companion-panel/hooks/use-companion-calendar';
import { useCompanionTasks } from '@/features/companion-panel/hooks/use-companion-tasks';
import {
  computeOverlapColumns,
  parseLocalDateKey,
  toLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import type { CalendarItem } from '@/features/companion-panel/types/companion.types';
import { useAuthSessionStore } from '@/stores/auth.store';

import { CalendarPanelBanner, CalendarPanelEventForm } from './calendar-panel-sections';
import { MiniCalendarPopover } from './mini-calendar-popover';

function formatHm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function CalendarPanel() {
  const router = useRouter();
  const user = useAuthSessionStore((state) => state.user);
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const closeDrawer = useCompanionPanelStore((state) => state.closeDrawer);
  const calendarFocusDate = useCompanionPanelStore((state) => state.calendarFocusDate);
  const setCalendarReturnHref = useCompanionPanelStore((state) => state.setCalendarReturnHref);
  const setCalendarFocusDate = useCompanionPanelStore((state) => state.setCalendarFocusDate);

  const [todayDate] = useState(() => new Date());
  const [currentDate, setCurrentDate] = useState(() => {
    const parsed = calendarFocusDate ? parseLocalDateKey(calendarFocusDate) : null;
    return parsed ?? new Date();
  });

  useEffect(() => {
    if (calendarFocusDate) {
      setCalendarFocusDate(null);
    }
  }, [calendarFocusDate, setCalendarFocusDate]);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formStartTime, setFormStartTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('10:00');
  const [formLocation, setFormLocation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pickerWrapperRef = useRef<HTMLDivElement>(null);

  const { milestones, tasks, timed, createEvent, updateEvent, deleteEvent } = useCompanionCalendar(
    currentDate,
    true,
  );
  const { updateTask } = useCompanionTasks(false);

  useEffect(() => {
    if (!isPickerOpen) {
      return;
    }
    function handleMouseDown(e: MouseEvent) {
      if (pickerWrapperRef.current && !pickerWrapperRef.current.contains(e.target as Node)) {
        setIsPickerOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isPickerOpen]);

  const isToday = currentDate.toDateString() === todayDate.toDateString();

  useEffect(() => {
    if (scrollContainerRef.current) {
      const now = new Date();
      const targetHour = isToday ? now.getHours() : 8;
      scrollContainerRef.current.scrollTop = Math.max(0, targetHour * 48 - 48);
    }
  }, [currentDate, isToday]);

  const positionedTimed = useMemo(
    () => computeOverlapColumns(timed, currentDate, 0.8),
    [timed, currentDate],
  );

  const openCreateForm = () => {
    const wasEditing = Boolean(editingEvent);
    setEditingEvent(null);
    setFormTitle('');
    setFormStartTime('09:00');
    setFormEndTime('10:00');
    setFormLocation('');
    setFormError(null);
    setIsFormOpen((prev) => (wasEditing ? true : !prev));
  };

  const openEditForm = (event: CalendarItem) => {
    setEditingEvent(event);
    setFormTitle(event.title);
    setFormStartTime(formatHm(event.startTime));
    setFormEndTime(formatHm(event.endTime));
    setFormLocation(event.location ?? '');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingEvent(null);
    setFormError(null);
  };

  const handleSubmitEvent = async () => {
    const trimmed = formTitle.trim();
    if (!trimmed) {
      setFormError('Vui lòng nhập tên sự kiện');
      return;
    }

    const [startH, startM] = formStartTime.split(':').map(Number);
    const [endH, endM] = formEndTime.split(':').map(Number);

    const baseStart = editingEvent ? new Date(editingEvent.startTime) : currentDate;
    const baseEnd = editingEvent ? new Date(editingEvent.endTime) : currentDate;

    const start = new Date(
      baseStart.getFullYear(),
      baseStart.getMonth(),
      baseStart.getDate(),
      startH,
      startM,
    );
    const end = new Date(baseEnd.getFullYear(), baseEnd.getMonth(), baseEnd.getDate(), endH, endM);

    if (end.getTime() < start.getTime()) {
      setFormError('Giờ kết thúc phải sau giờ bắt đầu');
      return;
    }

    if (editingEvent) {
      await updateEvent({
        id: editingEvent.id,
        input: {
          title: trimmed,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          location: formLocation.trim() || null,
        },
      });
    } else {
      await createEvent({
        title: trimmed,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: formLocation.trim() || null,
      });
    }

    handleCloseForm();
  };

  const handleExpandFull = () => {
    if (typeof window !== 'undefined') {
      const currentHref = `${window.location.pathname}${window.location.search}`;
      if (!window.location.pathname.startsWith('/dashboard/calendar')) {
        setCalendarReturnHref(currentHref);
      }
    }
    closeDrawer();
    router.push(`/dashboard/calendar?date=${toLocalDateKey(currentDate)}`);
  };

  const formattedDate = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(currentDate);

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const currentTimeTopPx = (todayDate.getHours() * 60 + todayDate.getMinutes()) * 0.8;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Date Header Controls & Mini Calendar Popover */}
      <div
        ref={pickerWrapperRef}
        className="border-line/60 relative flex shrink-0 items-center justify-between border-b px-3 py-2.5"
      >
        <button
          type="button"
          onClick={() => setIsPickerOpen((prev) => !prev)}
          aria-expanded={isPickerOpen}
          aria-haspopup="dialog"
          aria-label="Chọn ngày trên lịch"
          className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
            isPickerOpen
              ? 'bg-[#d3e3fd] text-[#0b57d0] dark:bg-blue-950/70 dark:text-blue-200'
              : 'text-fg hover:bg-surface-2'
          }`}
        >
          <span>{formattedDate}</span>
          <ChevronDown
            className={`size-3.5 transition-transform duration-150 ${
              isPickerOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentDate(new Date())}
            className="border-line text-fg-subtle hover:bg-surface-2 hover:text-fg cursor-pointer rounded-full border px-2 py-1 text-[11px] font-medium transition-colors"
          >
            Hôm nay
          </button>

          <SimpleTooltip side="bottom" content="Ngày trước">
            <button
              type="button"
              onClick={() =>
                setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1))
              }
              aria-label="Ngày trước"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full"
            >
              <ChevronLeft className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="bottom" content="Ngày sau">
            <button
              type="button"
              onClick={() =>
                setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1))
              }
              aria-label="Ngày sau"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-7 cursor-pointer items-center justify-center rounded-full"
            >
              <ChevronRight className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="bottom" content="Thêm sự kiện">
            <button
              type="button"
              onClick={openCreateForm}
              aria-label="Thêm sự kiện"
              className="bg-primary/10 text-primary hover:bg-primary/20 flex size-7 cursor-pointer items-center justify-center rounded-full"
            >
              <Plus className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="bottom" content="Mở lịch toàn màn hình">
            <button
              type="button"
              onClick={handleExpandFull}
              aria-label="Mở lịch toàn màn hình"
              className="text-fg-subtle hover:bg-surface-2 hover:text-drive-blue flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
            >
              <Maximize2 className="size-3.5" />
            </button>
          </SimpleTooltip>
        </div>

        {isPickerOpen && (
          <MiniCalendarPopover
            selectedDate={currentDate}
            onSelectDate={(date) => {
              setCurrentDate(date);
              setIsPickerOpen(false);
            }}
          />
        )}
      </div>

      {isFormOpen && (
        <CalendarPanelEventForm
          isEditing={Boolean(editingEvent)}
          title={formTitle}
          startTime={formStartTime}
          endTime={formEndTime}
          location={formLocation}
          error={formError}
          onChangeTitle={(v) => {
            setFormTitle(v);
            setFormError(null);
          }}
          onChangeStartTime={(v) => {
            setFormStartTime(v);
            setFormError(null);
          }}
          onChangeEndTime={(v) => {
            setFormEndTime(v);
            setFormError(null);
          }}
          onChangeLocation={setFormLocation}
          onCancel={handleCloseForm}
          onSubmit={() => void handleSubmitEvent()}
        />
      )}

      <CalendarPanelBanner
        milestones={milestones}
        tasks={tasks}
        isStudent={isStudent}
        onNavigateCycle={(href) => {
          closeDrawer();
          router.push(href);
        }}
        onToggleTask={(t) => {
          if (t.taskId) {
            void updateTask({
              id: t.taskId,
              input: { isCompleted: !t.isCompleted },
            });
          }
        }}
      />

      {/* 24-Hour Timeline Grid */}
      <div ref={scrollContainerRef} className="relative flex-1 overflow-y-auto">
        <div className="relative min-h-[1152px]">
          {hours.map((hour) => (
            <div
              key={hour}
              className="border-line/30 text-fg-subtle flex h-12 border-b text-[10px]"
            >
              <span className="w-12 shrink-0 pt-0.5 pr-2 text-right">
                {hour === 0
                  ? '12 AM'
                  : hour < 12
                    ? `${hour} AM`
                    : hour === 12
                      ? '12 PM'
                      : `${hour - 12} PM`}
              </span>
              <div className="flex-1" />
            </div>
          ))}

          {isToday && (
            <div
              style={{ top: `${currentTimeTopPx}px` }}
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
            >
              <div className="bg-danger size-2 rounded-full" />
              <div className="bg-danger h-[2px] flex-1" />
            </div>
          )}

          {/* Timed Personal Events with Side-by-Side Overlap Columns */}
          <div className="absolute top-0 right-2 bottom-0 left-12">
            {positionedTimed.map(({ item: event, colIndex, totalCols, topPx, heightPx }) => {
              const timeRange = `${formatHm(event.startTime)} - ${formatHm(event.endTime)}`;
              const leftPct = (colIndex / totalCols) * 100;
              const widthPct = (1 / totalCols) * 100;

              return (
                <div
                  key={event.id}
                  style={{
                    top: `${topPx}px`,
                    height: `${heightPx}px`,
                    left: `calc(${leftPct}% + 2px)`,
                    width: `calc(${widthPct}% - 4px)`,
                  }}
                  className="group absolute z-10 flex overflow-hidden rounded-lg border border-emerald-500/40 bg-emerald-50/95 text-xs text-emerald-950 shadow-2xs transition-shadow hover:shadow-xs dark:border-emerald-700/60 dark:bg-emerald-950/80 dark:text-emerald-100"
                >
                  <button
                    type="button"
                    onClick={() => openEditForm(event)}
                    className="flex min-w-0 flex-1 cursor-pointer flex-col justify-between p-1.5 pr-11 text-left"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{event.title}</p>
                      <p className="text-[10px] opacity-80">{timeRange}</p>
                      {event.location && heightPx >= 44 && (
                        <p className="mt-0.5 flex items-center gap-1 text-[10px] opacity-80">
                          <MapPin className="size-2.5 shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => openEditForm(event)}
                      aria-label="Sửa sự kiện"
                      className="hover:text-drive-blue cursor-pointer rounded p-0.5"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteEvent(event.id)}
                      aria-label="Xóa sự kiện"
                      className="hover:text-danger cursor-pointer rounded p-0.5"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
