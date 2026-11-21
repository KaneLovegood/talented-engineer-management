'use client';

import { CalendarPlus, LoaderCircle, Pencil, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import { TimeInput } from '@/components/ui/time-input';
import type { EventEditorState } from '@/features/calendar/hooks/use-full-calendar';
import { parseLocalDateKey, toLocalDateKey } from '@/features/companion-panel/lib/calendar-day';
import type { CreateEventInput } from '@/features/companion-panel/types/companion.types';

interface EventEditorModalProps {
  editorState: EventEditorState;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: CreateEventInput) => Promise<void>;
}

function toHm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function getInitialValues(state: EventEditorState) {
  if (state.mode === 'edit' && state.event) {
    const start = new Date(state.event.startTime);
    const end = new Date(state.event.endTime);
    return {
      title: state.event.title,
      startDate: toLocalDateKey(start),
      startTime: toHm(start),
      endDate: toLocalDateKey(end),
      endTime: toHm(end),
      location: state.event.location ?? '',
    };
  }

  const baseDay = state.initialDate ?? new Date();
  const dateKey = toLocalDateKey(baseDay);
  const startHour = state.initialHour !== undefined ? state.initialHour : 9;
  const endHour = Math.min(23, startHour + 1);
  const endMinute = state.initialHour === 23 ? '59' : '00';

  return {
    title: '',
    startDate: dateKey,
    startTime: `${String(startHour).padStart(2, '0')}:00`,
    endDate: dateKey,
    endTime: `${String(endHour).padStart(2, '0')}:${endMinute}`,
    location: '',
  };
}

export function EventEditorModal({
  editorState,
  isSaving,
  onClose,
  onSave,
}: EventEditorModalProps) {
  const [initial] = useState(() => getInitialValues(editorState));

  const [title, setTitle] = useState(initial.title);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [endTime, setEndTime] = useState(initial.endTime);
  const [location, setLocation] = useState(initial.location);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isSaving, onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Vui lòng nhập tên sự kiện.');
      return;
    }

    const parsedStartDate = parseLocalDateKey(startDate);
    const parsedEndDate = parseLocalDateKey(endDate);
    if (!parsedStartDate || !parsedEndDate) {
      setErrorMsg('Ngày bắt đầu hoặc ngày kết thúc không hợp lệ.');
      return;
    }

    const [sH = 0, sM = 0] = startTime.split(':').map(Number);
    const [eH = 0, eM = 0] = endTime.split(':').map(Number);

    const start = new Date(
      parsedStartDate.getFullYear(),
      parsedStartDate.getMonth(),
      parsedStartDate.getDate(),
      sH,
      sM,
      0,
      0,
    );
    const end = new Date(
      parsedEndDate.getFullYear(),
      parsedEndDate.getMonth(),
      parsedEndDate.getDate(),
      eH,
      eM,
      0,
      0,
    );

    if (end.getTime() < start.getTime()) {
      setErrorMsg('Thời gian kết thúc phải sau thời gian bắt đầu.');
      return;
    }

    setErrorMsg(null);
    await onSave({
      title: trimmedTitle,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      location: location.trim() || null,
    });
  };

  const isEdit = editorState.mode === 'edit';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện mới'}
      className="animate-in fade-in fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-xs duration-150"
      onClick={() => {
        if (!isSaving) {
          onClose();
        }
      }}
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="border-line/70 bg-drive-surface animate-in zoom-in-95 relative w-full max-w-lg rounded-[28px] border p-6 shadow-2xl duration-150 sm:p-7"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="bg-drive-blue-container text-drive-blue grid size-10 shrink-0 place-items-center rounded-2xl">
              {isEdit ? <Pencil className="size-4.5" /> : <CalendarPlus className="size-5" />}
            </span>
            <div>
              <h2 className="font-heading text-fg text-lg font-bold tracking-tight">
                {isEdit ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện mới'}
              </h2>
              <p className="text-fg-subtle text-xs">
                Sự kiện cá nhân được lưu riêng theo tài khoản của bạn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Đóng hộp thoại"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-8 cursor-pointer items-center justify-center rounded-full"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="event-title" className="text-fg block text-xs font-semibold">
              Tên sự kiện <span className="text-danger">*</span>
            </label>
            <Input
              id="event-title"
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Ví dụ: Họp hội đồng xét tuyển, Ôn tập KSTN..."
              error={Boolean(errorMsg && !title.trim())}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="event-start-date" className="text-fg block text-xs font-semibold">
                Ngày bắt đầu
              </label>
              <DateInput
                id="event-start-date"
                value={startDate}
                onChange={(val) => {
                  setStartDate(val);
                  setErrorMsg(null);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="event-start-time" className="text-fg block text-xs font-semibold">
                Giờ bắt đầu
              </label>
              <TimeInput
                id="event-start-time"
                value={startTime}
                onChange={(val) => {
                  setStartTime(val);
                  setErrorMsg(null);
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="event-end-date" className="text-fg block text-xs font-semibold">
                Ngày kết thúc
              </label>
              <DateInput
                id="event-end-date"
                value={endDate}
                onChange={(val) => {
                  setEndDate(val);
                  setErrorMsg(null);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="event-end-time" className="text-fg block text-xs font-semibold">
                Giờ kết thúc
              </label>
              <TimeInput
                id="event-end-time"
                value={endTime}
                onChange={(val) => {
                  setEndTime(val);
                  setErrorMsg(null);
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="event-location" className="text-fg block text-xs font-semibold">
              Địa điểm / Link họp
            </label>
            <Input
              id="event-location"
              maxLength={300}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Phòng họp khoa, Google Meet..."
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-danger text-xs font-medium">
              {errorMsg}
            </p>
          )}

          <div className="flex flex-col-reverse items-stretch justify-end gap-2 pt-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={isSaving}
              onClick={onClose}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : isEdit ? (
                'Cập nhật sự kiện'
              ) : (
                'Tạo sự kiện'
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
