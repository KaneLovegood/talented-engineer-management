'use client';

import { type ReactNode, useMemo } from 'react';

import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import {
  DriveListToolbarLayout,
  DriveLockedFilterChip,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';

import type { Faculty, Major } from '../types/departments.types';

interface FacultyLecturersFilterBarProps {
  actions?: ReactNode;
  availableFaculties: ReadonlyArray<Pick<Faculty, 'code' | 'name'>>;
  availableMajors: ReadonlyArray<Pick<Major, 'code' | 'name'>>;
  effectiveSelectedMajorCode: string;
  groupByMajor: boolean;
  isFacultyLocked: boolean;
  isFilterActive: boolean;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSelectFaculty: (code: string) => void;
  onSelectMajor: (code: string) => void;
  onSelectRole: (code: string) => void;
  roleLabelMap: Record<string, string>;
  search: string;
  selectedFacultyCode: string;
  selectedRole: string;
}

export function FacultyLecturersFilterBar({
  actions,
  availableFaculties,
  availableMajors,
  effectiveSelectedMajorCode,
  groupByMajor,
  isFacultyLocked,
  isFilterActive,
  onResetFilters,
  onSearchChange,
  onSelectFaculty,
  onSelectMajor,
  onSelectRole,
  roleLabelMap,
  search,
  selectedFacultyCode,
  selectedRole,
}: FacultyLecturersFilterBarProps) {
  const facultyFilterOptions = useMemo<DriveFilterOption[]>(
    () => availableFaculties.map((f) => ({ code: f.code, name: `${f.name} (${f.code})` })),
    [availableFaculties],
  );

  const majorFilterOptions = useMemo<DriveFilterOption[]>(
    () => availableMajors.map((m) => ({ code: m.code, name: `${m.name} (${m.code})` })),
    [availableMajors],
  );

  const roleOptions = useMemo(
    () =>
      Object.entries(roleLabelMap)
        .filter(([code]) => code !== 'STUDENT')
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [roleLabelMap],
  );

  const lockedFacultyLabel =
    availableFaculties.find((f) => f.code === selectedFacultyCode)?.name ??
    availableFaculties[0]?.name ??
    selectedFacultyCode;

  return (
    <DriveListToolbarLayout
      ariaLabel="Bộ lọc giảng viên"
      className="@container"
      filtersClassName="sm:@max-5xl:col-span-full sm:@max-5xl:row-start-2"
      actions={actions}
      isFilterActive={isFilterActive}
      onResetFilters={onResetFilters}
      search={
        <DriveSearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Tìm theo mã, tên hoặc email..."
          ariaLabel="Tìm kiếm tài khoản giảng viên"
          className="sm:max-w-none md:max-w-none"
        />
      }
      filters={
        <>
          {isFacultyLocked ? (
            <DriveLockedFilterChip title="Phạm vi vai trò được cố định theo khoa của bạn">
              {lockedFacultyLabel}
            </DriveLockedFilterChip>
          ) : (
            <DriveFilterDropdown
              label="Khoa"
              allLabel="Tất cả khoa"
              value={selectedFacultyCode}
              options={facultyFilterOptions}
              onSelect={onSelectFaculty}
            />
          )}

          {groupByMajor &&
            (availableMajors.length === 1 ? (
              <DriveLockedFilterChip>
                {availableMajors[0]?.name ?? 'Tất cả ngành'}
              </DriveLockedFilterChip>
            ) : (
              <DriveFilterDropdown
                label="Ngành"
                allLabel="Tất cả ngành"
                value={effectiveSelectedMajorCode}
                options={majorFilterOptions}
                onSelect={onSelectMajor}
              />
            ))}
          <DriveFilterDropdown
            label="Vai trò"
            allLabel="Tất cả vai trò"
            value={selectedRole}
            options={roleOptions}
            onSelect={onSelectRole}
          />
        </>
      }
    />
  );
}
