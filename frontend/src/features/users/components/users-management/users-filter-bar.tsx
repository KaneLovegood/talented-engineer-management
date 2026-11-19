'use client';

import { Plus } from 'lucide-react';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import {
  DriveLockedFilterChip,
  type DrivePillTab,
  DrivePillTabs,
  DriveResetFilterButton,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
import type { RoleCode } from '@/features/auth/types/auth.types';

import { ROLE_LABELS } from '../../lib/profile-role-meta';
import type { UserStatus } from '../../types/users.types';

export type UserStatusTab = UserStatus | 'ALL';

const USER_STATUS_TABS: ReadonlyArray<DrivePillTab<UserStatusTab>> = [
  { dotColor: null, key: 'ALL', label: 'Tất cả' },
  { dotColor: 'bg-emerald-500', key: 'ACTIVE', label: 'Đang hoạt động' },
  { dotColor: 'bg-slate-400', key: 'DISABLED', label: 'Đã khóa' },
];

interface UsersFilterBarProps {
  allowedRoles: readonly RoleCode[];
  availableFaculties: ReadonlyArray<{ code: string; name: string }>;
  availableMajors: ReadonlyArray<{ code: string; facultyCode: string; name: string }>;
  canCreateUser: boolean;
  currentFaculty: string;
  currentMajor: string;
  facultySelectTitle?: string;
  isAllScopeUser: boolean;
  isFacultyNotApplicable: boolean;
  isFacultySelectDisabled: boolean;
  isFilterActive: boolean;
  isMajorNotApplicable: boolean;
  isMajorSelectDisabled: boolean;
  majorLockFallbackLabel: string;
  majorSelectTitle?: string;
  onOpenCreate: () => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSelectFaculty: (code: string) => void;
  onSelectMajor: (code: string) => void;
  onSelectRole: (role: RoleCode | 'ALL') => void;
  onSelectStatus: (status: UserStatusTab) => void;
  roleLabelMap: Record<string, string>;
  search: string;
  selectedRole: RoleCode | 'ALL';
  selectedStatus: UserStatusTab;
}

export function UsersFilterBar({
  allowedRoles,
  availableFaculties,
  availableMajors,
  canCreateUser,
  currentFaculty,
  currentMajor,
  facultySelectTitle,
  isAllScopeUser,
  isFacultyNotApplicable,
  isFacultySelectDisabled,
  isFilterActive,
  isMajorNotApplicable,
  isMajorSelectDisabled,
  majorLockFallbackLabel,
  majorSelectTitle,
  onOpenCreate,
  onResetFilters,
  onSearchChange,
  onSelectFaculty,
  onSelectMajor,
  onSelectRole,
  onSelectStatus,
  roleLabelMap,
  search,
  selectedRole,
  selectedStatus,
}: UsersFilterBarProps) {
  const roleFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      allowedRoles.map((role) => ({
        code: role,
        name: roleLabelMap[role] ?? ROLE_LABELS[role] ?? role,
      })),
    [allowedRoles, roleLabelMap],
  );

  const facultyFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      availableFaculties.map((f) => ({
        code: f.code,
        name: f.name.startsWith('Khoa') ? f.name : `Khoa ${f.name}`,
      })),
    [availableFaculties],
  );

  const majorFilterOptions = useMemo<DriveFilterOption[]>(
    () =>
      availableMajors.map((m) => ({
        code: m.code,
        name: m.name,
      })),
    [availableMajors],
  );

  const lockedFacultyLabel = isFacultyNotApplicable
    ? 'Toàn trường'
    : (facultyFilterOptions.find((f) => f.code === currentFaculty)?.name ?? currentFaculty);

  const lockedMajorLabel = isMajorNotApplicable
    ? majorLockFallbackLabel
    : (majorFilterOptions.find((m) => m.code === currentMajor)?.name ?? currentMajor);

  return (
    <div className="flex flex-col gap-3">
      {/* Hàng 1: Status Filter Chips & Actions cùng hàng chuẩn Google Drive */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <DrivePillTabs
            ariaLabel="Trạng thái tài khoản"
            items={USER_STATUS_TABS}
            value={selectedStatus}
            onChange={onSelectStatus}
          />
          {isFilterActive && <DriveResetFilterButton onClick={onResetFilters} />}
        </div>

        {canCreateUser && (
          <Button
            type="button"
            onClick={onOpenCreate}
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            title="Thêm tài khoản mới"
            aria-label="Thêm tài khoản mới"
            className="shadow-2xs"
          >
            <Plus className="size-4" />
            <span>Thêm tài khoản</span>
          </Button>
        )}
      </div>

      {/* Hàng 2: Thanh tìm kiếm pill & các dropdown bộ lọc chuẩn Google Drive */}
      <div className="flex flex-wrap items-center gap-2.5">
        <DriveSearchInput
          value={search}
          onChange={onSearchChange}
          placeholder="Tìm theo tên, mã định danh hoặc email..."
          ariaLabel="Tìm kiếm tài khoản"
        />

        <div className="flex flex-wrap items-center gap-2">
          <DriveFilterDropdown
            label="Vai trò"
            allLabel="Tất cả vai trò"
            value={selectedRole}
            options={roleFilterOptions}
            onSelect={(val) => onSelectRole(val as RoleCode | 'ALL')}
          />

          {isFacultySelectDisabled || (!isAllScopeUser && availableFaculties.length <= 1) ? (
            <DriveLockedFilterChip title={facultySelectTitle}>
              {lockedFacultyLabel}
            </DriveLockedFilterChip>
          ) : (
            <DriveFilterDropdown
              label="Khoa"
              allLabel="Tất cả khoa"
              value={currentFaculty}
              options={facultyFilterOptions}
              onSelect={onSelectFaculty}
            />
          )}

          {isMajorSelectDisabled || (!isAllScopeUser && availableMajors.length <= 1) ? (
            <DriveLockedFilterChip title={majorSelectTitle}>
              {lockedMajorLabel}
            </DriveLockedFilterChip>
          ) : (
            <DriveFilterDropdown
              label="Ngành"
              allLabel="Tất cả ngành"
              value={currentMajor}
              options={majorFilterOptions}
              onSelect={onSelectMajor}
            />
          )}
        </div>
      </div>
    </div>
  );
}
