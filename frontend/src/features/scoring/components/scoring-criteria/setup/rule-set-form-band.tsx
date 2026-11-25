import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface RuleSetFormBandProps {
  caption?: ReactNode;
  children: ReactNode;
  className?: string;
  labelFor?: string;
  required?: boolean;
  title: string;
}

/**
 * Google Workspace F-pattern horizontal band:
 * Left label rail (3 of 12 cols) + right content axis (9 of 12 cols),
 * separated by 1px horizontal hairlines to match `AdmissionCycleCreateView`.
 */
export function RuleSetFormBand({
  caption,
  children,
  className,
  labelFor,
  required = false,
  title,
}: RuleSetFormBandProps) {
  return (
    <section
      className={cn(
        'grid grid-cols-1 gap-3.5 border-t border-slate-200/80 py-5 first:border-t-0 first:pt-1 md:grid-cols-12 md:gap-6 dark:border-neutral-800',
        className,
      )}
    >
      <div className="space-y-1 md:col-span-3">
        {labelFor ? (
          <label
            htmlFor={labelFor}
            className="block text-sm font-semibold text-slate-900 dark:text-neutral-100"
          >
            {title}
            {required && (
              <span aria-hidden="true" className="ml-0.5 text-rose-500">
                *
              </span>
            )}
          </label>
        ) : (
          <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
            {title}
            {required && (
              <span aria-hidden="true" className="ml-0.5 text-rose-500">
                *
              </span>
            )}
          </h2>
        )}

        {caption && (
          <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">{caption}</p>
        )}
      </div>

      <div className="min-w-0 md:col-span-9">{children}</div>
    </section>
  );
}
