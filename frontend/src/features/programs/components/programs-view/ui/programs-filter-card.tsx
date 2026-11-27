'use client';

import { type ReactNode, useMemo } from 'react';

import {
  DriveListToolbarLayout,
  DriveLockedFilterChip,
  DrivePillTabs,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { programTabs } from '../lib/programs-view-constants';
import { DriveFilterDropdown, type DriveFilterOption } from './drive-filter-dropdown';

export function ProgramsFilterCard({
  vm,
  actions,
}: {
  vm: ProgramsViewModel;
  actions?: ReactNode;
}) {
  const {
    academicYearOptions,
    cohort,
    cohortOptions,
    effectiveFacultyFilter,
    effectiveMajorFilter,
    facultiesOptions,
    handleResetFilters,
    isAllScope,
    isFilterActive,
    majorOptions,
    query,
    setFilters,
    setPage,
    tab,
    year,
  } = vm;

  const facultyFilterOptions = useMemo<DriveFilterOption[]>(
    () => facultiesOptions.map((f) => ({ code: f.code, name: f.name })),
    [facultiesOptions],
  );

  const majorFilterOptions = useMemo<DriveFilterOption[]>(
    () => majorOptions.map((m) => ({ code: m.code, name: m.name })),
    [majorOptions],
  );

  const cohortFilterOptions = useMemo<DriveFilterOption[]>(
    () => cohortOptions.map((c) => ({ code: c, name: c })),
    [cohortOptions],
  );

  const yearFilterOptions = useMemo<DriveFilterOption[]>(
    () => academicYearOptions.map((y) => ({ code: y, name: y })),
    [academicYearOptions],
  );

  return (
    <DriveListToolbarLayout
      ariaLabel="Bộ lọc chương trình"
      actions={actions}
      isFilterActive={isFilterActive}
      onResetFilters={handleResetFilters}
      tabs={
        <DrivePillTabs
          ariaLabel="Trạng thái chương trình"
          items={programTabs}
          value={tab}
          onChange={(nextTab) => {
            setPage(1);
            void setFilters({ tab: nextTab });
          }}
        />
      }
      search={
        <DriveSearchInput
          value={query}
          onChange={(val) => void setFilters({ q: val || null })}
          placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
          ariaLabel="Tìm kiếm chương trình"
          className="sm:max-w-none md:max-w-none"
        />
      }
      filters={
        <>
          {/* Lọc Khoa */}
          {isAllScope || facultiesOptions.length > 1 ? (
            <DriveFilterDropdown
              label="Khoa"
              allLabel="Tất cả khoa"
              value={effectiveFacultyFilter}
              options={facultyFilterOptions}
              onSelect={(val) =>
                void setFilters({
                  faculty: val,
                  major: 'ALL',
                })
              }
            />
          ) : (
            <DriveLockedFilterChip>
              {facultiesOptions.find((f) => f.code === effectiveFacultyFilter)?.name ??
                effectiveFacultyFilter}
            </DriveLockedFilterChip>
          )}

          {/* Lọc Ngành */}
          {majorOptions.length > 1 ? (
            <DriveFilterDropdown
              label="Ngành"
              allLabel="Tất cả ngành"
              value={effectiveMajorFilter}
              options={majorFilterOptions}
              onSelect={(val) => void setFilters({ major: val })}
            />
          ) : (
            <DriveLockedFilterChip>{majorOptions[0]?.name ?? 'Tất cả ngành'}</DriveLockedFilterChip>
          )}

          {/* Lọc Khóa */}
          <DriveFilterDropdown
            label="Khóa"
            allLabel="Tất cả khóa"
            value={cohort}
            options={cohortFilterOptions}
            onSelect={(val) => void setFilters({ cohort: val })}
          />

          {/* Lọc Năm học */}
          <DriveFilterDropdown
            label="Năm học"
            allLabel="Tất cả năm học"
            value={year}
            options={yearFilterOptions}
            onSelect={(val) => void setFilters({ year: val })}
          />
        </>
      }
    />
  );
}
