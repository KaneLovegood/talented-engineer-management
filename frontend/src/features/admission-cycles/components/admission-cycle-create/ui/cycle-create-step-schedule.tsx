'use client';

import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  addMonthsToYearMonth,
  applyDurationPresetDays,
  buildMonthCalendarGrid,
  formatDayKey,
  resolveInitialYearMonth,
  type YearMonth,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import {
  CycleDayCasioPopover,
  type DayPopoverAnchor,
  type DayPopoverApplyPayload,
} from '@/features/admission-cycles/components/shared/cycle-day-casio-popover';
import { CycleMonthCalendarGrid } from '@/features/admission-cycles/components/shared/cycle-month-calendar-grid';
import { cn } from '@/lib/utils';

import { CycleQuestionCard } from './cycle-question-card';

const DAY_MS = 24 * 60 * 60 * 1000;
const DURATION_PRESETS = [
  { days: 7, label: '7 ngày' },
  { days: 14, label: '14 ngày' },
  { days: 21, label: '21 ngày' },
  { days: 30, label: '30 ngày' },
] as const;

interface CycleCreateStepScheduleProps {
  endDate: string;
  isActive: boolean;
  isCompleted: boolean;
  isEndBeforeStart: boolean;
  isNextUnlocked: boolean;
  isStartInPast: boolean;
  minStartDate: string;
  onContinue: () => void;
  onEndDateChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  startDate: string;
}

/**
 * Câu 4: Compact, proportionate 2-month interactive calendar inside the Google Form column.
 * Clicking any day opens `CycleDayCasioPopover` to pick Start/End and 24h Casio time.
 */
