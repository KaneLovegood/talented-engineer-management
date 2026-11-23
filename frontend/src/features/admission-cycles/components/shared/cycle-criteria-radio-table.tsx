'use client';

import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ClipboardList,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { getScopeLabel } from '@/features/admission-cycles/components/admission-cycle-create/lib/cycle-create-utils';
import {
  type CycleCriteriaVersionOption,
  getCriteriaUnselectableReasonLabel,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

interface CycleCriteriaRadioTableProps {
  createHref?: string;
  criteriaSearch: string;
  isRefreshing?: boolean;
  onCriteriaSearchChange: (value: string) => void;
  onOpenExternalLink?: (
    href: string,
    stopPropagation?: boolean,
  ) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onRefresh?: () => void;
  onSelectVersion: (versionId: string) => void;
  selectedVersionId: string;
  totalCount: number;
  versions: CycleCriteriaVersionOption[];
}

/**
 * Google Drive Material 3 card selector for choosing a scoring rule set version
 * (modeled after `ProgramClassesView` class cards: tonal `rounded-2xl` surface, white squircle
 * icon badge, top-right selection indicator, and hairline footer with `Xem chi tiết ↗`).
 * Shared across Create and Draft Edit.
 */
export function CycleCriteriaRadioTable({
  createHref,
  criteriaSearch,
  isRefreshing = false,
  onCriteriaSearchChange,
  onOpenExternalLink,
  onRefresh,
  onSelectVersion,
  selectedVersionId,
  totalCount,
  versions,
}: CycleCriteriaRadioTableProps) {
  const sortedVersions = useMemo(
    () =>
      [...versions].sort((a, b) => {
        const aReady = a.selectable !== false ? 0 : 1;
        const bReady = b.selectable !== false ? 0 : 1;
        return aReady - bReady;
      }),
    [versions],
  );

  const hasSelectableInView = useMemo(
    () => versions.some((version) => version.selectable !== false),
    [versions],
  );

  const showSearch = totalCount > 1 || Boolean(criteriaSearch.trim());
  const showToolbar = showSearch || Boolean(onRefresh) || Boolean(createHref);

  return (
    <div className="space-y-3">
      {/* Top Toolbar: Search Pill + Refresh & Create Pill Actions */}
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {showSearch ? (
            <div className="relative min-w-48 flex-1 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={criteriaSearch}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                  }
                }}
                onChange={(event) => onCriteriaSearchChange(event.target.value)}
                placeholder="Tìm bộ tiêu chí..."
                aria-label="Tìm kiếm bộ tiêu chí"
                className="bg-drive-card/85 focus:border-drive-blue h-9 w-full rounded-full border border-transparent pr-8 pl-9 text-xs text-slate-900 transition-all outline-none placeholder:text-slate-500 focus:bg-white focus:shadow-xs focus:ring-2 focus:ring-blue-500/15 sm:text-sm dark:bg-neutral-800/80 dark:text-neutral-100 dark:placeholder:text-neutral-400 dark:focus:bg-neutral-900"
              />
              {criteriaSearch && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm bộ tiêu chí"
                  onClick={() => onCriteriaSearchChange('')}
                  className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-neutral-700"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-neutral-400">
              {totalCount} bộ tiêu chí phù hợp
            </span>
          )}

          {(onRefresh || createHref) && (
            <div className="flex shrink-0 items-center gap-2">
              {onRefresh && (
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={onRefresh}
                  className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <RefreshCw className={cn('size-3.5', isRefreshing && 'animate-spin')} />
                  <span>Làm mới</span>
                </button>
              )}
              {createHref && (
                <Link
                  href={createHref}
                  onClick={onOpenExternalLink?.(createHref, false)}
                  className="text-drive-blue inline-flex h-8.5 items-center gap-1 rounded-full border border-slate-200/90 bg-white px-3 text-xs font-semibold shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50/50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-blue-300 dark:hover:border-blue-700 dark:hover:bg-blue-950/40"
                >
                  <Plus className="size-3.5" />
                  <span>Tạo mới</span>
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {!hasSelectableInView && versions.length > 0 && !criteriaSearch.trim() && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Chưa có bản công bố — nhấn Hoàn thiện để công bố rồi bấm Làm mới.</span>
        </div>
      )}

      {/* Program-Class-Card-style Grid Selector */}
      {sortedVersions.length > 0 ? (
        <div
          role="radiogroup"
          aria-label="Bộ tiêu chí áp dụng"
          className="grid max-h-[26rem] grid-cols-1 gap-3.5 overflow-y-auto p-1 sm:grid-cols-2"
        >
          {sortedVersions.map((version) => {
            const isSelectable = version.selectable !== false;
            const isSelected = isSelectable && selectedVersionId === version.id;
            const unselectableFullLabel = !isSelectable
              ? getCriteriaUnselectableReasonLabel(version.unselectableReason)
              : null;
            let shortStatusBadge: string | null = null;
            if (version.unselectableReason === 'DRAFT') {
              shortStatusBadge = 'Nháp';
            } else if (version.unselectableReason === 'EMPTY') {
              shortStatusBadge = 'Chưa có tiêu chí';
            }
            const inspectHref = `/dashboard/scoring?action=manage&ruleSetId=${version.scoringRuleSetId}&versionId=${version.id}`;

            let cardSurfaceClass =
              'cursor-pointer bg-drive-card hover:bg-drive-card-hover dark:bg-neutral-800/60 dark:hover:bg-neutral-800';
            if (!isSelectable) {
              cardSurfaceClass = 'cursor-not-allowed bg-amber-50/85 dark:bg-amber-950/30';
            } else if (isSelected) {
              cardSurfaceClass =
                'cursor-pointer bg-drive-blue-container/45 ring-2 ring-drive-blue/80 shadow-xs dark:bg-blue-950/45 dark:ring-blue-400/80';
            }

            let versionPillClass =
              'bg-white/90 text-slate-700 dark:bg-neutral-900/70 dark:text-neutral-300';
            if (!isSelectable) {
              versionPillClass =
                'bg-amber-100/80 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200';
            } else if (isSelected) {
              versionPillClass =
                'bg-white/95 text-drive-blue-on-container font-semibold dark:bg-blue-950/80 dark:text-blue-200';
            }

            return (
              <div
                key={version.id}
                role="radio"
                aria-checked={isSelected}
                aria-disabled={!isSelectable}
                tabIndex={isSelectable ? 0 : -1}
                onClick={() => {
                  if (isSelectable) {
                    onSelectVersion(version.id);
                  }
                }}
                onKeyDown={(event) => {
                  if (!isSelectable || event.target !== event.currentTarget) {
                    return;
                  }
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectVersion(version.id);
                  }
                }}
                className={cn(
                  'group focus-visible:ring-drive-blue/40 flex flex-col justify-between rounded-2xl p-4.5 shadow-2xs transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2',
                  cardSurfaceClass,
                )}
              >
                {/* Header thẻ: Squircle Icon + Tên bộ tiêu chí + Phạm vi + Radio check (đồng bộ thẻ lớp học) */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs dark:bg-neutral-700/70',
                        isSelectable ? 'text-accent' : 'text-amber-600 dark:text-amber-400',
                      )}
                    >
                      <ClipboardList className="size-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'text-sm leading-snug font-bold break-words transition-colors',
                            isSelectable
                              ? 'group-hover:text-accent text-slate-900 dark:text-neutral-100'
                              : 'text-slate-600 dark:text-neutral-400',
                          )}
                        >
                          {version.name}
                        </span>
                        {shortStatusBadge && (
                          <span
                            title={unselectableFullLabel ?? undefined}
                            className="inline-flex shrink-0 items-center rounded-full border border-amber-300/80 bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-200"
                          >
                            {shortStatusBadge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                        Phạm vi: {getScopeLabel(version.publicationScope)}
                      </p>
                    </div>
                  </div>

                  {/* Selection Indicator */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full transition-colors',
                      isSelected
                        ? 'bg-drive-blue text-white shadow-2xs dark:bg-blue-400 dark:text-slate-950'
                        : isSelectable
                          ? 'group-hover:border-drive-blue/60 border-2 border-slate-300/90 bg-white dark:border-neutral-600 dark:bg-neutral-900'
                          : 'border-2 border-dashed border-amber-400/80 bg-transparent dark:border-amber-600/70',
                    )}
                  >
                    {isSelected && <Check className="size-3 stroke-[3]" />}
                  </span>
                </div>

                {/* Footer thẻ: Phiên bản & số tiêu chí + Xem chi tiết ↗ (đồng bộ thẻ lớp học) */}
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums',
                      versionPillClass,
                    )}
                  >
                    v{version.versionNumber} · {version.criterionCount} tiêu chí
                  </span>

                  <Link
                    href={inspectHref}
                    onClick={(event) => {
                      if (onOpenExternalLink) {
                        onOpenExternalLink(inspectHref, true)(event);
                      } else {
                        event.stopPropagation();
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap transition-colors hover:underline',
                      isSelectable
                        ? 'text-accent dark:text-blue-300'
                        : 'text-amber-700 hover:text-amber-800 dark:text-amber-300',
                    )}
                  >
                    <span>{isSelectable ? 'Xem chi tiết' : 'Hoàn thiện'}</span>
                    <ArrowUpRight
                      className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-line-strong/70 bg-drive-surface/60 rounded-2xl border border-dashed px-4 py-6 text-center text-xs text-slate-500 dark:bg-neutral-900/40 dark:text-neutral-400">
          Không tìm thấy bộ tiêu chí khớp với &ldquo;{criteriaSearch.trim()}&rdquo;.
          <button
            type="button"
            onClick={() => onCriteriaSearchChange('')}
            className="text-drive-blue ml-1.5 cursor-pointer font-semibold hover:underline dark:text-blue-300"
          >
            Xóa tìm kiếm
          </button>
        </div>
      )}
    </div>
  );
}
