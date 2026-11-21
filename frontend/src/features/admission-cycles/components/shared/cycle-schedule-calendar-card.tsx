'use client';

import { ArrowRight, Calendar, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { AttributeCard, IconTile } from '@/components/ui/drive-surface';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  addMonthsToYearMonth,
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
import { CycleScheduleCalendarModal } from './cycle-schedule-calendar-modal';

interface CycleScheduleCalendarCardProps {
  badgeClassName: string;
  badgeLabel: string;
  cycleName?: string;
  endedAt?: string | null;
  endDate: string;
  headerActionSlot?: ReactNode;
  isEndBeforeStart?: boolean;
  isStartInPast?: boolean;
  minStartDate?: string;
  mode: 'view' | 'edit';
  onEndDateChange?: (value: string) => void;
  onStartDateChange?: (value: string) => void;
  startDate: string;
}

/**
 * Proportionate calendar-only Schedule Card (`md:col-span-7`) shared across Display, Confirm, and Edit:
 * - Shows 2 balanced compact months side-by-side on `xl:` (1 centered month below `xl:`)
 * - Clicking any day in `edit` mode opens `CycleDayCasioPopover` (Start/End + Casio 24h digital clock)
 * - Clean flat hairline summary strip at the bottom + `Mở lịch` button for the large 2-month modal
 */
export function CycleScheduleCalendarCard({
  badgeClassName,
  badgeLabel,
  cycleName,
  endedAt,
  endDate,
  headerActionSlot,
  isEndBeforeStart = false,
  isStartInPast = false,
  minStartDate,
  mode,
  onEndDateChange,
  onStartDateChange,
  startDate,
}: CycleScheduleCalendarCardProps) {
  const isEdit = mode === 'edit';
  const anchorMonth = useMemo(() => resolveInitialYearMonth(startDate), [startDate]);
  const [displayedMonth, setDisplayedMonth] = useState<YearMonth>(anchorMonth);
  const [popoverAnchor, setPopoverAnchor] = useState<DayPopoverAnchor | null>(null);
  const [lastCommittedRole, setLastCommittedRole] = useState<'start' | 'end' | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const hasSyncedInitialDateRef = useRef(Boolean(startDate));

  useEffect(() => {
    if (!isEdit) {
      setDisplayedMonth(anchorMonth);
      return;
    }
    if (!hasSyncedInitialDateRef.current && startDate) {
      hasSyncedInitialDateRef.current = true;
      setDisplayedMonth(anchorMonth);
    }
  }, [anchorMonth, isEdit, startDate]);

  const nextMonth = useMemo(() => addMonthsToYearMonth(displayedMonth, 1), [displayedMonth]);

  const leftGrid = useMemo(
    () =>
      buildMonthCalendarGrid(displayedMonth.year, displayedMonth.month, {
        endDate: isEndBeforeStart ? null : endDate,
        minDate: isEdit ? minStartDate : null,
        startDate,
      }),
    [displayedMonth, endDate, isEdit, isEndBeforeStart, minStartDate, startDate],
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

  const startParts = parseCalendarDateParts(startDate);
  const endParts = parseCalendarDateParts(endDate);
  const isAwayFromAnchor =
    displayedMonth.year !== anchorMonth.year || displayedMonth.month !== anchorMonth.month;
  const hasTodayVisible = leftGrid.hasTodayInMonth || rightGrid.hasTodayInMonth;

  const handleDayClick = (dayKey: string, rect: DayPopoverAnchor['rect']) => {
    if (!isEdit) {
      return;
    }
    setPopoverAnchor({ dayKey, rect });
  };

  const handleSummaryChipClick = (
    dateStr: string,
    preferredRole: 'start' | 'end',
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (!isEdit) {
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

  return (
    <>
      <AttributeCard className="justify-between gap-3 rounded-2xl border-slate-200/80 p-4 md:col-span-7 dark:border-neutral-800 dark:bg-neutral-900">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <IconTile className="size-8.5 rounded-lg">
              <Calendar className="size-4" />
            </IconTile>
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Thời gian nhận hồ sơ {isEdit && <span className="text-rose-500">*</span>}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-bold tabular-nums',
                badgeClassName,
              )}
            >
              {badgeLabel}
            </span>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              aria-label="Mở lịch đầy đủ"
              className="bg-drive-bg text-drive-blue hover:bg-drive-blue-container inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors dark:bg-neutral-800 dark:text-blue-300 dark:hover:bg-blue-950/60"
            >
              <Maximize2 className="size-3" aria-hidden="true" />
              <span>Mở lịch</span>
            </button>
            {headerActionSlot}
          </div>
        </div>

        {/* Tonal Calendar Box */}
        <div className="bg-drive-bg flex flex-1 flex-col justify-between rounded-2xl px-3.5 py-3 dark:bg-neutral-800/60">
          {/* Calendar Toolbar */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 dark:border-neutral-700/70">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Tháng trước"
                onClick={() => setDisplayedMonth((prev) => addMonthsToYearMonth(prev, -1))}
                className="grid size-6.5 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="min-w-[100px] text-center text-xs font-bold text-slate-800 xl:hidden dark:text-neutral-100">
                {leftGrid.monthLabel}
              </span>
              <span className="hidden min-w-[140px] text-center text-xs font-bold text-slate-800 xl:inline dark:text-neutral-100">
                {leftGrid.year === rightGrid.year
                  ? `Tháng ${leftGrid.monthIndex + 1} – ${rightGrid.monthIndex + 1}, ${leftGrid.year}`
                  : `Th${leftGrid.monthIndex + 1}/${leftGrid.year} – Th${rightGrid.monthIndex + 1}/${rightGrid.year}`}
              </span>
              <button
                type="button"
                aria-label="Tháng sau"
                onClick={() => setDisplayedMonth((prev) => addMonthsToYearMonth(prev, 1))}
                className="grid size-6.5 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
              >
                <ChevronRight className="size-3.5" />
              </button>
              {isAwayFromAnchor && (
                <button
                  type="button"
                  onClick={() => setDisplayedMonth(anchorMonth)}
                  className="text-drive-blue ml-1 cursor-pointer rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold shadow-2xs transition-colors hover:bg-blue-50 dark:bg-neutral-800 dark:text-blue-300"
                >
                  Về đợt
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5 text-[10.5px] font-semibold text-slate-600 dark:text-neutral-300">
              <span className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-500"
                />
                <span>Bắt đầu</span>
              </span>
              {hasTodayVisible && (
                <span className="inline-flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full border-[1.5px] border-amber-500 bg-white dark:border-amber-400 dark:bg-neutral-900"
                  />
                  <span>Hôm nay</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="bg-drive-blue size-2 rounded-full" />
                <span>Kết thúc</span>
              </span>
            </div>
          </div>

          {/* 2 Balanced Months on xl:, 1 Centered Month below xl: */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="mx-auto w-full max-w-[332px] xl:max-w-none">
              <p className="mb-1.5 hidden text-center text-[11px] font-bold text-slate-600 xl:block dark:text-neutral-300">
                {leftGrid.monthLabel}
              </p>
              <CycleMonthCalendarGrid
                model={leftGrid}
                size="compact"
                interactive={isEdit}
                activeDayKey={popoverAnchor?.dayKey ?? null}
                onDayClick={handleDayClick}
              />
            </div>

            <div className="hidden xl:block">
              <p className="mb-1.5 text-center text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                {rightGrid.monthLabel}
              </p>
              <CycleMonthCalendarGrid
                model={rightGrid}
                size="compact"
                interactive={isEdit}
                activeDayKey={popoverAnchor?.dayKey ?? null}
                onDayClick={handleDayClick}
              />
            </div>
          </div>

          {/* Flat Hairline-Separated Summary Strip (no heavy double boxes) */}
          <div className="mt-2.5 border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                {isEdit ? (
                  <button
                    type="button"
                    onClick={(e) => handleSummaryChipClick(startDate, 'start', e)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 transition-colors hover:bg-white dark:hover:bg-neutral-800"
                    title="Nhấn để chỉnh mốc và giờ bắt đầu"
                  >
                    <span className="size-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                    <span className="font-bold text-slate-900 dark:text-neutral-100">
                      {startParts ? startParts.fullDate : 'Chưa chọn'}
                    </span>
                    {startParts && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {startParts.time}
                      </span>
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                    <span className="font-bold text-slate-900 dark:text-neutral-100">
                      {startParts ? startParts.fullDate : '—'}
                    </span>
                    {startParts && (
                      <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        {startParts.time}
                      </span>
                    )}
                  </span>
                )}

                <ArrowRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-slate-400 dark:text-neutral-500"
                />

                {isEdit ? (
                  <button
                    type="button"
                    onClick={(e) => handleSummaryChipClick(endDate, 'end', e)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-0.5 transition-colors hover:bg-white dark:hover:bg-neutral-800"
                    title="Nhấn để chỉnh mốc và giờ kết thúc"
                  >
                    <span className="bg-drive-blue size-2 shrink-0 rounded-full" />
                    <span className="font-bold text-slate-900 dark:text-neutral-100">
                      {endParts ? endParts.fullDate : 'Chưa chọn'}
                    </span>
                    {endParts && (
                      <span className="text-drive-blue font-mono text-[11px] font-semibold dark:text-blue-300">
                        {endParts.time}
                      </span>
                    )}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="bg-drive-blue size-2 shrink-0 rounded-full" />
                    <span className="font-bold text-slate-900 dark:text-neutral-100">
                      {endParts ? endParts.fullDate : '—'}
                    </span>
                    {endParts && (
                      <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        {endParts.time}
                      </span>
                    )}
                  </span>
                )}
              </div>

              {isEdit && !isStartInPast && !isEndBeforeStart && (
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Nhấn ngày trên lịch để chọn giờ
                </span>
              )}

              {!isEdit && endedAt && (
                <span className="text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                  Đóng thực tế: {formatDateTime(endedAt)}
                </span>
              )}
            </div>

            {isEdit && (isStartInPast || isEndBeforeStart) && (
              <p className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {isEndBeforeStart
                  ? 'Thời gian kết thúc phải sau thời gian bắt đầu.'
                  : 'Thời gian bắt đầu không được ở trong quá khứ.'}
              </p>
            )}
          </div>
        </div>
      </AttributeCard>

      <CycleDayCasioPopover
        anchor={popoverAnchor}
        currentStartDate={startDate}
        currentEndDate={endDate}
        lastCommittedRole={lastCommittedRole}
        minStartDate={minStartDate}
        onApply={handleApplyPopover}
        onClose={() => setPopoverAnchor(null)}
      />

      <CycleScheduleCalendarModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        mode={mode}
        cycleName={cycleName}
        startDate={startDate}
        endDate={endDate}
        minStartDate={minStartDate}
        isStartInPast={isStartInPast}
        isEndBeforeStart={isEndBeforeStart}
        badgeLabel={badgeLabel}
        badgeClassName={badgeClassName}
        endedAt={endedAt}
        onStartDateChange={onStartDateChange}
        onEndDateChange={onEndDateChange}
      />
    </>
  );
}
