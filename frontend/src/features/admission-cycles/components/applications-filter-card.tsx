'use client';

import { Check, Clock, FileCheck, Mail, RotateCcw, Search, Users } from 'lucide-react';
import React from 'react';

export type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | 'criterionAttr' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ApplicationsFilterCardProps {
  activeCycleTab?: 'APPLICATIONS' | 'CRITERIA_APPRAISAL';
  appListTab?: 'PENDING' | 'DECIDED' | 'UNSUBMITTED';
  pendingCount?: number;
  decidedCount?: number;
  unsubmittedCount?: number;
  onActiveCycleTabChange?: (tab: 'APPLICATIONS' | 'CRITERIA_APPRAISAL') => void;
  onAppListTabChange?: (tab: 'PENDING' | 'DECIDED' | 'UNSUBMITTED') => void;
  onOpenRemindAll?: () => void;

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
  unsubmittedCount,
  onOpenRemindAll,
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

            {/* Tab 3: Chưa nộp */}
            {((typeof unsubmittedCount === 'number' && unsubmittedCount > 0) ||
              appListTab === 'UNSUBMITTED') && (
              <button
                type="button"
                onClick={() => {
                  onActiveCycleTabChange?.('APPLICATIONS');
                  onAppListTabChange?.('UNSUBMITTED');
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  activeCycleTab === 'APPLICATIONS' && appListTab === 'UNSUBMITTED'
                    ? 'bg-accent text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
                title="Sinh viên thuộc danh sách đợt nhưng chưa bấm nộp hồ sơ"
              >
                <Clock className="size-3.5" aria-hidden="true" />
                <span>Chưa nộp</span>
                <span
                  className={`py-0.2 ml-1 rounded-full px-1.5 text-[10px] font-bold ${
                    activeCycleTab === 'APPLICATIONS' && appListTab === 'UNSUBMITTED'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {unsubmittedCount ?? 0}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeCycleTab === 'APPLICATIONS' &&
              appListTab === 'UNSUBMITTED' &&
              typeof unsubmittedCount === 'number' &&
              unsubmittedCount > 0 &&
              onOpenRemindAll && (
                <button
                  type="button"
                  onClick={onOpenRemindAll}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>Nhắc nhở tất cả</span>
                </button>
              )}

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
        </div>
      )}

      {(!hasTabs || activeCycleTab === 'APPLICATIONS') && (
        <div className={`space-y-3 ${hasTabs ? 'border-t border-slate-100 pt-2.5' : ''}`}>
          {/* Row 2: Tìm kiếm + Hình thức nộp */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Search Input */}
            <div className="relative w-full max-w-sm">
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
              <div className="w-full shrink-0 sm:w-44">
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
            </div>
          )}
        </div>
      )}
    </section>
  );
}
