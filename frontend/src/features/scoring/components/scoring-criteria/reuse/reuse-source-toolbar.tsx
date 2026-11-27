'use client';

import { BookOpenCheck, Layers, LoaderCircle, RotateCcw, Search } from 'lucide-react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import type {
  ReusableSourceKind,
  ReusableSourceSummary,
} from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

export type ReuseSourceSortField = 'name' | 'kind' | 'cohort' | 'count';

export const REUSE_TEMPLATE_KIND_LABELS: Record<string, string> = {
  ADMISSION: 'Tuyển đầu vào',
  COMPLETION: 'Hoàn thành chương trình',
  PROMOTION: 'Xét lên lớp',
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
};

export function formatReuseScopeLabel(source: ReusableSourceSummary): string {
  if (source.publicationScope === 'SCHOOL_WIDE') {
    return 'Toàn trường';
  }
  if (source.publicationScope === 'DEPARTMENT') {
    if (source.managingDepartment) {
      return source.managingDepartment;
    }
    return source.facultyCode ? `Khoa ${source.facultyCode}` : 'Cấp khoa';
  }
  if (source.publicationScope === 'SECTOR') {
    if (source.majorName) {
      return source.majorName;
    }
    return source.majorCode ? `Ngành ${source.majorCode}` : 'Cấp ngành';
  }
  return '';
}

export function formatReuseSourceSubtitle(source: ReusableSourceSummary): string {
  const scopeLabel = formatReuseScopeLabel(source);
  if (source.kind === 'SYSTEM') {
    const originLabel = source.sourceOrigin === 'SYSTEM_RULE_SET' ? 'Mẫu hệ thống' : 'Thư viện mẫu';
    return [originLabel, scopeLabel].filter(Boolean).join(' · ');
  }
  const unit = source.majorName || source.managingDepartment || '';
  const parts = [unit, scopeLabel].filter(
    (value, index, list): value is string => Boolean(value) && list.indexOf(value) === index,
  );
  return parts.length > 0 ? parts.join(' · ') : 'Bộ tiêu chí khác';
}

const KIND_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'ADMISSION', name: 'Tuyển đầu vào' },
  { code: 'PROMOTION', name: 'Xét lên lớp' },
  { code: 'COMPLETION', name: 'Hoàn thành chương trình' },
];

interface ReuseSourceToolbarProps {
  isFetching: boolean;
  isFilterActive: boolean;
  kindFilter: string;
  onKindFilterChange: (kind: string) => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSourceKindChange: (kind: ReusableSourceKind) => void;
  onViewModeChange: (mode: ViewMode) => void;
  ruleSetTotal?: number;
  search: string;
  sourceKind: ReusableSourceKind;
  systemTotal?: number;
  viewMode: ViewMode;
}

export function ReuseSourceToolbar({
  isFetching,
  isFilterActive,
  kindFilter,
  onKindFilterChange,
  onResetFilters,
  onSearchChange,
  onSourceKindChange,
  onViewModeChange,
  ruleSetTotal,
  search,
  sourceKind,
  systemTotal,
  viewMode,
}: ReuseSourceToolbarProps) {
  const tabs: ReadonlyArray<{
    count?: number;
    icon: typeof BookOpenCheck;
    kind: ReusableSourceKind;
    label: string;
  }> = [
    { count: systemTotal, icon: BookOpenCheck, kind: 'SYSTEM', label: 'Thư viện mẫu' },
    { count: ruleSetTotal, icon: Layers, kind: 'RULE_SET', label: 'Bộ tiêu chí khác' },
  ];

  return (
    <section aria-label="Bộ lọc nguồn dùng lại" className="flex flex-col gap-2.5 sm:gap-3">
      {/* Hàng 1: Tabs nguồn + Xóa bộ lọc & ViewModeSwitch đồng bộ /dashboard/scoring */}
      <div className="flex items-center justify-between gap-2 sm:flex-wrap sm:gap-2.5">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto sm:flex-initial sm:flex-wrap sm:overflow-visible">
          <div
            role="tablist"
            aria-label="Nguồn tiêu chí"
            className="border-line/75 bg-surface-2 inline-flex shrink-0 items-center rounded-full border p-0.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = sourceKind === tab.kind;
              return (
                <button
                  key={tab.kind}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSourceKindChange(tab.kind)}
                  className={cn(
                    'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:px-3.5',
                    isActive
                      ? 'bg-drive-surface text-accent font-semibold shadow-2xs'
                      : 'text-fg-muted hover:text-fg font-medium',
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined ? (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                        isActive ? 'bg-accent-soft text-accent' : 'text-fg-subtle',
                      )}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {isFilterActive ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 hidden shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:inline-flex"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </button>
          ) : null}
        </div>

        <ViewModeSwitch
          value={viewMode}
          onChange={onViewModeChange}
          label="Chế độ hiển thị danh sách dùng lại"
          className="hidden sm:inline-flex"
        />
      </div>

      {/* Hàng 2: Thanh tìm kiếm pill + DriveFilterDropdown đồng bộ ScoringCriteriaFilterBar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
        <div className="relative w-full min-w-0 sm:max-w-xs sm:min-w-[240px] sm:flex-1 md:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm theo tên bộ tiêu chí..."
            aria-label="Tìm kiếm bộ tiêu chí khả dụng"
            className="focus:border-accent focus:ring-accent/20 h-9 w-full rounded-full border border-slate-300/80 bg-white pr-8 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:h-8.5 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
          {isFetching ? (
            <LoaderCircle
              aria-hidden="true"
              className="text-accent pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 animate-spin"
            />
          ) : null}
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto sm:contents">
          <DriveFilterDropdown
            label="Loại tiêu chí"
            allLabel="Tất cả loại bộ tiêu chí"
            value={kindFilter}
            options={KIND_FILTER_OPTIONS}
            onSelect={onKindFilterChange}
          />

          {isFilterActive ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:hidden"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Xóa lọc</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
