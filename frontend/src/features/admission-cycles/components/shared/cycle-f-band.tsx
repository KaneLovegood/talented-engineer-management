import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface CycleFormBandProps {
  action?: ReactNode;
  badge?: ReactNode;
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
 * Google Workspace Admin F-pattern horizontal band:
 * Left label rail (3 of 12 cols) + single crisp vertical content axis on the right (9 of 12 cols),
 * separated purely by 1px horizontal hairlines with zero boxy nested borders.
 */
export function CycleFormBand({
  action,
  badge,
  caption,
  children,
  className,
  collapsed = false,
  collapsedSummary,
  contentId,
  labelFor,
  required = false,
  title,
}: CycleFormBandProps) {
  const headingContent = (
    <div className="min-w-0 space-y-1.5">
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

      {badge && <div className="pt-0.5">{badge}</div>}
    </div>
  );

  return (
    <section
      className={cn(
        'grid grid-cols-1 gap-3.5 border-t border-slate-200/80 py-5 first:border-t-0 first:pt-1 md:grid-cols-12 md:gap-6 dark:border-neutral-800',
        collapsed && 'py-3.5',
        className,
      )}
    >
      <div className="md:col-span-3">
        {action ? (
          <div className="flex min-w-0 items-start justify-between gap-2">
            {headingContent}
            <div className="shrink-0">{action}</div>
          </div>
        ) : (
          headingContent
        )}
      </div>

      <div id={contentId} className="min-w-0 md:col-span-9">
        {collapsed ? collapsedSummary : children}
      </div>
    </section>
  );
}
