'use client';

import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BookOpenCheck,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type {
  ReusableSourceKind,
  ReusableSourceSummary,
} from '@/features/scoring/types/scoring.types';

import { ReuseSourceRowActions } from './reuse-source-actions';
import { ReuseSourceGridMode } from './reuse-source-grid-mode';
import {
  formatReuseSourceSubtitle,
  REUSE_TEMPLATE_KIND_LABELS,
  type ReuseSourceSortField,
} from './reuse-source-toolbar';

function renderSortIndicator(
  field: ReuseSourceSortField,
  activeField: ReuseSourceSortField,
  direction: 'asc' | 'desc',
) {
  if (activeField !== field) {
    return (
      <ArrowUpDown className="size-3.5 shrink-0 opacity-55 transition-opacity group-hover/sort:opacity-100" />
    );
  }
  return direction === 'asc' ? (
    <ArrowUp className="size-3.5 shrink-0 stroke-[2.5]" />
  ) : (
    <ArrowDown className="size-3.5 shrink-0 stroke-[2.5]" />
  );
}

interface ReuseSourceListProps {
  copyingSourceId: string | null;
  isBusy: boolean;
  isFilterActive: boolean;
  isSearching: boolean;
  onExit: () => void;
  onInspect: (source: ReusableSourceSummary) => void;
  onQuickCopyAll: (source: ReusableSourceSummary) => void;
  onResetFilters: () => void;
  onSort: (field: ReuseSourceSortField) => void;
  onSwitchOtherKind: () => void;
  otherKindLabel: string;
  otherKindTotal: number;
  sortDirection: 'asc' | 'desc';
  sortField: ReuseSourceSortField;
  sourceKind: ReusableSourceKind;
  sources: ReusableSourceSummary[];
  viewMode: ViewMode;
}

export function ReuseSourceList({
  copyingSourceId,
  isBusy,
  isFilterActive,
  isSearching,
  onExit,
  onInspect,
  onQuickCopyAll,
  onResetFilters,
  onSort,
  onSwitchOtherKind,
  otherKindLabel,
  otherKindTotal,
  sortDirection,
  sortField,
  sourceKind,
  sources,
  viewMode,
}: ReuseSourceListProps) {
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = useState<string | null>(null);

  if (sources.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-10 text-center sm:p-14 dark:border-neutral-700 dark:bg-neutral-900/50">
        <div
          aria-hidden="true"
          className="bg-accent-soft/50 text-accent grid size-13 place-items-center rounded-2xl shadow-2xs"
        >
          {sourceKind === 'SYSTEM' ? (
            <BookOpenCheck className="size-6" />
          ) : (
            <Layers className="size-6" />
          )}
        </div>
        <h2 className="mt-3.5 text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
          {isFilterActive
            ? 'Không tìm thấy bộ tiêu chí phù hợp'
            : sourceKind === 'SYSTEM'
              ? 'Chưa có bộ tiêu chí mẫu trong thư viện'
              : 'Chưa có bộ tiêu chí nào trong phạm vi của bạn'}
        </h2>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {isFilterActive ? (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onResetFilters}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </Button>
          ) : otherKindTotal > 0 ? (
            <Button
              type="button"
              variant="drive-tonal"
              shape="pill"
              size="pill-sm"
              onClick={onSwitchOtherKind}
            >
              <span>
                Mở {otherKindLabel} ({otherKindTotal})
              </span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={onExit}
          >
            Quay lại
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      {isSearching ? (
        <div className="bg-accent/10 mb-1 h-0.5 w-full overflow-hidden rounded-full">
          <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
        </div>
      ) : null}

      {/* Chế độ lưới (Grid cards) — đồng bộ ScoringCriteriaGridMode */}
      <ReuseSourceGridMode
        copyingSourceId={copyingSourceId}
        isBusy={isBusy}
        onInspect={onInspect}
        onQuickCopyAll={onQuickCopyAll}
        sources={sources}
        viewMode={viewMode}
      />

      {/* Chế độ danh sách chuẩn Google Drive — đồng bộ ScoringCriteriaListTable */}
      {viewMode === 'list' ? (
        <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex">
          <div className="min-h-0 w-full flex-1 overflow-auto lg:overscroll-contain">
            <table className="w-full min-w-[820px] table-fixed border-collapse text-left text-sm">
              <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold select-none sm:text-sm">
                <tr>
                  <th scope="col" className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('name')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Tên bộ tiêu chí</span>
                      {renderSortIndicator('name', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[168px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('kind')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Loại tiêu chí</span>
                      {renderSortIndicator('kind', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[116px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('cohort')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Khóa</span>
                      {renderSortIndicator('cohort', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[132px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('count')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Tiêu chí</span>
                      {renderSortIndicator('count', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[164px] px-4 py-2.5 text-right font-semibold">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody className="w-full">
                {sources.map((source) => {
                  const kindLabel = source.templateKind
                    ? (REUSE_TEMPLATE_KIND_LABELS[source.templateKind] ?? source.templateKind)
                    : 'Chưa phân loại';
                  const sourceTypeLabel = formatReuseSourceSubtitle(source);
                  const isMenuOpen = openMenuId === source.id;
                  const isRowHovered = hoveredRowId === source.id;
                  const isSuppressed = suppressedRowId === source.id;
                  const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

                  return (
                    <tr
                      key={source.id}
                      tabIndex={0}
                      onMouseEnter={() => {
                        setHoveredRowId(source.id);
                        if (suppressedRowId === source.id) {
                          setSuppressedRowId(null);
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredRowId((prev) => (prev === source.id ? null : prev));
                        setSuppressedRowId((prev) => (prev === source.id ? null : prev));
                      }}
                      onClick={(event) => {
                        const target = event.target as HTMLElement;
                        if (
                          target.closest(
                            'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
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
                              'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                            )
                          ) {
                            return;
                          }
                          onInspect(source);
                        }
                      }}
                      className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="pt-1.5">
                            <SimpleTooltip content="Khả dụng để dùng lại">
                              <span
                                className="block size-2 shrink-0 rounded-full bg-emerald-500"
                                aria-label="Khả dụng"
                              />
                            </SimpleTooltip>
                          </div>
                          <div className="min-w-0 flex-1">
                            <SimpleTooltip side="top" align="start" content={source.name}>
                              <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                                {source.name}
                              </div>
                            </SimpleTooltip>
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {sourceTypeLabel}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {kindLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          Khả dụng
                        </div>
                      </td>

                      <td className="overflow-hidden px-4 py-2.5 whitespace-nowrap">
                        <span
                          className="block truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100"
                          title={source.entryCohortCode || undefined}
                        >
                          {source.entryCohortCode || '—'}
                        </span>
                      </td>

                      <td className="overflow-hidden px-4 py-2.5 whitespace-nowrap">
                        <span className="block truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                          {source.criterionCount ?? 0} tiêu chí
                        </span>
                      </td>

                      <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end pr-1">
                          <ReuseSourceRowActions
                            disabled={isBusy}
                            isActionsVisible={isActionsVisible}
                            isCopyingThisRow={copyingSourceId === source.id}
                            onInspect={onInspect}
                            onOpenChange={(open) => {
                              if (open) {
                                setOpenMenuId(source.id);
                                setSuppressedRowId(null);
                              } else {
                                setOpenMenuId(null);
                                setSuppressedRowId(source.id);
                              }
                            }}
                            onQuickCopyAll={onQuickCopyAll}
                            source={source}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
