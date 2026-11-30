import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface RuleSetFormBandProps {
  action?: ReactNode;
  caption?: ReactNode;
  children: ReactNode;
  className?: string;
  collapsed?: boolean;
  collapsedSummary?: ReactNode;
  contentId?: string;
  labelFor?: string;
  required?: boolean;
  title: string;
}

/**
 * Google Workspace F-pattern horizontal band:
 * Fixed-width left label rail + fluid right content axis,
 * separated by 1px horizontal hairlines with symmetric vertical rhythm.
 */
export function RuleSetFormBand({
  action,
  caption,
  children,
  className,
  collapsed = false,
  collapsedSummary,
  contentId,
  labelFor,
  required = false,
  title,
}: RuleSetFormBandProps) {
  const labelBlock = (
    <div className="space-y-1">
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
        <p className="text-xs leading-relaxed text-pretty text-slate-500 dark:text-neutral-400">
          {caption}
        </p>
      )}
    </div>
  );

  return (
    <section
      className={cn(
        'grid grid-cols-1 gap-3 border-t border-slate-200/80 py-5 first:border-t-0 md:grid-cols-[11.5rem_minmax(0,1fr)] md:gap-6 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-7 dark:border-neutral-800',
        collapsed && 'py-3.5',
        className,
      )}
    >
      {action ? (
        <div className="flex min-w-0 items-start justify-between gap-2">
          {labelBlock}
          <div className="shrink-0">{action}</div>
        </div>
      ) : (
        labelBlock
      )}

      <div id={contentId} className="min-w-0">
        {collapsed ? collapsedSummary : children}
      </div>
    </section>
  );
}
