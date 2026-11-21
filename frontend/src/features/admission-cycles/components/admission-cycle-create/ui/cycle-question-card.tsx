'use client';

import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface CycleQuestionCardProps {
  children: ReactNode;
  headerActionSlot?: ReactNode;
  hint?: string;
  id: string;
  isActive: boolean;
  isCompleted: boolean;
  isWarning?: boolean;
  question: string;
  required?: boolean;
}

/**
 * Minimalist Google Form-style question card with a crisp left active bar,
 * subtle completion check, and smooth slide-up + fade entrance animation.
 */
export function CycleQuestionCard({
  children,
  headerActionSlot,
  hint,
  id,
  isActive,
  isCompleted,
  isWarning = false,
  question,
  required = false,
}: CycleQuestionCardProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        'animate-in fade-in-0 slide-in-from-bottom-6 zoom-in-[0.985] scroll-mt-6 rounded-xl border bg-white px-5 py-4 shadow-2xs transition-colors duration-300 ease-out motion-reduce:animate-none sm:px-6 sm:py-5 dark:bg-neutral-900',
        isWarning
          ? 'border-l-[3.5px] border-amber-300/90 border-l-amber-500 dark:border-amber-800 dark:border-l-amber-500'
          : isActive
            ? 'border-l-drive-blue border-l-[3.5px] border-slate-200/90 shadow-xs dark:border-neutral-800 dark:border-l-blue-500'
            : 'border-slate-200/80 dark:border-neutral-800',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id={`${id}-title`}
            className="text-sm font-semibold text-slate-900 sm:text-[15px] dark:text-neutral-100"
          >
            {question}
            {required && (
              <span aria-hidden="true" className="ml-0.5 text-rose-500">
                *
              </span>
            )}
          </h2>
          {hint && (
            <p
              className={cn(
                'mt-0.5 text-xs',
                isWarning
                  ? 'font-medium text-amber-700 dark:text-amber-300'
                  : 'text-slate-500 dark:text-neutral-400',
              )}
            >
              {hint}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {headerActionSlot}
          {isCompleted && !isWarning && (
            <span
              aria-label="Đã chọn"
              className="grid size-5 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            >
              <Check className="size-3 stroke-[2.5]" />
            </span>
          )}
        </div>
      </div>

      <div className="mt-3.5">{children}</div>
    </section>
  );
}
