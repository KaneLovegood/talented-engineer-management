'use client';

import { Check } from 'lucide-react';

import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

interface CalendarPanelEventFormProps {
  isEditing: boolean;
  title: string;
  startTime: string;
  endTime: string;
  location: string;
  error: string | null;
  onChangeTitle: (value: string) => void;
  onChangeStartTime: (value: string) => void;
  onChangeEndTime: (value: string) => void;
  onChangeLocation: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export function CalendarPanelEventForm({
  isEditing,
  title,
  startTime,
  endTime,
  location,
  error,
  onChangeTitle,
  onChangeStartTime,
  onChangeEndTime,
  onChangeLocation,
  onCancel,
  onSubmit,
}: CalendarPanelEventFormProps) {
  return (
    <div className="border-line bg-surface-2/60 animate-in fade-in border-b p-3">
      <div className="space-y-2.5">
        <p className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">
          {isEditing ? 'Chỉnh sửa sự kiện' : 'Thêm sự kiện mới'}
        </p>
        <input
          type="text"
          autoFocus
          placeholder="Tên sự kiện..."
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-fg-subtle text-[10px] font-semibold">Bắt đầu</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => onChangeStartTime(e.target.value)}
              className="border-line bg-surface text-fg w-full rounded-md border px-2 py-1 text-xs outline-none"
            />
          </div>
          <div>
            <label className="text-fg-subtle text-[10px] font-semibold">Kết thúc</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => onChangeEndTime(e.target.value)}
              className="border-line bg-surface text-fg w-full rounded-md border px-2 py-1 text-xs outline-none"
            />
          </div>
        </div>
        <input
          type="text"
          placeholder="Địa điểm (phòng học, link họp...)"
          value={location}
          onChange={(e) => onChangeLocation(e.target.value)}
          className="border-line bg-surface text-fg w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
        />
        {error && <p className="text-danger text-[11px] font-medium">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="text-fg-subtle hover:text-fg cursor-pointer px-2.5 py-1 text-xs"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className="bg-primary cursor-pointer rounded-full px-3 py-1 text-xs font-semibold text-white shadow-xs"
          >
            {isEditing ? 'Cập nhật' : 'Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface CalendarPanelBannerProps {
  milestones: CalendarItem[];
  tasks: CalendarItem[];
  isStudent: boolean;
  onNavigateCycle: (href: string) => void;
  onToggleTask: (task: CalendarItem) => void;
}

export function CalendarPanelBanner({
  milestones,
  tasks,
  isStudent,
  onNavigateCycle,
  onToggleTask,
}: CalendarPanelBannerProps) {
  if (milestones.length === 0 && tasks.length === 0) {
    return null;
  }

  return (
    <div className="border-line/60 max-h-44 shrink-0 space-y-2 overflow-y-auto border-b bg-blue-50/40 p-2.5 dark:bg-blue-950/20">
      {milestones.length > 0 && (
        <div className="space-y-1">
          <p className="text-primary text-[10px] font-bold tracking-wider uppercase">
            Mốc đợt xét tuyển KSTN
          </p>
          {milestones.map((m) => {
            const timeStr = new Intl.DateTimeFormat('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(m.startTime));
            const href = m.cycleId
              ? isStudent
                ? '/dashboard/cycles'
                : `/dashboard/admission-cycles/${encodeURIComponent(m.cycleId)}`
              : null;

            return (
              <button
                key={m.id}
                type="button"
                disabled={!href}
                onClick={() => {
                  if (href) {
                    onNavigateCycle(href);
                  }
                }}
                className="bg-surface text-fg flex w-full cursor-pointer items-center gap-2 rounded-xl border border-blue-200/80 px-2.5 py-1.5 text-left text-xs shadow-2xs transition-colors hover:bg-blue-50/60 disabled:cursor-default dark:border-blue-800/60 dark:hover:bg-blue-950/40"
              >
                <span className="text-primary shrink-0 font-bold">{timeStr}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{m.title}</p>
                  {m.programName && (
                    <p className="text-fg-subtle truncate text-[10px]">{m.programName}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {tasks.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-bold tracking-wider text-amber-700 uppercase dark:text-amber-300">
            Hạn nhiệm vụ
          </p>
          {tasks.map((t) => {
            const isDone = Boolean(t.isCompleted);
            const timeStr = new Intl.DateTimeFormat('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(t.startTime));

            return (
              <div
                key={t.id}
                className="bg-surface flex items-center gap-2 rounded-xl border border-amber-200/90 px-2.5 py-1.5 text-xs shadow-2xs dark:border-amber-800/50"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(t)}
                  aria-label={isDone ? 'Đánh dấu chưa hoàn thành' : 'Đánh dấu hoàn thành'}
                  className={`flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                    isDone
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-amber-500/80 hover:border-amber-600'
                  }`}
                >
                  {isDone && <Check className="size-2.5 stroke-[3]" />}
                </button>
                <span
                  className={`min-w-0 flex-1 truncate font-medium ${
                    isDone ? 'text-fg-subtle line-through' : 'text-fg'
                  }`}
                >
                  {t.title}
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {timeStr}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
