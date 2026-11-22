'use client';

import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  GraduationCap,
  MapPin,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { isSameCalendarDay } from '@/features/companion-panel/lib/calendar-day';
import type { CalendarItem } from '@/features/companion-panel/types/companion.types';

import {
  CALENDAR_SOURCE_STYLES,
  CYCLE_STATUS_META,
  MILESTONE_TYPE_LABELS,
} from './calendar-styles';

interface CalendarItemDetailModalProps {
  item: CalendarItem | null;
  cycleHref: string | null;
  isDeleting: boolean;
  onClose: () => void;
  onEditEvent: (item: CalendarItem) => void;
  onDeleteEvent: (id: string) => Promise<void>;
  onToggleTask: (item: CalendarItem) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

function formatDateTimeRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const dateFmt = new Intl.DateTimeFormat('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (start.getTime() === end.getTime()) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)}`;
  }
  if (isSameCalendarDay(start, end)) {
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  }
  return `${dateFmt.format(start)} ${timeFmt.format(start)} → ${dateFmt.format(end)} ${timeFmt.format(end)}`;
}

export function CalendarItemDetailModal({
  item,
  cycleHref,
  isDeleting,
  onClose,
  onEditEvent,
  onDeleteEvent,
  onToggleTask,
  onDeleteTask,
}: CalendarItemDetailModalProps) {
  const [deleteConfirmItemId, setDeleteConfirmItemId] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());
  const confirmDeleteOpen = item !== null && deleteConfirmItemId === item.id;

  useEffect(() => {
    if (!item) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmDeleteOpen && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item, confirmDeleteOpen, isDeleting, onClose]);

  if (!item || typeof document === 'undefined') {
    return null;
  }

  const style = CALENDAR_SOURCE_STYLES[item.source];
  const isCycle = item.source === 'CYCLE';
  const isTask = item.source === 'TASK';
  const isPersonal = item.source === 'PERSONAL';
  const isDone = Boolean(item.isCompleted);
  const isOverdue = isTask && !isDone && new Date(item.startTime).getTime() < nowMs;
  const statusMeta = item.cycleStatus ? CYCLE_STATUS_META[item.cycleStatus] : null;
  const milestoneLabel = item.milestoneType ? MILESTONE_TYPE_LABELS[item.milestoneType] : null;
  const taskBadge = (() => {
    if (isDone) {
      return {
        label: 'Đã hoàn thành',
        badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    }
    if (isOverdue) {
      return {
        label: 'Quá hạn',
        badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
      };
    }
    return {
      label: 'Đang chờ',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
    };
  })();

  const handleConfirmDelete = async () => {
    try {
      if (isPersonal) {
        await onDeleteEvent(item.id);
      } else if (isTask && item.taskId) {
        await onDeleteTask(item.taskId);
      }
    } finally {
      setDeleteConfirmItemId(null);
    }
  };

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        className="animate-in fade-in fixed inset-0 z-[60] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-xs duration-150"
        onClick={() => {
          if (!isDeleting) {
            onClose();
          }
        }}
      >
        <section
          onClick={(e) => e.stopPropagation()}
          className="border-line/70 bg-drive-surface animate-in zoom-in-95 relative w-full max-w-md rounded-[28px] border p-6 shadow-2xl duration-150"
        >
          {/* Header Badges */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${style.pillClass}`}
              >
                <span aria-hidden="true" className={`size-2 rounded-full ${style.dotClass}`} />
                <span>{milestoneLabel ?? style.label}</span>
              </span>

              {statusMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${statusMeta.dotClass}`}
                  />
                  {statusMeta.label}
                </span>
              )}

              {isTask && (
                <span
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${taskBadge.badgeClass}`}
                >
                  {taskBadge.label}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết"
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* Title */}
          <h2
            className={`font-heading text-fg mt-4 text-xl font-bold tracking-tight ${
              isTask && isDone ? 'line-through opacity-70' : ''
            }`}
          >
            {item.title}
          </h2>

          {/* Details */}
          <div className="bg-drive-bg border-line/70 mt-4 space-y-2.5 rounded-2xl border p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <Clock className="text-drive-blue mt-0.5 size-4 shrink-0" />
              <span className="text-fg capitalize">
                {formatDateTimeRange(item.startTime, item.endTime)}
              </span>
            </div>

            {item.programName && (
              <div className="flex items-start gap-2.5">
                <GraduationCap className="text-drive-blue mt-0.5 size-4 shrink-0" />
                <span className="text-fg font-medium">{item.programName}</span>
              </div>
            )}

            {item.location && (
              <div className="flex items-start gap-2.5">
                <MapPin className="text-drive-blue mt-0.5 size-4 shrink-0" />
                <span className="text-fg">{item.location}</span>
              </div>
            )}

            {isCycle && (
              <div className="text-fg-muted flex items-start gap-2.5 text-xs">
                <CalendarDays className="text-drive-blue mt-0.5 size-4 shrink-0" />
                <span>Mốc tự động đồng bộ từ Đợt xét tuyển thuộc phạm vi của bạn.</span>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            {isCycle && cycleHref && (
              <Link
                href={cycleHref}
                onClick={onClose}
                className={buttonVariants({
                  variant: 'drive-primary',
                  shape: 'pill',
                  size: 'pill-sm',
                })}
              >
                <span>Mở đợt xét tuyển</span>
                <ArrowUpRight className="size-4" />
              </Link>
            )}

            {isPersonal && (
              <>
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  onClick={() => setDeleteConfirmItemId(item.id)}
                  className="text-danger border-rose-200 hover:bg-rose-50"
                >
                  <Trash2 className="size-3.5" />
                  <span>Xóa</span>
                </Button>
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  onClick={() => onEditEvent(item)}
                >
                  <Pencil className="size-3.5" />
                  <span>Chỉnh sửa</span>
                </Button>
              </>
            )}

            {isTask && item.taskId && (
              <>
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  onClick={() => setDeleteConfirmItemId(item.id)}
                  className="text-danger border-rose-200 hover:bg-rose-50"
                >
                  <Trash2 className="size-3.5" />
                  <span>Xóa</span>
                </Button>
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  onClick={() => void onToggleTask(item)}
                >
                  {isDone ? <CheckCircle2 className="size-4" /> : <Check className="size-4" />}
                  <span>{isDone ? 'Đánh dấu chưa xong' : 'Đánh dấu hoàn thành'}</span>
                </Button>
              </>
            )}
          </div>
        </section>
      </div>

      <ConfirmationModal
        isOpen={confirmDeleteOpen}
        onClose={() => setDeleteConfirmItemId(null)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title={isTask ? 'Xóa nhiệm vụ này?' : 'Xóa sự kiện này?'}
        description={`Bạn có chắc muốn xóa "${item.title}"? Thao tác này không thể hoàn tác.`}
        confirmText="Xóa"
        isLoading={isDeleting}
      />
    </>,
    document.body,
  );
}
