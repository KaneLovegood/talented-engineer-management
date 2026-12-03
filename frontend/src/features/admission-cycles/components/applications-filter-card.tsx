'use client';

import { Mail, RotateCcw, Search, X } from 'lucide-react';
import React, { useMemo } from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { cn } from '@/lib/utils';

export type SortDimension =
  'name' | 'score' | 'submittedAt' | 'status' | 'criterion' | 'criterionAttr' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface ApplicationsFilterCardProps {
  isCycleEnded?: boolean;
  activeCycleTab?: 'APPLICATIONS' | 'CRITERIA_APPRAISAL';
  appListTab?: AppListTab;
  allCount?: number;
  pendingCount?: number;
  decidedCount?: number;
  unsubmittedCount?: number;
  onActiveCycleTabChange?: (tab: 'APPLICATIONS' | 'CRITERIA_APPRAISAL') => void;
  onAppListTabChange?: (tab: AppListTab) => void;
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
  actions?: React.ReactNode;
  className?: string;
}

export interface ApplicationsStatusTabsBarProps {
  activeCycleTab?: 'APPLICATIONS' | 'CRITERIA_APPRAISAL';
  allCount?: number;
  appListTab?: AppListTab;
  criterionFilterCode?: string;
  criteria?: CriterionFilterItem[];
  decidedCount?: number;
  isCriteriaLoading?: boolean;
  isCycleEnded?: boolean;
  onActiveCycleTabChange?: (tab: 'APPLICATIONS' | 'CRITERIA_APPRAISAL') => void;
  onAppListTabChange?: (tab: AppListTab) => void;
  onClearCriterionSelection?: () => void;
  pendingCount?: number;
  unsubmittedCount?: number;
}

const METHOD_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'ONLINE', name: 'Trực tuyến' },
  { code: 'PAPER', name: 'Nộp giấy' },
];

/**
 * Gmail-style attached status tabs bar sitting flush on the top edge of the applications table
 * (`Tất cả` | `Chưa duyệt` | `Đã duyệt` [| `Chưa nộp`]) with an active criterion scope indicator on the right.
 */
