'use client';

import { RotateCcw, Search } from 'lucide-react';
import type React from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';

export interface ScoringFilterDropdownConfig {
  allLabel?: string;
  label: string;
  onSelect: (value: string) => void;
  options: DriveFilterOption[];
  value: string;
}

interface ScoringCriteriaFilterBarProps {
  actions?: React.ReactNode;
  filters: ScoringFilterDropdownConfig[];
  isFilterActive: boolean;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  searchAriaLabel?: string;
  searchPlaceholder?: string;
  searchQuery: string;
  topNav?: React.ReactNode;
}

export function ScoringCriteriaFilterBar({
  actions,
  filters,
  isFilterActive,
  onResetFilters,
  onSearchChange,
  searchAriaLabel = 'Tìm kiếm bộ tiêu chí',
  searchPlaceholder = 'Tìm theo tên bộ tiêu chí, mã, ngành, khoa...',
  searchQuery,
  topNav,
}: ScoringCriteriaFilterBarProps) {
  return (
    <section aria-label="Bộ lọc bộ tiêu chí" className="flex flex-col gap-3">
      {/* Hàng 1: Status tabs chuẩn Google Drive + Nút Xóa bộ lọc & Actions cùng hàng */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {topNav}

          {isFilterActive && (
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

        {actions}
      </div>

      {/* Hàng 2: Thanh tìm kiếm pill + Các chip DriveFilterDropdown */}
      <div className="flex flex-wrap items-center gap-2.5">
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
            aria-label={searchAriaLabel}
            className="focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.map((filter) => (
            <DriveFilterDropdown
              key={filter.label}
              label={filter.label}
              allLabel={filter.allLabel}
              value={filter.value}
              options={filter.options}
              onSelect={filter.onSelect}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
