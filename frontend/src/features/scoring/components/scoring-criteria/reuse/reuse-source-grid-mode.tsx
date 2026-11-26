'use client';

import { ClipboardList } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { ReusableSourceSummary } from '@/features/scoring/types/scoring.types';

import { ReuseSourceRowActions } from './reuse-source-actions';
import { formatReuseSourceSubtitle, REUSE_TEMPLATE_KIND_LABELS } from './reuse-source-toolbar';

interface ReuseSourceGridModeProps {
  copyingSourceId: string | null;
  isBusy: boolean;
  onInspect: (source: ReusableSourceSummary) => void;
  onQuickCopyAll: (source: ReusableSourceSummary) => void;
  sources: ReusableSourceSummary[];
  viewMode: ViewMode;
}

export function ReuseSourceGridMode({
  copyingSourceId,
  isBusy,
  onInspect,
  onQuickCopyAll,
  sources,
  viewMode,
}: ReuseSourceGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto pb-4 lg:overscroll-contain ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sources.map((source) => {
          const kindLabel = source.templateKind
            ? (REUSE_TEMPLATE_KIND_LABELS[source.templateKind] ?? source.templateKind)
            : 'Chưa phân loại';
          const sourceTypeLabel = formatReuseSourceSubtitle(source);

          return (
            <div
              key={`grid-${source.id}`}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                if (!isBusy) {
                  onInspect(source);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !isBusy) {
                  const target = event.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  onInspect(source);
                }
              }}
              className="group bg-drive-card hover:bg-drive-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 select-none hover:shadow-xs dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <ClipboardList className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-neutral-400">
                      {source.entryCohortCode || 'Chung'} • {source.criterionCount ?? 0} tiêu chí
                    </span>
                  </div>

                  <div className="-mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <ReuseSourceRowActions
                      disabled={isBusy}
                      isCopyingThisRow={copyingSourceId === source.id}
                      onInspect={onInspect}
                      onQuickCopyAll={onQuickCopyAll}
                      showQuickActions={false}
                      source={source}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <h3
                    title={source.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {source.name}
                  </h3>
                  <p className="mt-1 truncate text-xs text-slate-500 dark:text-neutral-400">
                    {sourceTypeLabel} • {kindLabel}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-neutral-400">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Khả dụng
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
