'use client';

import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

export interface CriteriaCompleteModalProps {
  autoCloseMs?: number;
  isOpen: boolean;
  onReturnToOverview: () => void;
  totalCriteriaCount: number;
}

const DEFAULT_AUTO_CLOSE_MS = 2000;

/** Pop-up hiệu ứng động báo đã chấm xong toàn bộ tiêu chí trước khi quay về hồ sơ. */
export function CriteriaCompleteModal({
  autoCloseMs = DEFAULT_AUTO_CLOSE_MS,
  isOpen,
  onReturnToOverview,
  totalCriteriaCount,
}: CriteriaCompleteModalProps) {
  const dialogRef = useRef<HTMLElement | null>(null);
  const returnCallbackRef = useRef(onReturnToOverview);
  const hasReturnedRef = useRef(false);

  useEffect(() => {
    returnCallbackRef.current = onReturnToOverview;
  }, [onReturnToOverview]);

  const handleReturnNow = () => {
    if (hasReturnedRef.current) {
      return;
    }
    hasReturnedRef.current = true;
    returnCallbackRef.current();
  };

  useEffect(() => {
    if (!isOpen) {
      hasReturnedRef.current = false;
      return;
    }

    hasReturnedRef.current = false;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });

    const triggerOnce = () => {
      if (hasReturnedRef.current) {
        return;
      }
      hasReturnedRef.current = true;
      returnCallbackRef.current();
    };

    const timerId = window.setTimeout(triggerOnce, autoCloseMs);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        window.clearTimeout(timerId);
        triggerOnce();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [autoCloseMs, isOpen]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="criteria-complete-title"
      aria-describedby="criteria-complete-desc"
      className="animate-in fade-in fixed inset-0 z-[80] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-xs duration-150"
      onClick={handleReturnNow}
    >
      <section
        ref={dialogRef}
        className="animate-in zoom-in-95 relative w-full max-w-[400px] overflow-hidden rounded-[28px] bg-white px-6 pt-7 pb-6 text-center shadow-2xl ring-1 ring-slate-200/70 duration-200 sm:px-7 dark:bg-[#1e1f20] dark:ring-neutral-800"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative mx-auto grid size-20 place-items-center">
          <span
            aria-hidden="true"
            className="review-complete-ring border-ok/35 bg-ok/10 pointer-events-none absolute inset-0 rounded-full border-2"
          />
          <span className="review-complete-badge bg-ok-soft text-ok relative grid size-16 place-items-center rounded-full">
            <svg viewBox="0 0 64 64" className="size-12" aria-hidden="true" focusable="false">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                transform="rotate(-90 32 32)"
                className="review-complete-circle opacity-40"
              />
              <path
                d="M21 33 L28.5 40.5 L43.5 24.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="review-complete-check"
              />
            </svg>
          </span>
        </div>

        <h2
          id="criteria-complete-title"
          className="mt-5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100"
        >
          Đã chấm xong các tiêu chí
        </h2>

        <p
          id="criteria-complete-desc"
          className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-neutral-300"
        >
          {totalCriteriaCount > 0 ? (
            <>
              Hoàn thành{' '}
              <span className="font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
                {totalCriteriaCount}/{totalCriteriaCount}
              </span>{' '}
              tiêu chí đã nộp. Đang quay về hồ sơ để bạn nhấn{' '}
              <span className="font-semibold text-slate-900 dark:text-neutral-100">Duyệt xong</span>
              .
            </>
          ) : (
            <>
              Tất cả tiêu chí đã được chấm xong. Đang quay về hồ sơ để bạn nhấn{' '}
              <span className="font-semibold text-slate-900 dark:text-neutral-100">Duyệt xong</span>
              .
            </>
          )}
        </p>

        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            onClick={handleReturnNow}
            className="h-10 w-full px-6 text-sm font-semibold sm:w-auto"
          >
            <ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
            Quay về hồ sơ
          </Button>
        </div>

        <div
          aria-hidden="true"
          className="mt-5 h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-neutral-800"
        >
          <div
            className="review-complete-progress bg-ok h-full w-full origin-left rounded-full"
            style={{ animationDuration: `${autoCloseMs}ms` }}
          />
        </div>
      </section>
    </div>,
    document.body,
  );
}
