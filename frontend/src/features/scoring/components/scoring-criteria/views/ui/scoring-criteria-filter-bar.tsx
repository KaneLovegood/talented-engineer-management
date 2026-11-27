'use client';

import type React from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { DriveListToolbarLayout, DriveSearchInput } from '@/components/ui/drive-toolbar';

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
    <DriveListToolbarLayout
      ariaLabel="Bộ lọc bộ tiêu chí"
      actions={actions}
      tabs={topNav}
      isFilterActive={isFilterActive}
      onResetFilters={onResetFilters}
      search={
        <DriveSearchInput
          value={searchQuery}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          ariaLabel={searchAriaLabel}
          className="sm:max-w-none md:max-w-none"
        />
      }
      filters={
        filters.length > 0 ? (
          <>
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
          </>
        ) : undefined
      }
    />
  );
}
