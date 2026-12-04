'use client';

import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { ViewMode } from '@/components/ui/view-mode-switch';

interface CycleApplicationsSkeletonProps {
  rows: number;
  skeletonColumns: number;
  viewMode: ViewMode;
}

export function CycleApplicationsSkeleton({
  rows,
  skeletonColumns,
  viewMode,
}: CycleApplicationsSkeletonProps) {
  const isGrid = viewMode === 'grid';

  return (
    <>
      <div
        className={
          isGrid ? 'grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3' : 'space-y-2.5 md:hidden'
        }
      >
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className="bg-drive-card animate-pulse space-y-3 rounded-2xl p-4 dark:bg-neutral-800/70"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="h-4 w-40 rounded bg-slate-200 dark:bg-neutral-700" />
                <div className="h-3 w-24 rounded bg-slate-200/80 dark:bg-neutral-700/80" />
              </div>
              <div className="h-6 w-14 rounded-lg bg-slate-200 dark:bg-neutral-700" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
              <div className="h-3 w-36 rounded bg-slate-200/80 dark:bg-neutral-700/80" />
              <div className="h-5 w-20 rounded-full bg-slate-200 dark:bg-neutral-700" />
            </div>
          </div>
        ))}
      </div>
      {!isGrid && (
        <div className="bg-drive-surface/60 hidden rounded-2xl p-2 md:block dark:bg-neutral-900/50">
          <table className="w-full border-collapse">
            <tbody>
              <TableRowsSkeleton columns={skeletonColumns} rows={rows} />
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
