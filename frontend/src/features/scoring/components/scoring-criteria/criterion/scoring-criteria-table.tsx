'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, BookOpenCheck, RotateCcw, Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

import { CriterionRowActions } from './criterion-row-actions';
import { ScoringCriteriaTableGrid } from './scoring-criteria-table-grid';

type CriterionSortField = 'name' | 'evidence' | 'maxScore' | 'weight';

const MANDATORY_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'MANDATORY', name: 'Bắt buộc' },
  { code: 'OPTIONAL', name: 'Không bắt buộc' },
];

const EVIDENCE_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'SINGLE', name: '1 tệp' },
  { code: 'MULTIPLE', name: 'Nhiều tệp' },
];

function renderSortIndicator(
  field: CriterionSortField,
  activeField: CriterionSortField | null,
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

export interface ScoringCriteriaTableProps {
  className?: string;
  criteria: EvaluationCriterion[];
  isBusy?: boolean;
  isEditable?: boolean;
  onEdit: (criterion: EvaluationCriterion) => void;
  onDelete?: (criterionId: string) => void;
  onPreview?: (criterion: EvaluationCriterion) => void;
  onDetail?: (criterion: EvaluationCriterion) => void;
  onComment?: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriteriaTable({
  className,
  criteria,
  isBusy = false,
  isEditable = true,
  onEdit,
  onDelete,
  onPreview,
  onDetail,
  onComment,
}: ScoringCriteriaTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [mandatoryFilter, setMandatoryFilter] = useState<'ALL' | 'MANDATORY' | 'OPTIONAL'>('ALL');
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | 'SINGLE' | 'MULTIPLE'>('ALL');
  const [sortField, setSortField] = useState<CriterionSortField | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_criteria_items', 'list');
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = useState<string | null>(null);

  const filteredCriteria = useMemo(() => {
    const filtered = criteria.filter((criterion) => {
      if (mandatoryFilter === 'MANDATORY' && !criterion.isMandatory) {
        return false;
      }
      if (mandatoryFilter === 'OPTIONAL' && criterion.isMandatory) {
        return false;
      }
      if (evidenceFilter === 'SINGLE' && criterion.allowMultipleEvidence) {
        return false;
      }
      if (evidenceFilter === 'MULTIPLE' && !criterion.allowMultipleEvidence) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = criterion.name.toLowerCase().includes(q);
        const matchDesc = (criterion.description || '').toLowerCase().includes(q);
        if (!matchName && !matchDesc) {
          return false;
        }
      }
      return true;
    });

    if (!sortField) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'evidence') {
        cmp = Number(Boolean(a.allowMultipleEvidence)) - Number(Boolean(b.allowMultipleEvidence));
      } else if (sortField === 'maxScore') {
        cmp = (a.maxScore ?? 0) - (b.maxScore ?? 0);
      } else if (sortField === 'weight') {
        cmp = (a.weight ?? 1) - (b.weight ?? 1);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [criteria, searchQuery, mandatoryFilter, evidenceFilter, sortField, sortDirection]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || mandatoryFilter !== 'ALL' || evidenceFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setMandatoryFilter('ALL');
    setEvidenceFilter('ALL');
  };

  const handleSort = (field: CriterionSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleRowActivate = (criterion: EvaluationCriterion) => {
    if (isEditable) {
      onEdit(criterion);
    } else if (onDetail) {
      onDetail(criterion);
    } else {
      onEdit(criterion);
    }
  };

  return (
    <div className={cn('flex flex-col gap-3.5', className)}>
      {/* Thanh tìm kiếm & bộ lọc đồng bộ chuẩn Google Drive */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:max-w-xs sm:min-w-[220px] sm:flex-1 md:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc mô tả tiêu chí..."
              aria-label="Tìm kiếm tiêu chí"
              className="focus:border-accent focus:ring-accent/20 h-9 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:h-8.5 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            />
          </div>

          <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto sm:flex-wrap sm:overflow-visible">
            <DriveFilterDropdown
              label="Tính chất"
              allLabel="Tất cả bắt buộc"
              value={mandatoryFilter}
              options={MANDATORY_FILTER_OPTIONS}
              onSelect={(val) => setMandatoryFilter(val as typeof mandatoryFilter)}
              className="min-w-0 flex-1 justify-between sm:min-w-[152px] sm:flex-none"
            />
            <DriveFilterDropdown
              label="Minh chứng"
              allLabel="Tất cả minh chứng"
              value={evidenceFilter}
              options={EVIDENCE_FILTER_OPTIONS}
              onSelect={(val) => setEvidenceFilter(val as typeof evidenceFilter)}
              className="min-w-0 flex-1 justify-between sm:min-w-[152px] sm:flex-none"
            />

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                aria-label="Xóa bộ lọc"
                title="Xóa bộ lọc"
                className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Xóa bộ lọc</span>
              </button>
            ) : null}

            {hasActiveFilters ? (
              <span className="ml-auto shrink-0 text-xs font-medium whitespace-nowrap text-slate-500 tabular-nums sm:hidden dark:text-neutral-400">
                {filteredCriteria.length}/{criteria.length}
              </span>
            ) : null}
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          {hasActiveFilters ? (
            <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-neutral-400">
              {filteredCriteria.length} / {criteria.length} tiêu chí
            </span>
          ) : null}
          <ViewModeSwitch
            compact
            value={viewMode}
            onChange={setViewMode}
            label="Chế độ hiển thị danh sách tiêu chí"
          />
        </div>
      </div>

      {filteredCriteria.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-10 dark:border-neutral-700 dark:bg-neutral-900/50">
          <div
            aria-hidden="true"
            className="bg-accent-soft/50 text-accent grid size-12 place-items-center rounded-2xl shadow-2xs"
          >
            <BookOpenCheck className="size-6" />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-900 dark:text-neutral-100">
            Không tìm thấy tiêu chí phù hợp
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
            Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ tiêu chí.
          </p>
          {hasActiveFilters ? (
            <div className="mt-4">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={resetFilters}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Xóa bộ lọc</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <ScoringCriteriaTableGrid
            criteria={filteredCriteria}
            isBusy={isBusy}
            isEditable={isEditable}
            onComment={onComment}
            onDelete={onDelete}
            onDetail={onDetail}
            onEdit={onEdit}
            onPreview={onPreview}
            viewMode={viewMode}
          />

          {viewMode === 'list' ? (
            <div className="hidden overflow-x-auto rounded-t-2xl sm:block">
              <table className="w-full min-w-[900px] table-fixed border-collapse text-left text-sm">
                <thead className="table-header-brand border-b text-xs font-semibold select-none sm:text-sm">
                  <tr>
                    <th scope="col" className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('name')}
                        className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                      >
                        <span>Tên tiêu chí</span>
                        {renderSortIndicator('name', sortField, sortDirection)}
                      </button>
                    </th>
                    <th scope="col" className="w-[144px] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('evidence')}
                        className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                      >
                        <span>Minh chứng</span>
                        {renderSortIndicator('evidence', sortField, sortDirection)}
                      </button>
                    </th>
                    <th scope="col" className="w-[144px] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('maxScore')}
                        className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                      >
                        <span>Điểm tối đa</span>
                        {renderSortIndicator('maxScore', sortField, sortDirection)}
                      </button>
                    </th>
                    <th scope="col" className="w-[124px] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSort('weight')}
                        className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                      >
                        <span>Trọng số</span>
                        {renderSortIndicator('weight', sortField, sortDirection)}
                      </button>
                    </th>
                    <th scope="col" className="w-[244px] px-4 py-2.5 text-right font-semibold">
                      Thao tác
                    </th>
                  </tr>
                </thead>

                <tbody className="w-full">
                  {filteredCriteria.map((criterion) => {
                    const isMandatory = Boolean(criterion.isMandatory);
                    const statusLabel = isMandatory ? 'Bắt buộc' : 'Không bắt buộc';
                    const evidenceLabel = criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp';
                    const isMenuOpen = openMenuId === criterion.id;
                    const isRowHovered = hoveredRowId === criterion.id;
                    const isSuppressed = suppressedRowId === criterion.id;
                    const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

                    return (
                      <tr
                        key={criterion.id}
                        id={`criterion-row-${criterion.id}`}
                        tabIndex={0}
                        onMouseEnter={() => {
                          setHoveredRowId(criterion.id);
                          if (suppressedRowId === criterion.id) {
                            setSuppressedRowId(null);
                          }
                        }}
                        onMouseLeave={() => {
                          setHoveredRowId((prev) => (prev === criterion.id ? null : prev));
                          setSuppressedRowId((prev) => (prev === criterion.id ? null : prev));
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
                          handleRowActivate(criterion);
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
                            handleRowActivate(criterion);
                          }
                        }}
                        className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-start gap-2.5">
                            <div className="pt-1.5">
                              <SimpleTooltip content={statusLabel}>
                                <span
                                  className={`block size-2 shrink-0 rounded-full ${
                                    isMandatory ? 'bg-rose-500' : 'bg-emerald-500'
                                  }`}
                                  aria-label={statusLabel}
                                />
                              </SimpleTooltip>
                            </div>
                            <div className="min-w-0 flex-1">
                              <SimpleTooltip side="top" align="start" content={criterion.name}>
                                <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                                  {criterion.name}
                                </div>
                              </SimpleTooltip>
                              <div
                                title={criterion.description || undefined}
                                className="truncate text-xs text-slate-500 dark:text-neutral-400"
                              >
                                {criterion.description || statusLabel}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-2.5">
                          <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                            {evidenceLabel}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {statusLabel}
                          </div>
                        </td>

                        <td className="overflow-hidden px-4 py-2.5 whitespace-nowrap">
                          <div className="truncate">
                            <span className="text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                              {criterion.maxScore}
                            </span>
                            <span className="ml-1 text-xs text-slate-500 dark:text-neutral-400">
                              đ
                            </span>
                          </div>
                        </td>

                        <td className="overflow-hidden px-4 py-2.5 whitespace-nowrap">
                          <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                            ×{criterion.weight ?? 1}
                          </div>
                        </td>

                        <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end pr-1">
                            <CriterionRowActions
                              criterion={criterion}
                              isActionsVisible={isActionsVisible}
                              isBusy={isBusy}
                              isEditable={isEditable}
                              onComment={onComment}
                              onDelete={onDelete}
                              onDetail={onDetail}
                              onEdit={onEdit}
                              onOpenChange={(open) => {
                                if (open) {
                                  setOpenMenuId(criterion.id);
                                  setSuppressedRowId(null);
                                } else {
                                  setOpenMenuId(null);
                                  setSuppressedRowId(criterion.id);
                                }
                              }}
                              onPreview={onPreview}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
