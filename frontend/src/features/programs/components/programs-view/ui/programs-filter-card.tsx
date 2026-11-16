'use client';

import { RotateCcw, Search } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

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
    <div className="flex flex-col gap-3">
      {/* Hàng 1: Status Filter Chips & Actions cùng hàng chuẩn Google Drive */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {programTabs.map((programTab) => {
            const isSelected = tab === programTab.key;
            return (
              <button
                key={programTab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setPage(1);
                  void setFilters({ tab: programTab.key });
                }}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                }`}
              >
                {programTab.dotColor && (
                  <span
                    className={`size-2 shrink-0 rounded-full ${
                      isSelected ? 'ring-2 ring-white/60' : ''
                    } ${programTab.dotColor}`}
                  />
                )}
                <span>{programTab.label}</span>
              </button>
            );
          })}

          {isFilterActive && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-accent hover:text-accent-strong hover:bg-accent-soft/40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
            >
              <RotateCcw className="size-3.5" />
              <span>Xóa bộ lọc</span>
            </button>
          )}
        </div>

        {actions}
      </div>

      {/* Hàng 2: Bộ lọc tìm kiếm & các dropdown bộ lọc chuẩn Google Drive */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Thanh tìm kiếm */}
        <div className="relative min-w-[240px] flex-1 sm:max-w-xs md:max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => void setFilters({ q: event.target.value || null })}
            placeholder="Tìm theo tên, mã, ngành hoặc khoa..."
            aria-label="Tìm kiếm chương trình"
            className="focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          />
        </div>

        {/* Các dropdown bộ lọc dạng chip Google Drive */}
        <div className="flex flex-wrap items-center gap-2">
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
            <div className="inline-flex h-8.5 items-center rounded-lg border border-slate-300/80 bg-white px-3 text-xs font-medium text-slate-700 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              <span className="max-w-[160px] truncate">
                {facultiesOptions.find((f) => f.code === effectiveFacultyFilter)?.name ??
                  effectiveFacultyFilter}
              </span>
            </div>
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
            <div className="inline-flex h-8.5 items-center rounded-lg border border-slate-300/80 bg-white px-3 text-xs font-medium text-slate-700 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              <span className="max-w-[160px] truncate">
                {majorOptions[0]?.name ?? 'Tất cả ngành'}
              </span>
            </div>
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
        </div>
      </div>
    </div>
  );
}
