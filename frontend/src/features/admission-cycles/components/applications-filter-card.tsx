'use client';

import { FileCheck, RotateCcw, Search, Users, X } from 'lucide-react';
import React from 'react';

export type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | 'criterionAttr' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ApplicationsFilterCardProps {
  activeCycleTab?: 'APPLICATIONS' | 'CRITERIA_APPRAISAL';
  appListTab?: 'PENDING' | 'DECIDED';
  pendingCount?: number;
  decidedCount?: number;
  onActiveCycleTabChange?: (tab: 'APPLICATIONS' | 'CRITERIA_APPRAISAL') => void;
  onAppListTabChange?: (tab: 'PENDING' | 'DECIDED') => void;

  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;

  methodFilter?: string;
  onMethodChange?: (method: string) => void;
  showMethodFilter?: boolean;

  sortDimension: SortDimension;
  onSelectSortDimension: (dimension: SortDimension) => void;

  criteria?: CriterionFilterItem[];
  isCriteriaLoading?: boolean;
  criterionFilterCode?: string;
  onCriterionFilterCodeChange?: (code: string) => void;
  onClearCriterionSelection?: () => void;

  isFilterActive: boolean;
  onResetFilters: () => void;
  activeFilterCount?: number;

  criterionScopeNotice?: string;
  className?: string;
}

export function ApplicationsFilterCard({
  activeCycleTab = 'APPLICATIONS',
  appListTab = 'PENDING',
  pendingCount,
  decidedCount,
  onActiveCycleTabChange,
  onAppListTabChange,
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Tìm theo MSSV, họ tên sinh viên...',
  methodFilter = 'ALL',
  onMethodChange,
  showMethodFilter = true,
  onSelectSortDimension,
  criteria = [],
  isCriteriaLoading = false,
  criterionFilterCode = 'ALL',
  onCriterionFilterCodeChange,
  onClearCriterionSelection,
  isFilterActive,
  onResetFilters,
  className = '',
}: ApplicationsFilterCardProps) {
  const hasTabs = Boolean(onActiveCycleTabChange);
  const activeCriterion =
    criterionFilterCode !== 'ALL' ? criteria.find((c) => c.code === criterionFilterCode) : null;

  return (
    <section
      aria-label="Bộ lọc hồ sơ xét tuyển"
      className={`rounded-xl border border-slate-200/80 bg-white p-3 shadow-xs ${className}`}
    >
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Tabs trạng thái Chờ duyệt / Đã duyệt */}
        {hasTabs && (
          <div className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg bg-slate-100 p-1 lg:self-auto">
            {/* Tab 1: Chờ duyệt */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('PENDING');
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="size-3.5 text-slate-500" aria-hidden="true" />
              <span>Chờ duyệt</span>
              <span
                className={`py-0.2 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                    ? 'bg-accent/10 text-accent'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {pendingCount ?? 0}
              </span>
            </button>

            {/* Tab 2: Đã duyệt */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('DECIDED');
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileCheck className="size-3.5 text-slate-500" aria-hidden="true" />
              <span>Đã duyệt</span>
              <span
                className={`py-0.2 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                    ? 'bg-accent/10 text-accent'
                    : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {decidedCount ?? 0}
              </span>
            </button>
          </div>
        )}

        {/* Right: Controls & Filters */}
        {(!hasTabs || activeCycleTab === 'APPLICATIONS') && (
          <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
            {/* Search Input */}
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Tìm kiếm hồ sơ sinh viên"
                className="focus:border-accent h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/60 pr-3 pl-8 text-xs text-slate-900 transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Criteria Dropdown */}
            {(criteria.length > 0 || isCriteriaLoading) && (
              <div className="w-full shrink-0 sm:w-44">
                <select
                  value={criterionFilterCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    if (code === 'ALL') {
                      onClearCriterionSelection?.();
                      onSelectSortDimension(null);
                    } else {
                      onSelectSortDimension('criterion');
                      onCriterionFilterCodeChange?.(code);
                    }
                  }}
                  aria-label="Lọc theo tiêu chí xét duyệt"
                  className={`h-8.5 w-full cursor-pointer rounded-lg border px-2.5 text-xs transition-colors outline-none ${
                    criterionFilterCode !== 'ALL'
                      ? 'border-accent bg-accent/5 text-accent font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <option value="ALL">
                    {isCriteriaLoading ? 'Đang tải tiêu chí...' : 'Tất cả tiêu chí'}
                  </option>
                  {criteria.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} {c.isMandatory ? '(*)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Method Select */}
            {showMethodFilter && (
              <div className="w-full shrink-0 sm:w-36">
                <select
                  value={methodFilter}
                  onChange={(e) => onMethodChange?.(e.target.value)}
                  aria-label="Lọc theo hình thức nộp"
                  className="h-8.5 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 transition-colors outline-none hover:border-slate-300"
                >
                  <option value="ALL">Tất cả hình thức</option>
                  <option value="ONLINE">Trực tuyến</option>
                  <option value="PAPER">Nộp giấy</option>
                </select>
              </div>
            )}

            {/* Reset Filters Button */}
            {isFilterActive && (
              <button
                type="button"
                onClick={onResetFilters}
                title="Xóa tất cả bộ lọc"
                className="inline-flex h-8.5 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-rose-600"
              >
                <RotateCcw className="size-3 text-slate-400" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Active Filter Chip (when a specific criterion is selected) */}
      {activeCriterion && (
        <div className="mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2 text-xs">
          <span className="text-[11px] text-slate-400">Đang lọc tiêu chí:</span>
          <span className="bg-accent/10 text-accent inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
            <span>{activeCriterion.name}</span>
            {activeCriterion.isMandatory && <span className="text-rose-500">*</span>}
            <button
              type="button"
              onClick={() => {
                onClearCriterionSelection?.();
                onSelectSortDimension(null);
              }}
              title="Bỏ lọc tiêu chí này"
              aria-label="Bỏ lọc tiêu chí này"
              className="hover:text-danger text-accent/70 ml-0.5 cursor-pointer"
            >
              <X className="size-3" />
            </button>
          </span>
        </div>
      )}
    </section>
  );
}
