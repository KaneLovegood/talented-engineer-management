'use client';

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionCalendar } from '@/features/companion-panel/hooks/use-companion-calendar';
import {
  getEventDayOffsetMinutes,
  getEventDurationMinutes,
} from '@/features/companion-panel/lib/calendar-day';

import { MiniCalendarPopover } from './mini-calendar-popover';

export function CalendarPanel() {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStartTime, setNewStartTime] = useState('09:00');
  const [newEndTime, setNewEndTime] = useState('10:00');
  const [newLocation, setNewLocation] = useState('');

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pickerWrapperRef = useRef<HTMLDivElement>(null);

  const { milestones, timed, createEvent, deleteEvent } = useCompanionCalendar(
    currentDate,
    true,
  );

  // Close mini calendar popover on outside click or Escape
  useEffect(() => {
    if (!isPickerOpen) return;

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

  const isToday =
    currentDate.toDateString() === new Date().toDateString();

  // Scroll to current hour or 8 AM on mount/date change
  useEffect(() => {
    if (scrollContainerRef.current) {
      const now = new Date();
      const targetHour = isToday ? now.getHours() : 8;
      // Each hour row is 48px (h-12)
      scrollContainerRef.current.scrollTop = Math.max(0, targetHour * 48 - 48);
    }
  }, [currentDate, isToday]);

  const handlePrevDay = () => {
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  };

  const handleNextDay = () => {
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleCreateEvent = async () => {
    if (!newTitle.trim()) {
      setIsAddingEvent(false);
      return;
    }

    const [startH, startM] = newStartTime.split(':').map(Number);
    const [endH, endM] = newEndTime.split(':').map(Number);

    const start = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate(),
      startH,
      startM,
    );
    const end = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate(),
      endH,
      endM,
    );

    await createEvent({
      title: newTitle.trim(),
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      location: newLocation.trim() || null,
    });

    setNewTitle('');
    setNewLocation('');
    setIsAddingEvent(false);
  };

  const formattedDate = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(currentDate);

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Date Header Controls & Mini Calendar Popover */}
      <div
        ref={pickerWrapperRef}
        className="relative flex shrink-0 items-center justify-between border-b border-line/60 px-3 py-2.5"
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

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToday}
            className="cursor-pointer rounded-full border border-line px-2.5 py-1 text-xs font-medium text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Hôm nay
          </button>

          <SimpleTooltip side="bottom" content="Ngày trước">
            <button
              type="button"
              onClick={handlePrevDay}
              className="flex size-7 cursor-pointer items-center justify-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
            >
              <ChevronLeft className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="bottom" content="Ngày sau">
            <button
              type="button"
              onClick={handleNextDay}
              className="flex size-7 cursor-pointer items-center justify-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
            >
              <ChevronRight className="size-4" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip side="bottom" content="Thêm sự kiện">
            <button
              type="button"
              onClick={() => setIsAddingEvent((prev) => !prev)}
              className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20"
            >
              <Plus className="size-4" />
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

      {/* Add Event Form Modal/Drawer section */}
      {isAddingEvent && (
        <div className="border-b border-line bg-surface-2/60 p-3 animate-in fade-in">
          <div className="space-y-2.5">
            <input
              type="text"
              autoFocus
              placeholder="Tên sự kiện..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold text-fg-subtle">Bắt đầu</label>
                <input
                  type="time"
                  value={newStartTime}
                  onChange={(e) => setNewStartTime(e.target.value)}
                  className="w-full rounded-md border border-line bg-surface px-2 py-1 text-xs text-fg outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-fg-subtle">Kết thúc</label>
                <input
                  type="time"
                  value={newEndTime}
                  onChange={(e) => setNewEndTime(e.target.value)}
                  className="w-full rounded-md border border-line bg-surface px-2 py-1 text-xs text-fg outline-none"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Địa điểm (phòng học, link họp...)"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-fg outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingEvent(false)}
                className="px-2.5 py-1 text-xs text-fg-subtle hover:text-fg"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateEvent}
                className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-white shadow-xs"
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Banner: Cycle Milestones */}
      {milestones.length > 0 && (
        <div className="border-b border-line/60 bg-blue-50/50 p-2.5 dark:bg-blue-950/20">
          <p className="mb-1.5 text-[10px] font-bold tracking-wider text-primary uppercase">
            Mốc đợt xét tuyển KSTN
          </p>
          <div className="space-y-1.5">
            {milestones.map((m) => {
              const timeStr = new Intl.DateTimeFormat('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(m.startTime));

              return (
                <div
                  key={m.id}
                  className="flex items-center gap-2 rounded-xl border border-blue-200/80 bg-surface px-2.5 py-1.5 text-xs text-fg shadow-2xs dark:border-blue-800/60"
                >
                  <span className="shrink-0 font-bold text-primary">{timeStr}</span>
                  <span className="truncate font-medium">{m.title}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 24-Hour Timeline Grid */}
      <div ref={scrollContainerRef} className="relative flex-1 overflow-y-auto">
        <div className="relative min-h-[1152px]">
          {/* Hour grid lines */}
          {hours.map((hour) => (
            <div
              key={hour}
              className="flex h-12 border-b border-line/30 text-[10px] text-fg-subtle"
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

          {/* Current Time Indicator Red Line */}
          {isToday && (
            <div
              style={{
                top: `${(new Date().getHours() * 60 + new Date().getMinutes()) * 0.8}px`,
              }}
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
            >
              <div className="size-2 rounded-full bg-danger" />
              <div className="h-[2px] flex-1 bg-danger" />
            </div>
          )}

          {/* Timed Personal Events */}
          <div className="absolute top-0 right-2 bottom-0 left-12">
            {timed.map((event) => {
              const offsetMinutes = getEventDayOffsetMinutes(event.startTime, currentDate);
              const durationMinutes = getEventDurationMinutes(event.startTime, event.endTime);

              // 1 hour = 48px -> 1 minute = 0.8px
              const top = offsetMinutes * 0.8;
              const height = Math.max(28, durationMinutes * 0.8);

              const timeRange = `${new Intl.DateTimeFormat('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(event.startTime))} - ${new Intl.DateTimeFormat('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(event.endTime))}`;

              return (
                <div
                  key={event.id}
                  style={{ top: `${top}px`, height: `${height}px` }}
                  className="group absolute inset-x-1 z-10 flex flex-col justify-between overflow-hidden rounded-lg border border-primary/40 bg-[#d3e3fd]/90 p-1.5 text-xs text-[#041e49] shadow-2xs dark:border-blue-700/60 dark:bg-blue-950/80 dark:text-blue-100"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{event.title}</p>
                    <p className="text-[10px] text-fg-subtle">{timeRange}</p>
                    {event.location && (
                      <p className="mt-0.5 flex items-center gap-1 text-[10px] text-fg-subtle">
                        <MapPin className="size-2.5" />
                        <span className="truncate">{event.location}</span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void deleteEvent(event.id)}
                    className="absolute top-1 right-1 opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
