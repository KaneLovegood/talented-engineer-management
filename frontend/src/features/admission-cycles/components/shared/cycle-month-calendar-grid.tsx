'use client';

import type {
  MonthCalendarCell,
  MonthCalendarGridModel,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import type { DayPopoverAnchor } from '@/features/admission-cycles/components/shared/cycle-day-casio-popover';
import { cn } from '@/lib/utils';

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function resolveRangeWrapperClass(cell: MonthCalendarCell): string {
  if (!cell.isInRange || (cell.isStart && cell.isEnd)) {
    return '';
  }
  const roundLeft = cell.isStart || cell.colIndex === 0;
  const roundRight = cell.isEnd || cell.colIndex === 6;
  return cn(
    'bg-blue-50/95 dark:bg-blue-950/50',
    roundLeft && 'rounded-l-full',
    roundRight && 'rounded-r-full',
  );
}

function resolveDayCircleClass(
  cell: MonthCalendarCell,
  interactive: boolean,
  isPopoverTarget: boolean,
  size: 'compact' | 'large',
): string {
  const dim = size === 'large' ? 'size-8 text-xs' : 'size-6.5 text-[11px]';
  const activeOutline = isPopoverTarget
    ? 'ring-2 ring-drive-blue ring-offset-1 dark:ring-blue-400'
    : '';

  if (cell.isStart && cell.isEnd) {
    return cn(
      dim,
      'bg-drive-blue rounded-full font-bold text-white shadow-xs',
      cell.isToday && 'ring-2 ring-amber-400 ring-offset-1',
      activeOutline,
    );
  }
  if (cell.isStart) {
    return cn(
      dim,
      'rounded-full bg-emerald-600 font-bold text-white shadow-xs dark:bg-emerald-500',
      cell.isToday && 'ring-2 ring-amber-400 ring-offset-1',
      activeOutline,
    );
  }
  if (cell.isEnd) {
    return cn(
      dim,
      'bg-drive-blue rounded-full font-bold text-white shadow-xs',
      cell.isToday && 'ring-2 ring-amber-400 ring-offset-1',
      activeOutline,
    );
  }
  if (cell.isToday) {
    return cn(
      dim,
      'rounded-full border-2 border-amber-500 bg-white font-extrabold text-amber-700 shadow-2xs dark:border-amber-400 dark:bg-neutral-900 dark:text-amber-300',
      interactive && !cell.isDisabled && 'hover:bg-amber-50 dark:hover:bg-amber-950/40',
      activeOutline,
    );
  }
  if (cell.isInRange) {
    return cn(
      dim,
      'text-drive-blue-on-container rounded-full font-semibold dark:text-blue-200',
      !cell.isCurrentMonth && 'opacity-70',
      interactive && !cell.isDisabled && 'hover:bg-blue-100/90 dark:hover:bg-blue-900/50',
      activeOutline,
    );
  }
  if (cell.isDisabled) {
    return cn(
      dim,
      'rounded-full font-medium text-slate-300 dark:text-neutral-600',
      !cell.isCurrentMonth && 'opacity-60',
    );
  }
  if (!cell.isCurrentMonth) {
    return cn(
      dim,
      'rounded-full font-medium text-slate-400/70 dark:text-neutral-500/70',
      interactive && 'hover:bg-white hover:text-slate-700 dark:hover:bg-neutral-700',
      activeOutline,
    );
  }
  return cn(
    dim,
    'rounded-full font-medium text-slate-600 dark:text-neutral-300',
    interactive &&
      'hover:bg-white hover:text-slate-900 hover:shadow-2xs dark:hover:bg-neutral-700 dark:hover:text-neutral-100',
    activeOutline,
  );
}

function resolveCellTitle(cell: MonthCalendarCell): string {
  const tags: string[] = [];
  if (cell.isStart) {
    tags.push('Bắt đầu nhận');
  }
  if (cell.isEnd) {
    tags.push('Kết thúc nhận');
  }
  if (cell.isToday) {
    tags.push('Hôm nay');
  }
  if (cell.isDisabled) {
    tags.push('Ngày đã qua');
  }
  return tags.length > 0 ? `${cell.fullDate} · ${tags.join(' / ')}` : cell.fullDate;
}

interface CycleMonthCalendarGridProps {
  activeDayKey?: string | null;
  interactive?: boolean;
  model: MonthCalendarGridModel;
  onDayClick?: (dayKey: string, anchorRect: DayPopoverAnchor['rect']) => void;
  showMonthTitle?: boolean;
  size?: 'compact' | 'large';
}

/**
 * Reusable Monday–Sunday month grid shared by the inline schedule card,
 * progressive create step, and expanded 2-month calendar modal.
 */
export function CycleMonthCalendarGrid({
  activeDayKey = null,
  interactive = false,
  model,
  onDayClick,
  showMonthTitle = false,
  size = 'compact',
}: CycleMonthCalendarGridProps) {
  const rowHeight = size === 'large' ? 'h-9.5' : 'h-7';

  return (
    <div className="w-full">
      {showMonthTitle && (
        <p
          className={cn(
            'text-center font-bold text-slate-800 dark:text-neutral-100',
            size === 'large' ? 'mb-2.5 text-sm' : 'mb-1.5 text-xs',
          )}
        >
          {model.monthLabel}
        </p>
      )}

      <div
        className={cn('grid grid-cols-7 text-center', size === 'large' ? 'gap-y-1.5' : 'gap-y-0.5')}
        aria-label={model.monthLabel}
      >
        {WEEKDAY_HEADERS.map((dow) => (
          <span
            key={dow}
            className={cn(
              'font-semibold text-slate-500 dark:text-neutral-400',
              size === 'large' ? 'pb-1 text-[11px]' : 'pb-0.5 text-[10px]',
            )}
          >
            {dow}
          </span>
        ))}

        {model.cells.map((cell) => {
          const title = resolveCellTitle(cell);
          const isPopoverTarget = activeDayKey === cell.key;
          const wrapperClass = cn(
            'flex items-center justify-center',
            rowHeight,
            resolveRangeWrapperClass(cell),
          );
          const circleClass = cn(
            'flex items-center justify-center tabular-nums transition-colors',
            resolveDayCircleClass(cell, interactive, isPopoverTarget, size),
          );

          if (!interactive) {
            return (
              <div key={cell.key} title={title} className={wrapperClass}>
                <span className={circleClass}>{cell.dayLabel}</span>
              </div>
            );
          }

          return (
            <div key={cell.key} className={wrapperClass}>
              <button
                type="button"
                disabled={cell.isDisabled}
                title={title}
                aria-label={title}
                aria-pressed={cell.isStart || cell.isEnd}
                onClick={(event) => {
                  const domRect = event.currentTarget.getBoundingClientRect();
                  onDayClick?.(cell.key, {
                    bottom: domRect.bottom,
                    left: domRect.left,
                    right: domRect.right,
                    top: domRect.top,
                    width: domRect.width,
                  });
                }}
                className={cn(
                  circleClass,
                  cell.isDisabled
                    ? 'cursor-not-allowed'
                    : 'focus-visible:ring-drive-blue cursor-pointer focus-visible:ring-2 focus-visible:outline-none',
                )}
              >
                {cell.dayLabel}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