export function ApplicationsStatusTabsBar({
  activeCycleTab = 'APPLICATIONS',
  allCount,
  appListTab = 'ALL',
  criteria = [],
  criterionFilterCode = 'ALL',
  decidedCount,
  isCriteriaLoading = false,
  isCycleEnded = false,
  onActiveCycleTabChange,
  onAppListTabChange,
  onClearCriterionSelection,
  pendingCount,
  unsubmittedCount,
}: ApplicationsStatusTabsBarProps) {
  const isAllTabSelected = activeCycleTab === 'APPLICATIONS' && appListTab === 'ALL';
  const isPendingTabSelected = activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING';
  const isDecidedTabSelected = activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED';
  const isUnsubmittedTabSelected =
    activeCycleTab === 'APPLICATIONS' && appListTab === 'UNSUBMITTED';
  const showUnsubmittedTab =
    typeof unsubmittedCount === 'number' && (unsubmittedCount > 0 || appListTab === 'UNSUBMITTED');

  const activeCriterion =
    criterionFilterCode !== 'ALL'
      ? (criteria.find((item) => item.code === criterionFilterCode) ?? null)
      : null;

  const tabs = [
    {
      count: allCount ?? 0,
      dotClass: null as string | null,
      isSelected: isAllTabSelected,
      key: 'ALL' as const,
      label: 'Tất cả',
    },
    {
      count: pendingCount ?? 0,
      dotClass: isCycleEnded ? 'bg-rose-500' : 'bg-amber-500',
      isSelected: isPendingTabSelected,
      key: 'PENDING' as const,
      label: isCycleEnded ? 'Không đạt' : 'Chưa duyệt',
    },
    {
      count: decidedCount ?? 0,
      dotClass: 'bg-emerald-500',
      isSelected: isDecidedTabSelected,
      key: 'DECIDED' as const,
      label: isCycleEnded ? 'Đạt' : 'Đã duyệt',
    },
    ...(showUnsubmittedTab
      ? [
          {
            count: unsubmittedCount ?? 0,
            dotClass: 'bg-slate-400 dark:bg-neutral-500',
            isSelected: isUnsubmittedTabSelected,
            key: 'UNSUBMITTED' as const,
            label: 'Chưa nộp',
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-200/80 dark:border-neutral-800">
      <div
        role="tablist"
        aria-label="Trạng thái duyệt hồ sơ"
        className="no-scrollbar flex items-center gap-1 overflow-x-auto"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={tab.isSelected}
            onClick={() => {
              onActiveCycleTabChange?.('APPLICATIONS');
              onAppListTabChange?.(tab.key);
            }}
            className={cn(
              'focus-visible:outline-accent relative inline-flex shrink-0 cursor-pointer items-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors after:pointer-events-none after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 sm:text-sm',
              tab.isSelected
                ? 'text-accent after:bg-accent dark:text-blue-300 dark:after:bg-blue-400'
                : 'text-slate-600 after:bg-transparent hover:text-slate-900 dark:text-neutral-400 dark:hover:text-neutral-100',
            )}
          >
            {tab.dotClass && (
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', tab.dotClass)}
              />
            )}
            <span>{tab.label}</span>
            <span
              className={cn(
                'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums transition-colors',
                tab.isSelected
                  ? 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200'
                  : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300',
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {activeCycleTab === 'APPLICATIONS' && (
        <div className="hidden items-center gap-2 py-1.5 text-xs text-slate-500 sm:flex dark:text-neutral-400">
          {isCriteriaLoading ? (
            <span>Đang tải tiêu chí...</span>
          ) : activeCriterion ? (
            <span className="inline-flex items-center gap-1.5">
              <span>Đang lọc tiêu chí:</span>
              <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center gap-1 rounded-full py-0.5 pr-1.5 pl-2.5 font-semibold dark:bg-blue-950/70 dark:text-blue-200">
                <span className="max-w-[220px] truncate">
                  {activeCriterion.name}
                  {activeCriterion.isMandatory ? ' *' : ''}
                </span>
                {onClearCriterionSelection && (
                  <button
                    type="button"
                    aria-label="Xóa lọc tiêu chí"
                    onClick={onClearCriterionSelection}
                    className="hover:bg-accent/20 inline-flex size-4 cursor-pointer items-center justify-center rounded-full transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </span>
            </span>
          ) : (
            <span>Đang xem: Tất cả tiêu chí</span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Single-row Google Drive top command bar (G4):
 * Tonal search pill + Method dropdown + Criteria dropdown on the left; Remind / Reset / Primary CTA on the right.
 */
export function ApplicationsFilterCard({
  isCycleEnded = false,
  activeCycleTab = 'APPLICATIONS',
  appListTab = 'ALL',
  unsubmittedCount,
  onOpenRemindAll,
  onActiveCycleTabChange,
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
  actions,
  className = '',
}: ApplicationsFilterCardProps) {
  const hasTabs = Boolean(onActiveCycleTabChange);

  const criterionOptions = useMemo<DriveFilterOption[]>(
    () =>
      criteria.map((criterion) => ({
        code: criterion.code,
        name: criterion.isMandatory ? `${criterion.name} *` : criterion.name,
      })),
    [criteria],
  );

  const selectedCriterionOption = criterionOptions.find((opt) => opt.code === criterionFilterCode);
  const showCriteriaDropdown = criteria.length > 0 || isCriteriaLoading;
  const showRemindAll =
    activeCycleTab === 'APPLICATIONS' &&
    !isCycleEnded &&
    (appListTab === 'ALL' || appListTab === 'PENDING' || appListTab === 'UNSUBMITTED') &&
    typeof unsubmittedCount === 'number' &&
    unsubmittedCount > 0 &&
    Boolean(onOpenRemindAll);

  if (hasTabs && activeCycleTab !== 'APPLICATIONS') {
    return actions ? <div className={cn('flex justify-end', className)}>{actions}</div> : null;
  }

  const hasRightActions = Boolean(showRemindAll || actions);
  const hasFiltersRow = showMethodFilter || showCriteriaDropdown || isFilterActive;

  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5',
        className,
      )}
    >
      {/* Google Drive Tonal Search Pill (Mobile Row 1 Left | Desktop inline) */}
      <div
        className={cn(
          'relative row-start-1 min-w-0 sm:max-w-md sm:min-w-[200px] sm:flex-1',
          hasRightActions ? 'col-start-1' : 'col-span-2',
        )}
      >
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500 dark:text-neutral-400"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Tìm kiếm hồ sơ sinh viên"
          className="bg-drive-card/85 focus:border-accent focus:ring-accent/20 h-9 w-full rounded-full border border-transparent pr-3.5 pl-9.5 text-xs text-slate-900 transition-all outline-none placeholder:text-slate-500 focus:bg-white focus:shadow-xs focus:ring-2 sm:pr-4 sm:text-sm dark:bg-neutral-800/80 dark:text-neutral-100 dark:placeholder:text-neutral-400 dark:focus:bg-neutral-900"
        />
      </div>

      {/* Mobile Row 2 (single horizontal swipeable chips strip) | Desktop inline via sm:contents */}
      {hasFiltersRow && (
        <div className="no-scrollbar col-span-2 row-start-2 flex min-w-0 items-center gap-2 overflow-x-auto sm:contents">
          {/* Method Filter Chip Dropdown */}
          {showMethodFilter && (
            <DriveFilterDropdown
              label="Hình thức nộp"
              allLabel="Tất cả hình thức"
              value={methodFilter}
              options={METHOD_FILTER_OPTIONS}
              onSelect={(val) => onMethodChange?.(val)}
              className="h-9"
            />
          )}

          {/* Criterion Filter Chip Dropdown */}
          {showCriteriaDropdown && (
            <DriveFilterDropdown
              label={isCriteriaLoading && criteria.length === 0 ? 'Tiêu chí...' : 'Tiêu chí'}
              allLabel="Tất cả tiêu chí"
              value={criterionFilterCode}
              displayValue={selectedCriterionOption?.name}
              options={criterionOptions}
              onSelect={(val) => {
                if (val === 'ALL') {
                  onClearCriterionSelection?.();
                  onSelectSortDimension(null);
                  return;
                }
                onSelectSortDimension('criterion');
                onCriterionFilterCodeChange?.(val);
              }}
              className="h-9"
            />
          )}

          {isFilterActive && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-accent hover:bg-accent-soft/60 inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span className="sm:hidden">Xóa lọc</span>
              <span className="hidden sm:inline">Xóa bộ lọc</span>
            </button>
          )}
        </div>
      )}

      {/* Mobile Row 1 Right | Desktop Right */}
      {hasRightActions && (
        <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1.5 sm:ml-auto sm:flex-wrap sm:gap-2">
          {showRemindAll && onOpenRemindAll && (
            <button
              type="button"
              onClick={onOpenRemindAll}
              title="Nhắc nhở tất cả"
              aria-label="Nhắc nhở tất cả"
              className="bg-drive-blue-container text-drive-blue inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 sm:px-3.5"
            >
              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Nhắc</span>
              <span className="hidden sm:inline">Nhắc nhở tất cả</span>
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  );
}
