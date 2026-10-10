'use client';

import { ArrowDown, ArrowUp, Check, Filter, RotateCcw, Search, X } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | null;

export interface CriterionFilterItem {
  code: string;
  name: string;
  isMandatory?: boolean;
}

export interface SortDimensionOption {
  dimension: Exclude<SortDimension, null>;
  label: string;
}

export interface ApplicationsFilterCardProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;

  methodFilter?: string;
  onMethodChange?: (method: string) => void;
  showMethodFilter?: boolean;

  sortDimension: SortDimension;
  onSelectSortDimension: (dimension: SortDimension) => void;
  sortDirection: 'asc' | 'desc';
  onSortDirectionChange: (direction: 'asc' | 'desc') => void;

  criteria?: CriterionFilterItem[];
  isCriteriaLoading?: boolean;
  criterionFilterCode?: string;
  onCriterionFilterCodeChange?: (code: string) => void;
  onClearCriterionSelection?: () => void;

  isFilterActive: boolean;
  onResetFilters: () => void;
  activeFilterCount?: number;

  sortDimensions?: SortDimensionOption[];
  criterionScopeNotice?: string;
  className?: string;
}

const DEFAULT_SORT_DIMENSIONS: SortDimensionOption[] = [
  { dimension: 'name', label: 'Tên' },
  { dimension: 'score', label: 'Tổng điểm hệ thống' },
  { dimension: 'criterion', label: 'Từng tiêu chí' },
];

export function ApplicationsFilterCard({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Tìm theo MSSV, họ tên sinh viên...',
  methodFilter = 'ALL',
  onMethodChange,
  showMethodFilter = true,
  sortDimension,
  onSelectSortDimension,
  sortDirection,
  onSortDirectionChange,
  criteria = [],
  isCriteriaLoading = false,
  criterionFilterCode = 'ALL',
  onCriterionFilterCodeChange,
  onClearCriterionSelection,
  isFilterActive,
  onResetFilters,
  activeFilterCount,
  sortDimensions = DEFAULT_SORT_DIMENSIONS,
  criterionScopeNotice = 'Lọc theo tiêu chí thực hiện ở máy chủ trên toàn bộ đợt.',
  className = '',
}: ApplicationsFilterCardProps) {
  const badgeCount = activeFilterCount ?? (sortDimension ? 1 : 0);
  const activeCriterion = criteria.find((c) => c.code === criterionFilterCode);
  const activeCriterionDisplayName = activeCriterion?.name ?? criterionFilterCode;

  return (
    <section
      className={`rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 ${className}`}
    >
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
              <option value="PAPER">Hồ sơ giấy</option>
            </select>
          </div>
        )}

        {/* Nút Lọc: mở menu sắp xếp theo tên / tổng điểm hệ thống tăng-giảm dần và lọc theo từng tiêu chí */}
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            aria-label="Mở menu lọc danh sách chờ duyệt"
            className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
              isFilterActive
                ? 'border-accent/40 bg-accent/5 text-accent'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Filter className="size-3.5" aria-hidden="true" />
            <span>Lọc</span>
            {badgeCount > 0 && (
              <span className="bg-accent grid min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] leading-none font-bold text-white">
                {badgeCount}
              </span>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            className="max-h-[70vh] w-[480px] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain p-4"
          >
            <p className="text-fg-subtle px-1 pb-2 text-[11px] font-semibold tracking-wider uppercase">
              Sắp xếp / lọc theo
            </p>
            <div className="grid grid-cols-3 gap-2 px-1">
              {sortDimensions.map(({ dimension, label }) => {
                const isActive = sortDimension === dimension;
                return (
                  <button
                    key={dimension}
                    type="button"
                    onClick={() => {
                      if (dimension === 'criterion') {
                        onSelectSortDimension('criterion');
                        onSortDirectionChange('asc');
                        if (criterionFilterCode === 'ALL' && criteria.length > 0) {
                          onCriterionFilterCodeChange?.(criteria[0].code);
                        }
                      } else {
                        onSelectSortDimension(dimension);
                      }
                    }}
                    aria-pressed={isActive}
                    className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                      isActive
                        ? 'border-accent bg-accent font-bold text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Cụm tăng/giảm dần 2 nút chia đều */}
            <p className="text-fg-subtle px-1 pt-3 pb-2 text-[11px] font-semibold tracking-wider uppercase">
              Thứ tự
            </p>
            <div className="grid grid-cols-2 gap-2 px-1" role="group" aria-label="Thứ tự sắp xếp">
              {(
                [
                  { value: 'asc', label: 'Tăng dần', Icon: ArrowUp },
                  { value: 'desc', label: 'Giảm dần', Icon: ArrowDown },
                ] as const
              ).map(({ value, label, Icon }) => {
                const isActive = sortDirection === value && Boolean(sortDimension);
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={!sortDimension}
                    onClick={() => onSortDirectionChange(value)}
                    title={
                      sortDimension ? `Sắp xếp ${label.toLowerCase()}` : 'Chọn chiều sắp xếp trước'
                    }
                    aria-pressed={isActive}
                    className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                      isActive
                        ? 'border-accent bg-accent font-bold text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Chọn tiêu chí khi chiều là tiêu chí */}
            {sortDimension === 'criterion' && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-fg-subtle px-1 pb-2 text-[11px] font-semibold tracking-wider uppercase">
                  Tiêu chí
                </p>
                {criteria.length === 0 ? (
                  <p className="px-1 text-xs text-slate-400">
                    {isCriteriaLoading ? 'Đang tải tiêu chí...' : 'Chưa có tiêu chí trong đợt này'}
                  </p>
                ) : (
                  <div className="grid max-h-56 [scrollbar-gutter:stable] grid-cols-2 gap-2 overflow-y-auto overscroll-contain px-1">
                    {criteria.map((criterion) => {
                      const isActive = criterionFilterCode === criterion.code;
                      return (
                        <button
                          key={criterion.code}
                          type="button"
                          title={criterion.name}
                          onClick={() => onCriterionFilterCodeChange?.(criterion.code)}
                          aria-pressed={isActive}
                          className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                            isActive
                              ? 'border-accent bg-accent font-bold text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                          <span className="truncate">
                            {criterion.name}
                            {criterion.isMandatory ? ' *' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {isFilterActive && (
              <>
                <DropdownMenuSeparator />
                <div className="flex items-center gap-2 px-1 pt-1">
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="text-accent hover:bg-accent/5 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>Xóa bộ lọc</span>
                  </button>
                </div>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Chip tiêu chí đang lọc */}
      {criterionFilterCode !== 'ALL' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Đang lọc:</span>
          <span className="bg-accent/10 text-accent inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold">
            {activeCriterionDisplayName}
            <button
              type="button"
              aria-label="Xóa lọc theo tiêu chí"
              onClick={() => {
                onClearCriterionSelection?.();
                onSelectSortDimension(null);
                onSortDirectionChange('asc');
              }}
              className="hover:bg-accent/20 grid size-4 cursor-pointer place-items-center rounded-full"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
          <span className="text-[11px] text-slate-400">{criterionScopeNotice}</span>
        </div>
      )}
    </section>
  );
}
