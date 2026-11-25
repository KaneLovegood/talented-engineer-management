'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, BookOpenCheck, Plus, RotateCcw } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import { RuleSetRowActions } from './rule-set-row-actions';
import { ScoringCriteriaGridMode } from './scoring-criteria-grid-mode';
import {
  getRuleSetCardStatus,
  nonEmptyText,
  RULE_SET_KIND_LABELS,
  type RuleSetCardStatus,
  type RuleSetSortField,
  ruleSetStatusDotClass,
  ruleSetStatusLabel,
} from './scoring-criteria-labels';

interface RuleSetPaginationMeta {
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
  total: number;
  totalPages: number;
}

interface ScoringCriteriaListTableProps {
  canCreate: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  isDeleteVersionPending: boolean;
  isFilterActive: boolean;
  isLoading: boolean;
  isSearching: boolean;
  isStatusChangePending: boolean;
  onCloneVersion: (ruleSet: ScoringRuleSet, versionId?: string) => void;
  onCopyRuleSet?: (ruleSet: ScoringRuleSet) => void;
  onCreate: () => void;
  onDeleteVersion: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onRequestStatusChange: (ruleSet: ScoringRuleSet, nextStatus: RuleSetCardStatus) => void;
  onResetFilters: () => void;
  onSort: (field: RuleSetSortField) => void;
  page: number;
  pagination?: RuleSetPaginationMeta;
  rawTotalCount: number;
  ruleSets: ScoringRuleSet[];
  sortDirection: 'asc' | 'desc';
  sortField: RuleSetSortField;
  viewMode: ViewMode;
  visiblePageSize: number;
}

