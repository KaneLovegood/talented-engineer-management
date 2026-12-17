'use client';

import { AlertCircle, ArrowUpRight, RefreshCw, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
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
 * Clean, minimal flat radio list for selecting a scoring rule set version:
 * single bordered white surface with hairline row dividers, classic radio indicator,
 * calm two-line typography, and quiet top text actions. Shared across Create and Draft Edit.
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

  const selectableVersions = useMemo(
    () => sortedVersions.filter((version) => version.selectable !== false),
    [sortedVersions],
  );

  const hasSelectableInView = selectableVersions.length > 0;
  const showSearch = totalCount > 2 || Boolean(criteriaSearch.trim());
  const hasActions = Boolean(onRefresh) || Boolean(createHref);
  const showToolbar = showSearch || hasActions;

  const handleRadioKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
    currentVersion: CycleCriteriaVersionOption,
  ) => {
    if (currentVersion.selectable === false || event.target !== event.currentTarget) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectVersion(currentVersion.id);
      return;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && selectableVersions.length > 1) {
      event.preventDefault();
      const currentIdx = selectableVersions.findIndex((item) => item.id === currentVersion.id);
      if (currentIdx === -1) {
        return;
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIdx = (currentIdx + delta + selectableVersions.length) % selectableVersions.length;
      const nextVersion = selectableVersions[nextIdx];
      if (nextVersion) {
        onSelectVersion(nextVersion.id);
        const container = event.currentTarget.parentElement;
        const nextNode = container?.querySelector<HTMLElement>(
          `[data-version-id="${nextVersion.id}"]`,
        );
        nextNode?.focus();
      }
    }
  };

  return (
    <div className="space-y-2">
      {/* Quiet Top Bar: Optional Search (3+ items) + Subtle Text Actions */}
      {showToolbar && (
        <div
          className={cn(
            'flex flex-wrap items-center gap-3',
            showSearch ? 'justify-between' : 'justify-end',
          )}
        >
          {showSearch && (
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
                className="focus:border-drive-blue h-8.5 w-full rounded-lg border border-slate-200/90 bg-slate-50/70 pr-7 pl-8.5 text-xs text-slate-900 transition-colors outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
              />
              {criteriaSearch && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm bộ tiêu chí"
                  onClick={() => onCriteriaSearchChange('')}
                  className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-neutral-700"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          )}

          {hasActions && (
            <div className="flex shrink-0 items-center gap-3.5 text-xs">
              {onRefresh && (
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={onRefresh}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-slate-500 transition-colors hover:text-slate-900 hover:underline disabled:opacity-50 dark:text-neutral-400 dark:hover:text-neutral-100"
                >
                  {isRefreshing && <RefreshCw className="size-3 animate-spin" aria-hidden="true" />}
                  <span>Làm mới</span>
                </button>
              )}
              {createHref && (
                <Link
                  href={createHref}
                  onClick={onOpenExternalLink?.(createHref, false)}
                  className="text-drive-blue inline-flex items-center font-semibold transition-colors hover:underline dark:text-blue-300"
                >
                  + Tạo bộ tiêu chí
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {!hasSelectableInView && versions.length > 0 && !criteriaSearch.trim() && (
        <DismissibleNotice
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-200/90 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Chưa có bản công bố — nhấn Hoàn thiện để công bố rồi bấm Làm mới.</span>
        </DismissibleNotice>
      )}

      {/* Clean Single-Frame Flat Radio List */}
      {sortedVersions.length > 0 ? (
        <div
          role="radiogroup"
          aria-label="Bộ tiêu chí áp dụng"
          className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200/90 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900"
        >
          {sortedVersions.map((version) => {
            const isSelectable = version.selectable !== false;
            const isSelected = isSelectable && selectedVersionId === version.id;
            const unselectableLabel = !isSelectable
              ? getCriteriaUnselectableReasonLabel(version.unselectableReason)
              : null;
            const inspectHref = `/dashboard/scoring?action=manage&ruleSetId=${version.scoringRuleSetId}&versionId=${version.id}`;
            const scopeLabel = getScopeLabel(version.publicationScope);
            const cohortPart = version.entryCohortCode ? ` · Khóa ${version.entryCohortCode}` : '';

            const metaLine = isSelectable
              ? `Phiên bản v${version.versionNumber} · ${version.criterionCount} tiêu chí · ${scopeLabel}${cohortPart}`
              : `${unselectableLabel ?? 'Chưa khả dụng'} · Phiên bản v${version.versionNumber} · ${scopeLabel}${cohortPart}`;

            let rowClass = 'cursor-pointer hover:bg-slate-50/90 dark:hover:bg-neutral-800/60';
            if (!isSelectable) {
              rowClass = 'cursor-not-allowed bg-slate-50/50 dark:bg-neutral-900/50';
            } else if (isSelected) {
              rowClass =
                'cursor-pointer bg-drive-blue-container/25 dark:bg-drive-blue-container/30';
            }

            let radioClass =
              'border-[1.75px] border-slate-400 bg-white group-hover:border-slate-500 dark:border-neutral-500 dark:bg-neutral-900';
            if (!isSelectable) {
              radioClass =
                'border-[1.5px] border-dashed border-slate-300 bg-transparent dark:border-neutral-700';
            } else if (isSelected) {
              radioClass =
                'border-[1.75px] border-drive-blue bg-white dark:border-blue-400 dark:bg-neutral-900';
            }

            return (
              <div
                key={version.id}
                data-version-id={version.id}
                role="radio"
                aria-checked={isSelected}
                aria-disabled={!isSelectable}
                tabIndex={isSelectable ? 0 : -1}
                onClick={() => {
                  if (isSelectable) {
                    onSelectVersion(version.id);
                  }
                }}
                onKeyDown={(event) => handleRadioKeyDown(event, version)}
                className={cn(
                  'group focus-visible:ring-drive-blue/40 flex items-center justify-between gap-3.5 px-4 py-3 transition-colors outline-none select-none focus-visible:ring-2 focus-visible:ring-inset',
                  rowClass,
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded-full transition-colors',
                      radioClass,
                    )}
                  >
                    {isSelected && (
                      <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <span
                      className={cn(
                        'block text-sm leading-snug break-words',
                        !isSelectable
                          ? 'font-medium text-slate-500 dark:text-neutral-400'
                          : isSelected
                            ? 'font-semibold text-slate-900 dark:text-neutral-100'
                            : 'font-medium text-slate-800 dark:text-neutral-200',
                      )}
                    >
                      {version.name}
                    </span>
                    <span
                      className={cn(
                        'mt-0.5 block text-xs tabular-nums',
                        isSelected
                          ? 'text-slate-600 dark:text-neutral-300'
                          : 'text-slate-500 dark:text-neutral-400',
                      )}
                    >
                      {metaLine}
                    </span>
                  </div>
                </div>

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
                    'inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold whitespace-nowrap transition-colors hover:underline',
                    isSelectable
                      ? 'text-drive-blue dark:text-blue-300'
                      : 'text-amber-700 dark:text-amber-300',
                  )}
                >
                  <span>{isSelectable ? 'Xem' : 'Hoàn thiện'}</span>
                  <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-line-strong/70 bg-drive-surface/60 rounded-xl border border-dashed px-4 py-6 text-center text-xs text-slate-500 dark:bg-neutral-900/40 dark:text-neutral-400">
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
