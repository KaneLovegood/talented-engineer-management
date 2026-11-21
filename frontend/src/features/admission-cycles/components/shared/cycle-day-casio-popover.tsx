'use client';

import { X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { parseCalendarDateParts } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import {
  combineLocalDateAndTime,
  extractLocalTime,
  resolveSmartPopoverRole,
  validateDayRoleCommit,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import { cn } from '@/lib/utils';

import { CycleCasioClock } from './cycle-casio-clock';

export interface DayPopoverAnchor {
  dayKey: string; // "YYYY-MM-DD"
  preferredRole?: 'start' | 'end';
  rect: { bottom: number; left: number; right: number; top: number; width: number };
}

export interface DayPopoverApplyPayload {
  nextEndDate?: string;
  nextStartDate?: string;
  role: 'start' | 'end';
}

interface CycleDayCasioPopoverProps {
  anchor: DayPopoverAnchor | null;
  currentEndDate: string;
  currentStartDate: string;
  lastCommittedRole: 'start' | 'end' | null;
  minStartDate?: string | null;
  onApply: (payload: DayPopoverApplyPayload) => void;
  onClose: () => void;
}

const POPOVER_WIDTH = 304;
const POPOVER_FALLBACK_HEIGHT = 412;
const VIEWPORT_MARGIN = 12;

function computeDesktopPosition(
  anchor: DayPopoverAnchor,
  measuredHeight: number,
): { left: number; top: number } | null {
  if (typeof window === 'undefined' || window.innerWidth < 640) {
    return null;
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const { rect } = anchor;
  const height = Math.max(measuredHeight, 320);

  let left = rect.right + 10;
  if (left + POPOVER_WIDTH > vw - VIEWPORT_MARGIN) {
    left = rect.left - POPOVER_WIDTH - 10;
  }
  if (left < VIEWPORT_MARGIN) {
    left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        rect.left + rect.width / 2 - POPOVER_WIDTH / 2,
        vw - POPOVER_WIDTH - VIEWPORT_MARGIN,
      ),
    );
  }

  let top = rect.top - 24;
  if (top + height > vh - VIEWPORT_MARGIN) {
    top = vh - height - VIEWPORT_MARGIN;
  }
  if (top < VIEWPORT_MARGIN) {
    top = VIEWPORT_MARGIN;
  }

  return { left, top };
}

/**
 * Portaled viewport-clamped popover triggered by clicking any calendar day or summary chip.
 * Renders directly in `document.body` so desktop `clip-path` and modal `backdrop-filter`
 * containers never slice or trap the popover.
 */
export function CycleDayCasioPopover({
  anchor,
  currentEndDate,
  currentStartDate,
  lastCommittedRole,
  minStartDate,
  onApply,
  onClose,
}: CycleDayCasioPopoverProps) {
  const initialRole = useMemo(() => {
    if (!anchor) {
      return 'start';
    }
    if (anchor.preferredRole) {
      return anchor.preferredRole;
    }
    return resolveSmartPopoverRole({
      clickedDayKey: anchor.dayKey,
      currentEndDate,
      currentStartDate,
      lastCommittedRole,
    });
  }, [anchor, currentEndDate, currentStartDate, lastCommittedRole]);

  const [role, setRole] = useState<'start' | 'end'>(initialRole);
  const [time, setTime] = useState<string>(() =>
    initialRole === 'start'
      ? extractLocalTime(currentStartDate, '08:00')
      : extractLocalTime(currentEndDate, '23:59'),
  );
  const [hasEditedTime, setHasEditedTime] = useState(false);
  const [measuredHeight, setMeasuredHeight] = useState(POPOVER_FALLBACK_HEIGHT);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!anchor) {
      return;
    }
    setRole(initialRole);
    setTime(
      initialRole === 'start'
        ? extractLocalTime(currentStartDate, '08:00')
        : extractLocalTime(currentEndDate, '23:59'),
    );
    setHasEditedTime(false);
  }, [anchor, currentEndDate, currentStartDate, initialRole]);

  // Capture-phase Escape so closing this popover never dismisses an underlying calendar modal
  useEffect(() => {
    if (!anchor) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [anchor, onClose]);

  const evaluation = useMemo(() => {
    if (!anchor) {
      return { error: null, info: null };
    }
    return validateDayRoleCommit({
      clickedDayKey: anchor.dayKey,
      currentEndDate,
      currentStartDate,
      minStartDate,
      role,
      time,
    });
  }, [anchor, currentEndDate, currentStartDate, minStartDate, role, time]);

  useLayoutEffect(() => {
    if (!anchor || !dialogRef.current) {
      return;
    }
    const rect = dialogRef.current.getBoundingClientRect();
    if (rect.height > 0) {
      setMeasuredHeight(Math.ceil(rect.height));
    }
  }, [anchor, evaluation.error, evaluation.info, role]);

  if (!anchor || typeof document === 'undefined') {
    return null;
  }

  const dayParts = parseCalendarDateParts(combineLocalDateAndTime(anchor.dayKey, time));
  const headingDate = dayParts ? `${dayParts.weekdayLabel}, ${dayParts.fullDate}` : anchor.dayKey;
  const desktopPos = computeDesktopPosition(anchor, measuredHeight);

  const handleRoleSwitch = (nextRole: 'start' | 'end') => {
    setRole(nextRole);
    if (!hasEditedTime) {
      setTime(
        nextRole === 'start'
          ? extractLocalTime(currentStartDate, '08:00')
          : extractLocalTime(currentEndDate, '23:59'),
      );
    }
  };

  const handleConfirm = () => {
    if (evaluation.error) {
      return;
    }
    onApply({
      nextEndDate: evaluation.nextEndDate,
      nextStartDate: evaluation.nextStartDate,
      role,
    });
    onClose();
  };

  const popoverCard = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Chọn mốc thời gian cho ${headingDate}`}
      style={desktopPos ? { left: desktopPos.left, top: desktopPos.top } : undefined}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'animate-in fade-in-0 zoom-in-95 w-[304px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xl duration-100 dark:border-neutral-700 dark:bg-neutral-900',
        desktopPos ? 'fixed z-[60]' : 'relative z-[60]',
      )}
    >
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="truncate text-xs font-bold text-slate-900 dark:text-neutral-100">
          {headingDate}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chọn giờ"
          className="grid size-6.5 cursor-pointer place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Role Segmented Control */}
      <div className="bg-drive-bg mb-3 grid grid-cols-2 gap-1 rounded-full p-1 dark:bg-neutral-800">
        <button
          type="button"
          aria-pressed={role === 'start'}
          onClick={() => handleRoleSwitch('start')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-all',
            role === 'start'
              ? 'bg-white text-emerald-700 shadow-2xs dark:bg-neutral-900 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-200',
          )}
        >
          <span className="size-2 rounded-full bg-emerald-600 dark:bg-emerald-500" />
          <span>Bắt đầu</span>
        </button>

        <button
          type="button"
          aria-pressed={role === 'end'}
          onClick={() => handleRoleSwitch('end')}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-all',
            role === 'end'
              ? 'text-drive-blue bg-white shadow-2xs dark:bg-neutral-900 dark:text-blue-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-200',
          )}
        >
          <span className="bg-drive-blue size-2 rounded-full" />
          <span>Kết thúc</span>
        </button>
      </div>

      {/* Casio Digital Clock */}
      <CycleCasioClock
        accent={role === 'start' ? 'emerald' : 'blue'}
        value={time}
        onChange={(next) => {
          setTime(next);
          setHasEditedTime(true);
        }}
      />

      {/* Live Validation / Auto-shift Note */}
      {evaluation.error && (
        <p className="mt-2.5 rounded-xl bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">
          {evaluation.error}
        </p>
      )}
      {!evaluation.error && evaluation.info && (
        <p className="bg-drive-blue-container/60 text-drive-blue-on-container mt-2.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium dark:bg-blue-950/60 dark:text-blue-200">
          {evaluation.info}
        </p>
      )}

      {/* Footer Actions */}
      <div className="mt-3 flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill-sm"
          onClick={onClose}
          className="h-8 px-3.5 text-xs"
        >
          Hủy
        </Button>
        <Button
          type="button"
          shape="pill"
          size="pill-sm"
          disabled={Boolean(evaluation.error)}
          onClick={handleConfirm}
          className={cn(
            'h-8 px-4 text-xs font-semibold text-white shadow-2xs',
            role === 'start'
              ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600'
              : 'bg-drive-blue hover:bg-drive-blue-hover',
          )}
        >
          Áp dụng
        </Button>
      </div>
    </div>
  );

  return createPortal(
    desktopPos ? (
      <>
        <div
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="fixed inset-0 z-[59] bg-transparent"
        />
        {popoverCard}
      </>
    ) : (
      <div
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="fixed inset-0 z-[59] flex items-center justify-center bg-slate-900/30 p-3 backdrop-blur-xs"
      >
        {popoverCard}
      </div>
    ),
    document.body,
  );
}