function renderSortIndicator(
  field: RuleSetSortField,
  activeField: RuleSetSortField,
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

export function ScoringCriteriaListTable({
  canCreate,
  canDeactivate,
  canDelete,
  canManage,
  isDeleteVersionPending,
  isFilterActive,
  isLoading,
  isSearching,
  isStatusChangePending,
  onCloneVersion,
  onCopyRuleSet,
  onCreate,
  onDeleteVersion,
  onManage,
  onPageChange,
  onPageSizeChange,
  onRequestStatusChange,
  onResetFilters,
  onSort,
  page,
  pagination,
  rawTotalCount,
  ruleSets,
  sortDirection,
  sortField,
  viewMode,
  visiblePageSize,
}: ScoringCriteriaListTableProps) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  if (isLoading && ruleSets.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full">
          <tbody>
            <TableRowsSkeleton columns={5} rows={5} />
          </tbody>
        </table>
      </div>
    );
  }

  if (ruleSets.length === 0) {
    const emptyTitle =
      rawTotalCount > 0 ? 'Không tìm thấy bộ tiêu chí phù hợp' : 'Chưa có bộ tiêu chí nào';
    const emptySubtitle =
      rawTotalCount > 0
        ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ danh sách.'
        : 'Bắt đầu bằng cách tạo bộ tiêu chí đánh giá Kỹ sư Tài năng đầu tiên.';

    const renderEmptyAction = () => {
      if (isFilterActive) {
        return (
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill"
            onClick={onResetFilters}
          >
            <RotateCcw className="size-3.5" />
            <span>Xóa bộ lọc</span>
          </Button>
        );
      }
      if (!canCreate) {
        return null;
      }
      return (
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill"
          onClick={onCreate}
          className="shadow-2xs"
        >
          <Plus className="size-4" />
          <span>Tạo bộ tiêu chí mới</span>
        </Button>
      );
    };

    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12 dark:border-neutral-700 dark:bg-neutral-900/50">
        <div
          aria-hidden="true"
          className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
        >
          <BookOpenCheck className="size-7" />
        </div>
        <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-neutral-100">
          {emptyTitle}
        </h2>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
          {emptySubtitle}
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">{renderEmptyAction()}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      {isSearching && (
        <div className="bg-accent/10 mb-1 h-0.5 w-full overflow-hidden rounded-full">
          <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
        </div>
      )}

      {/* Chế độ lưới (Grid cards) */}
      <ScoringCriteriaGridMode
        canCreate={canCreate}
        canDeactivate={canDeactivate}
        canDelete={canDelete}
        canManage={canManage}
        isDeleteVersionPending={isDeleteVersionPending}
        isStatusChangePending={isStatusChangePending}
        onCloneVersion={onCloneVersion}
        onCopyRuleSet={onCopyRuleSet}
        onDeleteVersion={onDeleteVersion}
        onManage={onManage}
        onRequestStatusChange={onRequestStatusChange}
        ruleSets={ruleSets}
        viewMode={viewMode}
      />

      {/* Chế độ danh sách chuẩn Google Drive */}
      {viewMode === 'list' && (
        <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex">
          <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
            <table className="w-full min-w-[920px] table-fixed border-collapse text-left text-sm">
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
                  <th scope="col" className="w-[23%] px-4 py-2.5 font-semibold">
                    Ngành &amp; Khoa
                  </th>
                  <th scope="col" className="w-[18%] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('kind')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Loại tiêu chí</span>
                      {renderSortIndicator('kind', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[11%] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('cohort')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Khóa</span>
                      {renderSortIndicator('cohort', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[212px] px-4 py-2.5 text-right font-semibold">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody className="w-full">
                {ruleSets.map((ruleSet) => {
                  const latestVersion = ruleSet.latestVersion;
                  const status = getRuleSetCardStatus(ruleSet);
                  const statusText = ruleSetStatusLabel(status);
                  const kindLabel = ruleSet.templateKind
                    ? RULE_SET_KIND_LABELS[ruleSet.templateKind]
                    : 'Chưa phân loại';
                  const isMenuOpen = openMenuId === ruleSet.id;
                  const isRowHovered = hoveredRowId === ruleSet.id;
                  const isSuppressed = suppressedRowId === ruleSet.id;
                  const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

                  return (
                    <tr
                      key={`${ruleSet.id}-${latestVersion?.id ?? 'default'}`}
                      tabIndex={0}
                      onMouseEnter={() => {
                        setHoveredRowId(ruleSet.id);
                        if (suppressedRowId === ruleSet.id) {
                          setSuppressedRowId(null);
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredRowId((prev) => (prev === ruleSet.id ? null : prev));
                        setSuppressedRowId((prev) => (prev === ruleSet.id ? null : prev));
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
                        onManage(ruleSet.id, latestVersion?.id);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          const target = event.target as HTMLElement;
                          if (
                            target.closest(
                              'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                            )
                          ) {
                            return;
                          }
                          onManage(ruleSet.id, latestVersion?.id);
                        }
                      }}
                      className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="pt-1.5">
                            <SimpleTooltip content={statusText}>
                              <span
                                className={`block size-2 shrink-0 rounded-full ${ruleSetStatusDotClass(status)}`}
                                aria-label={statusText}
                              />
                            </SimpleTooltip>
                          </div>
                          <div className="min-w-0 flex-1">
                            <SimpleTooltip side="top" align="start" content={ruleSet.name}>
                              <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                                {ruleSet.name}
                              </div>
                            </SimpleTooltip>
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {nonEmptyText(
                                ruleSet.description,
                                `Phiên bản v${latestVersion?.versionNumber ?? 1}`,
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {nonEmptyText(ruleSet.majorName, 'Tất cả ngành')}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {nonEmptyText(ruleSet.managingDepartment, 'Khoa Công nghệ thông tin')}
                        </div>
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {kindLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {statusText}
                        </div>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {nonEmptyText(ruleSet.entryCohortCode, '—')}
                        </span>
                        <span className="ml-1.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                          - v{latestVersion?.versionNumber ?? 1}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end pr-1">
                          <RuleSetRowActions
                            canCreate={canCreate}
                            canDeactivate={canDeactivate}
                            canDelete={canDelete}
                            canManage={canManage}
                            isActionsVisible={isActionsVisible}
                            isDeleteVersionPending={isDeleteVersionPending}
                            isStatusChangePending={isStatusChangePending}
                            onCloneVersion={onCloneVersion}
                            onCopyRuleSet={onCopyRuleSet}
                            onDeleteVersion={onDeleteVersion}
                            onManage={onManage}
                            onOpenChange={(open) => {
                              if (open) {
                                setOpenMenuId(ruleSet.id);
                                setSuppressedRowId(null);
                              } else {
                                setOpenMenuId(null);
                                setSuppressedRowId(ruleSet.id);
                              }
                            }}
                            onRequestStatusChange={onRequestStatusChange}
                            ruleSet={ruleSet}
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
      )}

      {pagination && pagination.total > 0 && (
        <div className="mt-2 shrink-0 pt-1">
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            hasPreviousPage={pagination.hasPreviousPage}
            hasNextPage={pagination.hasNextPage}
            onPageChange={onPageChange}
            pageSize={visiblePageSize}
            pageSizeOptions={pagination.total > 5 ? [5, 10] : [5]}
            onPageSizeChange={onPageSizeChange}
            itemLabel="bộ tiêu chí"
            variant="default"
          />
        </div>
      )}
    </div>
  );
}
