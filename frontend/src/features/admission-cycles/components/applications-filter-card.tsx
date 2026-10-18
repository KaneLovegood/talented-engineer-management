'use client';

import { Award, Check, FileCheck, RotateCcw, Search, Users } from 'lucide-react';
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
  sortDimension,
  onSelectSortDimension,
  criteria = [],
  isCriteriaLoading = false,
  criterionFilterCode = 'ALL',
  onCriterionFilterCodeChange,
  onClearCriterionSelection,
  isFilterActive,
  onResetFilters,
  activeFilterCount,
  criterionScopeNotice = 'Lọc theo tiêu chí thực hiện ở máy chủ trên toàn bộ đợt.',
  className = '',
}: ApplicationsFilterCardProps) {
  const hasTabs = Boolean(onActiveCycleTabChange);

  return (
    <section
      className={`rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:p-4 ${className}`}
    >
      {hasTabs && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Tab 1: Chờ duyệt */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('PENDING');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Users className="size-3.5" aria-hidden="true" />
              <span>Chờ duyệt</span>
              <span
                className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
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
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <FileCheck className="size-3.5" aria-hidden="true" />
              <span>Đã duyệt</span>
              <span
                className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {decidedCount ?? 0}
              </span>
            </button>

            {/* Tab 3: Duyệt theo tiêu chí */}
            <button
              type="button"
              onClick={() => {
                onActiveCycleTabChange?.('CRITERIA_APPRAISAL');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                activeCycleTab === 'CRITERIA_APPRAISAL'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Award className="size-3.5" aria-hidden="true" />
              <span>Duyệt theo tiêu chí</span>
            </button>
          </div>

          {isFilterActive && activeCycleTab === 'APPLICATIONS' && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>
      )}

      {(!hasTabs || activeCycleTab === 'APPLICATIONS') && (
        <div className={`space-y-3 ${hasTabs ? 'border-t border-slate-100 pt-2.5' : ''}`}>
          {/* Row 2: Tìm kiếm + Hình thức nộp */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Search Input */}
            <div className="relative w-full flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Tìm kiếm hồ sơ sinh viên"
                className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Method Select */}
            {showMethodFilter && (
              <div className="w-full shrink-0 sm:w-48">
                <select
                  value={methodFilter}
                  onChange={(e) => onMethodChange?.(e.target.value)}
                  aria-label="Lọc theo hình thức nộp"
                  className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                >
                  <option value="ALL">Tất cả hình thức</option>
                  <option value="ONLINE">Trực tuyến</option>
                  <option value="PAPER">Nộp giấy</option>
                </select>
              </div>
            )}
          </div>

          {/* Row 3: Thanh ngang chọn tiêu chí xét duyệt */}
          {(criteria.length > 0 || isCriteriaLoading) && (
            <div className="border-t border-slate-100 pt-2.5">
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 text-xs sm:flex-wrap">
                <span className="mr-1 shrink-0 text-xs font-semibold text-slate-500">
                  Tiêu chí:
                </span>

                {/* Nút Tất cả */}
                <button
                  type="button"
                  onClick={() => {
                    onClearCriterionSelection?.();
                    onSelectSortDimension(null);
                  }}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                    criterionFilterCode === 'ALL'
                      ? 'border-accent bg-accent text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {criterionFilterCode === 'ALL' && (
                    <Check className="size-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>Tất cả</span>
                </button>

                {/* Danh sách tiêu chí */}
                {criteria.map((criterion) => {
                  const isActive = criterionFilterCode === criterion.code;
                  return (
                    <button
                      key={criterion.code}
                      type="button"
                      title={criterion.name}
                      onClick={() => {
                        if (isActive) {
                          onClearCriterionSelection?.();
                          onSelectSortDimension(null);
                        } else {
                          onSelectSortDimension('criterion');
                          onCriterionFilterCodeChange?.(criterion.code);
                        }
                      }}
                      className={`inline-flex h-8 max-w-[280px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                        isActive
                          ? 'border-accent bg-accent text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                      <span className="truncate">{criterion.name}</span>
                      {criterion.isMandatory && (
                        <span className={isActive ? 'text-white' : 'text-rose-500'}>*</span>
                      )}
                    </button>
                  );
                })}

                {isCriteriaLoading && (
                  <span className="text-xs text-slate-400">Đang tải tiêu chí...</span>
                )}
              </div>

              {criterionFilterCode !== 'ALL' && criterionScopeNotice && (
                <p className="mt-1 text-[11px] text-slate-400">{criterionScopeNotice}</p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
