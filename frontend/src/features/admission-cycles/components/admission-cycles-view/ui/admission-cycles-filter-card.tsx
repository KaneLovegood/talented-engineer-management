'use client';

import { BookOpen, GraduationCap, Layers, RotateCcw, Search } from 'lucide-react';
import React, { type ReactNode, useMemo } from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import {
  type AdmissionCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import {
  getCohortIconConfig,
  getCycleTypeIconConfig,
  getProgramIconConfig,
} from '../lib/admission-cycles-filter-icons';
import { cycleTabs } from '../lib/admission-cycles-view-constants';

interface AdmissionCyclesFilterCardProps {
  vm: AdmissionCyclesViewModel;
  actions?: ReactNode;
}

export function AdmissionCyclesFilterCard({ vm, actions }: AdmissionCyclesFilterCardProps) {
  const {
    cohort,
    cohortOptions,
    handleResetFilters,
    isFilterActive,
    programId,
    programs,
    searchQuery,
    selectedType,
    setFilters,
    tab,
  } = vm;

  const programFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      programs.map((p) => {
        const config = getProgramIconConfig(p.name);
        return {
          code: p.id,
          icon: config.icon,
          iconClassName: config.color,
          name: `${p.name} (${p.code})`,
        };
      }),
    [programs],
  );

  const cohortFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      cohortOptions.map((c) => {
        const config = getCohortIconConfig(c);
        return {
          code: c,
          icon: config.icon,
          iconClassName: config.color,
          name: c,
        };
      }),
    [cohortOptions],
  );

  const typeFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      (Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((typeKey) => {
        const config = getCycleTypeIconConfig(typeKey);
        return {
          code: typeKey,
          icon: config.icon,
          iconClassName: config.color,
          name: REVIEW_CYCLE_TYPE_LABELS[typeKey] || typeKey,
        };
      }),
    [],
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Hàng 1: Status Filter Chips & Actions cùng hàng chuẩn Google Drive */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {cycleTabs.map((statusTab) => {
              const isSelected = tab === statusTab.key;
              return (
                <button
                  key={statusTab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    void setFilters({ tab: statusTab.key });
                  }}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
                  }`}
                >
                  {statusTab.dotColor && (
                    <span
                      className={`size-2 shrink-0 rounded-full ${
                        isSelected ? 'ring-2 ring-white/60' : ''
                      } ${statusTab.dotColor}`}
                    />
                  )}
                  <span>{statusTab.label}</span>
                </button>
              );
            })}
          </div>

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
            value={searchQuery}
            onChange={(event) => void setFilters({ q: event.target.value || null })}
            placeholder="Tìm theo tên đợt, năm học, mã CT..."
            aria-label="Tìm kiếm đợt xét tuyển"
            className="focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-9.5 text-xs text-slate-900 shadow-2xs transition-colors outline-none placeholder:text-slate-400 focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
          />
        </div>

        {/* Các dropdown bộ lọc dạng chip Google Drive */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Lọc Chương trình */}
          <DriveFilterDropdown
            label="Chương trình"
            allLabel="Tất cả chương trình"
            icon={BookOpen}
            value={programId}
            options={programFilterOptions}
            onSelect={(val) => void setFilters({ programId: val })}
          />

          {/* Lọc Khóa */}
          <DriveFilterDropdown
            label="Khóa"
            allLabel="Tất cả khóa"
            icon={GraduationCap}
            value={cohort}
            options={cohortFilterOptions}
            onSelect={(val) => void setFilters({ cohort: val })}
          />

          {/* Lọc Loại đợt */}
          <DriveFilterDropdown
            label="Loại đợt"
            allLabel="Tất cả loại đợt"
            icon={Layers}
            value={selectedType}
            options={typeFilterOptions}
            onSelect={(val) => void setFilters({ type: val })}
          />
        </div>
      </div>
    </div>
  );
}