export function CycleCreateStepSchedule({
  endDate,
  isActive,
  isCompleted,
  isEndBeforeStart,
  isNextUnlocked,
  isStartInPast,
  minStartDate,
  onContinue,
  onEndDateChange,
  onStartDateChange,
  startDate,
}: CycleCreateStepScheduleProps) {
  const anchorMonth = useMemo(() => resolveInitialYearMonth(startDate), [startDate]);
  const [baseMonth, setBaseMonth] = useState<YearMonth>(anchorMonth);
  const [popoverAnchor, setPopoverAnchor] = useState<DayPopoverAnchor | null>(null);
  const [lastCommittedRole, setLastCommittedRole] = useState<'start' | 'end' | null>(null);

  const nextMonth = useMemo(() => addMonthsToYearMonth(baseMonth, 1), [baseMonth]);

  const leftGrid = useMemo(
    () =>
      buildMonthCalendarGrid(baseMonth.year, baseMonth.month, {
        endDate: isEndBeforeStart ? null : endDate,
        minDate: minStartDate,
        startDate,
      }),
    [baseMonth, endDate, isEndBeforeStart, minStartDate, startDate],
  );

  const rightGrid = useMemo(
    () =>
      buildMonthCalendarGrid(nextMonth.year, nextMonth.month, {
        endDate: isEndBeforeStart ? null : endDate,
        minDate: minStartDate,
        startDate,
      }),
    [nextMonth, endDate, isEndBeforeStart, minStartDate, startDate],
  );

  const startParts = parseCalendarDateParts(startDate);
  const endParts = parseCalendarDateParts(endDate);
  const durationDays = useMemo(() => {
    const startObj = startDate ? new Date(startDate) : null;
    const endObj = endDate ? new Date(endDate) : null;
    if (
      !startObj ||
      !endObj ||
      Number.isNaN(startObj.getTime()) ||
      Number.isNaN(endObj.getTime())
    ) {
      return null;
    }
    if (endObj.getTime() <= startObj.getTime()) {
      return null;
    }
    const startDayMs = new Date(
      startObj.getFullYear(),
      startObj.getMonth(),
      startObj.getDate(),
    ).getTime();
    const endDayMs = new Date(endObj.getFullYear(), endObj.getMonth(), endObj.getDate()).getTime();
    return Math.max(1, Math.round((endDayMs - startDayMs) / DAY_MS));
  }, [endDate, startDate]);

  const isInvalid = isStartInPast || isEndBeforeStart || !startParts || !endParts;

  const openPopoverForDate = (
    dateStr: string,
    preferredRole: 'start' | 'end',
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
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
      onStartDateChange(payload.nextStartDate);
    }
    if (payload.nextEndDate) {
      onEndDateChange(payload.nextEndDate);
    }
    setLastCommittedRole(payload.role);
  };

  const handlePreset = (days: number) => {
    const nextEnd = applyDurationPresetDays(startDate, endDate, days);
    if (nextEnd) {
      onEndDateChange(nextEnd);
    }
  };

  return (
    <>
      <CycleQuestionCard
        id="create-step-4"
        isActive={isActive}
        isCompleted={isCompleted && !isInvalid}
        isWarning={isInvalid}
        question="Mở và đóng nhận hồ sơ khi nào?"
        hint="Nhấn trực tiếp lên ngày để chọn mốc bắt đầu/kết thúc và chỉnh giờ bằng đồng hồ Casio."
        required
      >
        <div className="bg-drive-bg rounded-xl p-3.5 dark:bg-neutral-800/60">
          {/* Compact Toolbar */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 dark:border-neutral-700/70">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Tháng trước"
                onClick={() => setBaseMonth((prev) => addMonthsToYearMonth(prev, -1))}
                className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="Tháng sau"
                onClick={() => setBaseMonth((prev) => addMonthsToYearMonth(prev, 1))}
                className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700"
              >
                <ChevronRight className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setBaseMonth(resolveInitialYearMonth(null))}
                className="ml-1 cursor-pointer rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:bg-neutral-800 dark:text-neutral-200"
              >
                Hôm nay
              </button>
            </div>

            <div className="flex items-center gap-2.5 text-[10.5px] font-semibold text-slate-600 dark:text-neutral-300">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                <span>Bắt đầu</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full border-[1.5px] border-amber-500 bg-white dark:border-amber-400 dark:bg-neutral-900" />
                <span>Hôm nay</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="bg-drive-blue size-2 rounded-full" />
                <span>Kết thúc</span>
              </span>
            </div>
          </div>

          {/* 2 Balanced Compact Months */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CycleMonthCalendarGrid
              model={leftGrid}
              size="compact"
              showMonthTitle
              interactive
              activeDayKey={popoverAnchor?.dayKey ?? null}
              onDayClick={(dayKey, rect) => setPopoverAnchor({ dayKey, rect })}
            />
            <CycleMonthCalendarGrid
              model={rightGrid}
              size="compact"
              showMonthTitle
              interactive
              activeDayKey={popoverAnchor?.dayKey ?? null}
              onDayClick={(dayKey, rect) => setPopoverAnchor({ dayKey, rect })}
            />
          </div>

          {/* Flat Summary Strip + Quick Presets */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
            <div className="flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
              <button
                type="button"
                onClick={(e) => openPopoverForDate(startDate, 'start', e)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-2.5 py-1 shadow-2xs transition-colors hover:bg-emerald-50/70 dark:bg-neutral-900"
              >
                <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-500" />
                <span className="font-semibold text-slate-900 dark:text-neutral-100">
                  {startParts ? startParts.fullDate : 'Chưa chọn'}
                </span>
                {startParts && (
                  <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {startParts.time}
                  </span>
                )}
              </button>

              <ArrowRight aria-hidden="true" className="size-3 text-slate-400" />

              <button
                type="button"
                onClick={(e) => openPopoverForDate(endDate, 'end', e)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-2.5 py-1 shadow-2xs transition-colors hover:bg-blue-50/70 dark:bg-neutral-900"
              >
                <span className="bg-drive-blue size-2 rounded-full" />
                <span className="font-semibold text-slate-900 dark:text-neutral-100">
                  {endParts ? endParts.fullDate : 'Chưa chọn'}
                </span>
                {endParts && (
                  <span className="text-drive-blue font-mono text-[11px] font-semibold dark:text-blue-300">
                    {endParts.time}
                  </span>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1">
              {DURATION_PRESETS.map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => handlePreset(preset.days)}
                  className={cn(
                    'cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors',
                    durationDays === preset.days
                      ? 'bg-drive-blue text-white'
                      : 'bg-white text-slate-600 hover:bg-blue-50/70 dark:bg-neutral-900 dark:text-neutral-300',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {isInvalid && (
            <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {isEndBeforeStart
                ? 'Thời gian kết thúc phải sau thời gian bắt đầu.'
                : 'Thời gian bắt đầu không được ở trong quá khứ.'}
            </p>
          )}
        </div>

        {!isNextUnlocked && (
          <div className="mt-3.5 flex justify-end">
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              disabled={isInvalid}
              onClick={onContinue}
              className="h-8.5 px-4 text-xs"
            >
              <span>Tiếp tục</span>
              <ArrowDown className="size-3.5" />
            </Button>
          </div>
        )}
      </CycleQuestionCard>

      <CycleDayCasioPopover
        anchor={popoverAnchor}
        currentStartDate={startDate}
        currentEndDate={endDate}
        lastCommittedRole={lastCommittedRole}
        minStartDate={minStartDate}
        onApply={handleApplyPopover}
        onClose={() => setPopoverAnchor(null)}
      />
    </>
  );
}
