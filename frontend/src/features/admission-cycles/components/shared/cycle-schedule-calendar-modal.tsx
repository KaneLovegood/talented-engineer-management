'use client';

import { ArrowRight, Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/drive-surface';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  addMonthsToYearMonth,
  applyDurationPresetDays,
  buildMonthCalendarGrid,
  formatDayKey,
  resolveInitialYearMonth,
  type YearMonth,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import { cn, formatDateTime } from '@/lib/utils';

import {
  CycleDayCasioPopover,
  type DayPopoverAnchor,
  type DayPopoverApplyPayload,
} from './cycle-day-casio-popover';
import { CycleMonthCalendarGrid } from './cycle-month-calendar-grid';

const DURATION_PRESETS = [
  { days: 7, label: '7 ngày' },
  { days: 14, label: '14 ngày' },
  { days: 21, label: '21 ngày' },
  { days: 30, label: '30 ngày' },
] as const;

interface CycleScheduleCalendarModalProps {
  badgeClassName: string;
  badgeLabel: string;
  cycleName?: string;
  endedAt?: string | null;
  endDate: string;
  isEndBeforeStart?: boolean;
  isOpen: boolean;
  isStartInPast?: boolean;
  minStartDate?: string;
  mode: 'view' | 'edit';
  onClose: () => void;
  onEndDateChange?: (value: string) => void;
  onStartDateChange?: (value: string) => void;
  startDate: string;
}

/**
 * Full 2-month side-by-side Calendar Modal for inspecting (view mode) or clicking any day
 * to assign Start/End + 24h Casio digital time (create/edit mode).
 */
export function CycleScheduleCalendarModal({
  badgeClassName,
  badgeLabel,
  cycleName,
  endedAt,
  endDate,
  isEndBeforeStart = false,
  isOpen,
  isStartInPast = false,
  minStartDate,
  mode,
  onClose,
  onEndDateChange,
  onStartDateChange,
  startDate,
}: CycleScheduleCalendarModalProps) {
  const isEdit = mode === 'edit';
  const [baseMonth, setBaseMonth] = useState<YearMonth>(() => resolveInitialYearMonth(startDate));
  const [popoverAnchor, setPopoverAnchor] = useState<DayPopoverAnchor | null>(null);
  const [lastCommittedRole, setLastCommittedRole] = useState<'start' | 'end' | null>(null);
  const startDateRef = useRef(startDate);

  useEffect(() => {
    startDateRef.current = startDate;
  }, [startDate]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setBaseMonth(resolveInitialYearMonth(startDateRef.current));
    setPopoverAnchor(null);
    setLastCommittedRole(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !popoverAnchor) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, popoverAnchor]);

  const nextMonth = useMemo(() => addMonthsToYearMonth(baseMonth, 1), [baseMonth]);

  const leftGrid = useMemo(
    () =>
      buildMonthCalendarGrid(baseMonth.year, baseMonth.month, {
        endDate: isEndBeforeStart ? null : endDate,
        minDate: isEdit ? minStartDate : null,
        startDate,
      }),
    [baseMonth, endDate, isEdit, isEndBeforeStart, minStartDate, startDate],
  );

  const rightGrid = useMemo(
    () =>
      buildMonthCalendarGrid(nextMonth.year, nextMonth.month, {
        endDate: isEndBeforeStart ? null : endDate,
        minDate: isEdit ? minStartDate : null,
        startDate,
      }),
    [nextMonth, endDate, isEdit, isEndBeforeStart, minStartDate, startDate],
  );

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const startParts = parseCalendarDateParts(startDate);
  const endParts = parseCalendarDateParts(endDate);

  const handleDayClick = (dayKey: string, rect: DayPopoverAnchor['rect']) => {
    if (!isEdit) {
      return;
    }
    setPopoverAnchor({ dayKey, rect });
  };

  const handleSummaryCardClick = (
    dateStr: string,
    preferredRole: 'start' | 'end',
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (!isEdit) {
      setBaseMonth(resolveInitialYearMonth(dateStr));
      return;
    }
    const parsed = dateStr ? new Date(dateStr) : new Date();
    const dayKey = formatDayKey(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
    const domRect = event.currentTarget.getBoundingClientRect();
    setPopoverAnchor({
      dayKey,
      preferredRole,
      rect: {
        bottom: domRect.bottom,
        left: domRect.left,
        right: domRect.right,
        top: domRect.top,
        width: domRect.width,
      },
    });
  };

  const handleApplyPopover = (payload: DayPopoverApplyPayload) => {
    if (payload.nextStartDate) {
      onStartDateChange?.(payload.nextStartDate);
    }
    if (payload.nextEndDate) {
      onEndDateChange?.(payload.nextEndDate);
    }
    setLastCommittedRole(payload.role);
  };

  const handlePresetClick = (days: number) => {
    const nextEnd = applyDurationPresetDays(startDate, endDate, days);
    if (nextEnd) {
      onEndDateChange?.(nextEnd);
    }
  };

  const jumpToDate = (dateStr?: string | null) => {
    setBaseMonth(resolveInitialYearMonth(dateStr));
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cycle-schedule-calendar-modal-title"
      className="animate-in fade-in bg-fg/45 fixed inset-0 z-50 grid place-items-center p-3 backdrop-blur-xs duration-150 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl duration-150 dark:border-neutral-800 dark:bg-neutral-900"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-6 dark:border-neutral-800">
          <div className="flex min-w-0 items-center gap-3">
            <IconTile className="size-9.5 rounded-xl">
              <Calendar className="size-4.5" />
            </IconTile>
            <div className="min-w-0">
              <h2
                id="cycle-schedule-calendar-modal-title"
                className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100"
              >
                Lịch nhận hồ sơ
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-neutral-400">
                {cycleName ||
                  (isEdit
                    ? 'Nhấn trực tiếp lên ngày để chọn mốc bắt đầu/kết thúc và giờ Casio'
                    : 'Xem chi tiết khung thời gian nhận hồ sơ của đợt')}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={cn(
                'hidden items-center rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-bold tabular-nums sm:inline-flex',
                badgeClassName,
              )}
            >
              {badgeLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng lịch"
              className="grid size-9 cursor-pointer place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              <X className="size-5" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
          {/* Start -> End Summary Cards */}
          <div className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
            <button
              type="button"
              onClick={(e) => handleSummaryCardClick(startDate, 'start', e)}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-emerald-400/80 hover:bg-emerald-50/30 dark:border-neutral-800 dark:bg-neutral-800/50 dark:hover:border-emerald-700"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="size-2.5 shrink-0 rounded-full bg-emerald-600 ring-4 ring-emerald-50 dark:bg-emerald-500 dark:ring-emerald-950/60" />
                <div className="min-w-0">
                  <p className="text-[10.5px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                    Bắt đầu nhận
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    {startParts ? startParts.fullDate : 'Chưa chọn'}
                    {startParts && (
                      <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                        {startParts.weekdayLabel}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {startParts && (
                <span className="bg-drive-bg shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-700 tabular-nums dark:bg-neutral-800 dark:text-emerald-400">
                  {startParts.time}
                </span>
              )}
            </button>

            <ArrowRight
              aria-hidden="true"
              className="mx-auto hidden size-4 text-slate-400 sm:block dark:text-neutral-500"
            />

            <button
              type="button"
              onClick={(e) => handleSummaryCardClick(endDate, 'end', e)}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-blue-400/80 hover:bg-blue-50/30 dark:border-neutral-800 dark:bg-neutral-800/50 dark:hover:border-blue-700"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="bg-drive-blue size-2.5 shrink-0 rounded-full ring-4 ring-blue-50 dark:ring-blue-950/60" />
                <div className="min-w-0">
                  <p className="text-drive-blue text-[10.5px] font-bold tracking-wider uppercase dark:text-blue-400">
                    Kết thúc nhận
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    {endParts ? endParts.fullDate : 'Chưa chọn'}
                    {endParts && (
                      <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                        {endParts.weekdayLabel}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {endParts && (
                <span className="bg-drive-bg text-drive-blue shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums dark:bg-neutral-800 dark:text-blue-300">
                  {endParts.time}
                </span>
              )}
            </button>
          </div>

          {isEdit && (isStartInPast || isEndBeforeStart) && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {isEndBeforeStart
                ? 'Thời gian kết thúc phải sau thời gian bắt đầu.'
                : 'Thời gian bắt đầu không được ở trong quá khứ.'}
            </p>
          )}

          {/* 2-Month Interactive Calendar Surface */}
          <div className="bg-drive-bg rounded-2xl p-4 dark:bg-neutral-800/60">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 dark:border-neutral-700/70">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Tháng trước"
                  onClick={() => setBaseMonth((prev) => addMonthsToYearMonth(prev, -1))}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Tháng sau"
                  onClick={() => setBaseMonth((prev) => addMonthsToYearMonth(prev, 1))}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700"
                >
                  <ChevronRight className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToDate(null)}
                  className="ml-1 cursor-pointer rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                >
                  Hôm nay
                </button>
                <button
                  type="button"
                  onClick={() => jumpToDate(startDate)}
                  className="text-drive-blue cursor-pointer rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold shadow-2xs transition-colors hover:bg-blue-50/70 dark:bg-neutral-800 dark:text-blue-300 dark:hover:bg-neutral-700"
                >
                  Về đợt
                </button>
              </div>

              {isEdit && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                    Nhanh:
                  </span>
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => handlePresetClick(preset.days)}
                      className="cursor-pointer rounded-full border border-slate-200/90 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:border-blue-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <CycleMonthCalendarGrid
                model={leftGrid}
                size="large"
                showMonthTitle
                interactive={isEdit}
                activeDayKey={popoverAnchor?.dayKey ?? null}
                onDayClick={handleDayClick}
              />
              <CycleMonthCalendarGrid
                model={rightGrid}
                size="large"
                showMonthTitle
                interactive={isEdit}
                activeDayKey={popoverAnchor?.dayKey ?? null}
                onDayClick={handleDayClick}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 sm:px-6 dark:border-neutral-800 dark:bg-neutral-900/80">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-neutral-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-emerald-600 dark:bg-emerald-500" />
              <span>Bắt đầu</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full border-[1.5px] border-amber-500 bg-white dark:border-amber-400 dark:bg-neutral-900" />
              <span>Hôm nay</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-drive-blue size-2.5 rounded-full" />
              <span>Kết thúc</span>
            </span>
            {endedAt && (
              <span className="font-medium text-slate-500 tabular-nums dark:text-neutral-400">
                · Đóng thực tế: {formatDateTime(endedAt)}
              </span>
            )}
          </div>

          <Button
            type="button"
            variant={isEdit ? 'drive-primary' : 'drive-outline'}
            shape="pill"
            size="pill-sm"
            onClick={onClose}
            className="h-9 px-5"
          >
            {isEdit ? 'Xong' : 'Đóng'}
          </Button>
        </footer>
      </div>

      <CycleDayCasioPopover
        anchor={popoverAnchor}
        currentStartDate={startDate}
        currentEndDate={endDate}
        lastCommittedRole={lastCommittedRole}
        minStartDate={minStartDate}
        onApply={handleApplyPopover}
        onClose={() => setPopoverAnchor(null)}
      />
    </div>,
    document.body,
  );
}
