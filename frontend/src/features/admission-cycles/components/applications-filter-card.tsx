'use client';

import { Check, Mail, RotateCcw, Search } from 'lucide-react';
import React from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';

export type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | 'criterionAttr' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ApplicationsFilterCardProps {
  isCycleEnded?: boolean;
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

const METHOD_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'ONLINE', name: 'Trực tuyến' },
  { code: 'PAPER', name: 'Nộp giấy' },
];

export function ApplicationsFilterCard({
  isCycleEnded = false,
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
  sortDimension: _sortDimension,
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
  const isPendingTabSelected = activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING';
  const isDecidedTabSelected = activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED';
  const isUnsubmittedTabSelected =
    activeCycleTab === 'APPLICATIONS' && appListTab === 'UNSUBMITTED';
  const showUnsubmittedTab =
    typeof unsubmittedCount === 'number' && (unsubmittedCount > 0 || appListTab === 'UNSUBMITTED');

  return (
    <div className={`flex flex-col gap-3 pt-1 ${className}`}>
      {/* Hàng 1: Status Filter Chips + Actions chuẩn Google Drive */}
      {hasTabs && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={isPendingTabSelected}
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('PENDING');
              }}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                isPendingTabSelected
                  ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isPendingTabSelected ? 'ring-2 ring-white/60' : ''
                } ${isCycleEnded ? 'bg-rose-500' : 'bg-amber-500'}`}
              />
              <span>{isCycleEnded ? 'Không đạt' : 'Chưa duyệt'}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  isPendingTabSelected
                    ? 'text-accent bg-white/70 dark:bg-neutral-900/60'
                    : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300'
                }`}
              >
                {pendingCount ?? 0}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={isDecidedTabSelected}
              onClick={() => {
                onActiveCycleTabChange?.('APPLICATIONS');
                onAppListTabChange?.('DECIDED');
              }}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                isDecidedTabSelected
                  ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isDecidedTabSelected ? 'ring-2 ring-white/60' : ''
                } bg-emerald-500`}
              />
              <span>{isCycleEnded ? 'Đạt' : 'Đã duyệt'}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  isDecidedTabSelected
                    ? 'text-accent bg-white/70 dark:bg-neutral-900/60'
                    : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300'
                }`}
              >
                {decidedCount ?? 0}
              </span>
            </button>

            {showUnsubmittedTab && (
              <button
                type="button"
                role="tab"
                aria-selected={isUnsubmittedTabSelected}
                onClick={() => {
                  onActiveCycleTabChange?.('APPLICATIONS');
                  onAppListTabChange?.('UNSUBMITTED');
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isUnsubmittedTabSelected
                    ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                }`}
              >
                <span
                  className={`size-2 shrink-0 rounded-full ${
                    isUnsubmittedTabSelected ? 'ring-2 ring-white/60' : ''
                  } bg-slate-400 dark:bg-neutral-500`}
                />
                <span>Chưa nộp</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                    isUnsubmittedTabSelected
                      ? 'text-accent bg-white/70 dark:bg-neutral-900/60'
                      : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300'
                  }`}
                >
                  {unsubmittedCount ?? 0}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCycleTab === 'APPLICATIONS' &&
              !isCycleEnded &&
              (appListTab === 'PENDING' || appListTab === 'UNSUBMITTED') &&
              typeof unsubmittedCount === 'number' &&
              unsubmittedCount > 0 &&
              onOpenRemindAll && (
                <button
                  type="button"
                  onClick={onOpenRemindAll}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>Nhắc nhở tất cả</span>
                </button>
              )}

            {isFilterActive && activeCycleTab === 'APPLICATIONS' && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
              >
                <RotateCcw className="size-3.5" />
                <span>Xóa bộ lọc</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hàng 2: Thanh tìm kiếm + Hình thức nộp + Chip tiêu chí */}
      {(!hasTabs || activeCycleTab === 'APPLICATIONS') && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Pill */}
            <div className="relative min-w-[240px] flex-1 sm:max-w-xs md:max-w-sm">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Tìm kiếm hồ sơ sinh viên"
                className="focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>

            {/* Method Filter Chip Dropdown */}
            {showMethodFilter && (
              <DriveFilterDropdown
                label="Hình thức nộp"
                allLabel="Tất cả hình thức"
                value={methodFilter}
                options={METHOD_FILTER_OPTIONS}
                onSelect={(val) => onMethodChange?.(val)}
              />
            )}
          </div>

          {/* Dải chip tiêu chí xét duyệt */}
          {(criteria.length > 0 || isCriteriaLoading) && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 text-xs sm:flex-wrap">
              <span className="mr-1 shrink-0 text-xs font-semibold text-slate-500 dark:text-neutral-400">
                Tiêu chí:
              </span>

              <button
                type="button"
                onClick={() => {
                  onClearCriterionSelection?.();
                  onSelectSortDimension(null);
                }}
                className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                  criterionFilterCode === 'ALL'
                    ? 'bg-accent-soft text-accent border-accent/40 font-semibold shadow-2xs'
                    : 'border-slate-300/80 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700'
                }`}
              >
                {criterionFilterCode === 'ALL' && (
                  <Check className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Tất cả</span>
              </button>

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
                    className={`inline-flex h-8 max-w-[280px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                      isActive
                        ? 'bg-accent-soft text-accent border-accent/40 font-semibold shadow-2xs'
                        : 'border-slate-300/80 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{criterion.name}</span>
                    {criterion.isMandatory && <span className="text-rose-500">*</span>}
                  </button>
                );
              })}

              {isCriteriaLoading && (
                <span className="text-xs text-slate-400">Đang tải tiêu chí...</span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
