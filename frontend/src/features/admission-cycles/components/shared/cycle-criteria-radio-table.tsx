'use client';

import { AlertCircle, ArrowUpRight, Plus, RefreshCw, Search, X } from 'lucide-react';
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
 * Concept 2 — Google Admin Radio Table for selecting a scoring rule set version.
 * Shared across Create and Draft Edit so both screens present aligned columns
 * (`Tên bộ tiêu chí · Phiên bản · Phạm vi · Xem ↗`) inside a soft Material 3 tonal panel.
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
    <div className="bg-drive-card/60 rounded-2xl p-3 sm:p-4 dark:bg-neutral-800/60">
      {/* Top Toolbar: Search Input + Refresh & Create Pill Actions */}
      {showToolbar && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {showSearch ? (
            <div className="relative min-w-48 flex-1 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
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
                className="focus:border-drive-blue h-9 w-full rounded-xl border border-slate-200/90 bg-white pr-8 pl-8.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/15 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
              {criteriaSearch && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm bộ tiêu chí"
                  onClick={() => onCriteriaSearchChange('')}
                  className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          ) : (
            <span className="px-1 text-xs font-medium text-slate-600 tabular-nums dark:text-neutral-300">
              1 bộ tiêu chí phù hợp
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
        <div className="mb-2.5 flex items-center gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertCircle className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Chưa có bản công bố — nhấn Hoàn thiện để công bố rồi bấm Làm mới.</span>
        </div>
      )}

      {/* Structured White Radio Table Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200/85 bg-white dark:border-neutral-700/80 dark:bg-neutral-900">
        {/* Desktop Column Headers */}
        <div
          aria-hidden="true"
          className="hidden border-b border-slate-200/80 px-3.5 py-2 text-xs font-medium text-slate-500 sm:grid sm:grid-cols-[minmax(0,1fr)_8.75rem_7.5rem_6.5rem] sm:items-center sm:gap-3 dark:border-neutral-800 dark:text-neutral-400"
        >
          <span className="pl-7.5">Tên bộ tiêu chí</span>
          <span>Phiên bản</span>
          <span>Phạm vi</span>
          <span className="text-right" />
        </div>

        {/* Hairline-Divided Radio Rows */}
        {sortedVersions.length > 0 ? (
          <div
            role="radiogroup"
            aria-label="Bộ tiêu chí áp dụng"
            className="max-h-72 divide-y divide-slate-200/75 overflow-y-auto dark:divide-neutral-800"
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

              let rowStateClass =
                'cursor-pointer bg-white hover:bg-slate-50/90 dark:bg-neutral-900 dark:hover:bg-neutral-800/60';
              let radioClass =
                'border-slate-400/90 bg-white dark:border-neutral-500 dark:bg-neutral-900';
              let titleClass = 'font-medium text-slate-800 dark:text-neutral-200';
              let versionPillClass =
                'bg-drive-card text-slate-700 dark:bg-neutral-800 dark:text-neutral-300';
              if (!isSelectable) {
                rowStateClass = 'cursor-not-allowed bg-slate-50/40 dark:bg-neutral-900/50';
                radioClass =
                  'border-dashed border-slate-300 bg-transparent dark:border-neutral-600';
                titleClass = 'font-medium text-slate-400 dark:text-neutral-500';
                versionPillClass =
                  'bg-drive-card/80 text-slate-500 dark:bg-neutral-800/70 dark:text-neutral-500';
              } else if (isSelected) {
                rowStateClass =
                  'cursor-pointer bg-drive-blue-container/35 before:bg-drive-blue before:absolute before:inset-y-0 before:left-0 before:w-[3px] dark:bg-blue-950/35 dark:before:bg-blue-400';
                radioClass = 'border-drive-blue bg-white dark:border-blue-400 dark:bg-neutral-900';
                titleClass = 'font-semibold text-slate-900 dark:text-neutral-100';
                versionPillClass =
                  'bg-drive-blue-container/85 text-drive-blue-on-container font-semibold dark:bg-blue-950/80 dark:text-blue-200';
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
                    'relative grid grid-cols-1 gap-2 px-3.5 py-3 transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-inset sm:grid-cols-[minmax(0,1fr)_8.75rem_7.5rem_6.5rem] sm:items-center sm:gap-3',
                    rowStateClass,
                  )}
                >
                  {/* Col 1: Radio + Full Name + Optional Draft Pill */}
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-4.5 shrink-0 place-items-center rounded-full border-2 transition-colors',
                        radioClass,
                      )}
                    >
                      {isSelected && (
                        <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                      )}
                    </span>

                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={cn('text-sm leading-snug break-words', titleClass)}>
                        {version.name}
                      </span>
                      {shortStatusBadge && (
                        <span
                          title={unselectableFullLabel ?? undefined}
                          className="inline-flex shrink-0 items-center rounded-full bg-amber-100/90 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-200"
                        >
                          {shortStatusBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Col 2: Version + Criterion Count Pill */}
                  <div className="flex items-center pl-7.5 sm:pl-0">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums',
                        versionPillClass,
                      )}
                    >
                      v{version.versionNumber} · {version.criterionCount} tiêu chí
                    </span>
                  </div>

                  {/* Col 3: Publication Scope */}
                  <div
                    className={cn(
                      'pl-7.5 text-xs sm:pl-0 sm:text-sm',
                      isSelectable
                        ? 'text-slate-700 dark:text-neutral-300'
                        : 'text-slate-400 dark:text-neutral-500',
                    )}
                  >
                    {getScopeLabel(version.publicationScope)}
                  </div>

                  {/* Col 4: Right-aligned Action Link */}
                  <div className="flex items-center pl-7.5 sm:justify-end sm:pl-0">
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
                        'inline-flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap transition-colors hover:underline sm:text-sm',
                        isSelectable
                          ? 'text-drive-blue hover:text-drive-blue-hover dark:text-blue-300'
                          : 'text-amber-700 hover:text-amber-800 dark:text-amber-300',
                      )}
                    >
                      <span>{isSelectable ? 'Xem' : 'Hoàn thiện'}</span>
                      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-neutral-400">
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
    </div>
  );
}
