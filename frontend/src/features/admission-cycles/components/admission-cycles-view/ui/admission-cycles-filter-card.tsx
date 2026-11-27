'use client';

import { BookOpen, GraduationCap, Layers } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import {
  DriveListToolbarLayout,
  DrivePillTabs,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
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
    <DriveListToolbarLayout
      ariaLabel="Bộ lọc đợt xét tuyển"
      actions={actions}
      isFilterActive={isFilterActive}
      onResetFilters={handleResetFilters}
      tabs={
        <DrivePillTabs
          ariaLabel="Trạng thái đợt xét tuyển"
          items={cycleTabs}
          value={tab}
          onChange={(nextTab) => void setFilters({ tab: nextTab })}
        />
      }
      search={
        <DriveSearchInput
          value={searchQuery}
          onChange={(val) => void setFilters({ q: val || null })}
          placeholder="Tìm theo tên đợt, năm học, mã CT..."
          ariaLabel="Tìm kiếm đợt xét tuyển"
          className="sm:max-w-none md:max-w-none"
        />
      }
      filters={
        <>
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
        </>
      }
    />
  );
}
