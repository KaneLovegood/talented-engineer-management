'use client';

import { RotateCcw, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

import type { Lecturer } from '../types/departments.types';
import {
  FacultyLecturersGridMode,
  FacultyLecturersListMode,
  type LecturerSortField,
} from './lecturers-management';

export type { LecturerSortField };

interface FacultyLecturersTableProps {
  canUpdateAccountPermissions: boolean;
  canUpdateCoordinator: boolean;
  coordinatorsById: Map<string, CoordinatorDelegation>;
  facultyNameMap: Map<string, string>;
  getRoleLabel: (roleCode: string) => string;
  hasActionColumn: boolean;
  isFetching: boolean;
  isFilterActive: boolean;
  isLoading: boolean;
  majorNameMap: Map<string, string>;
  onAssignCoordinator: (coordinator: CoordinatorDelegation) => void;
  onEditRole: (lecturer: Lecturer) => void;
  onResetFilters: () => void;
  onSort: (field: LecturerSortField) => void;
  pageSize: number;
  sortDirection: 'asc' | 'desc';
  sortField: LecturerSortField;
  sortedLecturers: Lecturer[];
  viewMode: ViewMode;
}

export function FacultyLecturersTable({
  canUpdateAccountPermissions,
  canUpdateCoordinator,
  coordinatorsById,
  facultyNameMap,
  getRoleLabel,
  hasActionColumn,
  isFetching,
  isFilterActive,
  isLoading,
  majorNameMap,
  onAssignCoordinator,
  onEditRole,
  onResetFilters,
  onSort,
  pageSize,
  sortDirection,
  sortField,
  sortedLecturers,
  viewMode,
}: FacultyLecturersTableProps) {
  const emptyTitle = isFilterActive
    ? 'Không tìm thấy giảng viên phù hợp'
    : 'Chưa có cán bộ, giảng viên nào';
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa bớt tiêu chí lọc để tìm kiếm lại.'
    : 'Hiện chưa có tài khoản cán bộ, giảng viên nào trong phạm vi này.';

  if (isLoading && sortedLecturers.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            <TableRowsSkeleton columns={hasActionColumn ? 5 : 4} rows={pageSize} />
          </tbody>
        </table>
      </div>
    );
  }

  if (sortedLecturers.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto pt-1">
        <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
          <div
            aria-hidden="true"
            className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
          >
            <Users className="size-7" />
          </div>
          <h2 className="text-fg mt-4 text-base font-bold">{emptyTitle}</h2>
          <p className="text-fg-muted mt-1 max-w-sm text-xs leading-relaxed sm:text-sm">
            {emptySubtitle}
          </p>
          {isFilterActive && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill"
              onClick={onResetFilters}
              className="mt-4"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1" aria-busy={isFetching}>
      <FacultyLecturersGridMode
        canUpdateAccountPermissions={canUpdateAccountPermissions}
        canUpdateCoordinator={canUpdateCoordinator}
        coordinatorsById={coordinatorsById}
        facultyNameMap={facultyNameMap}
        getRoleLabel={getRoleLabel}
        lecturers={sortedLecturers}
        majorNameMap={majorNameMap}
        onAssignCoordinator={onAssignCoordinator}
        onEditRole={onEditRole}
        viewMode={viewMode}
      />

      {viewMode === 'list' && (
        <FacultyLecturersListMode
          canUpdateAccountPermissions={canUpdateAccountPermissions}
          canUpdateCoordinator={canUpdateCoordinator}
          coordinatorsById={coordinatorsById}
          facultyNameMap={facultyNameMap}
          getRoleLabel={getRoleLabel}
          hasActionColumn={hasActionColumn}
          lecturers={sortedLecturers}
          majorNameMap={majorNameMap}
          onAssignCoordinator={onAssignCoordinator}
          onEditRole={onEditRole}
          onSort={onSort}
          sortDirection={sortDirection}
          sortField={sortField}
        />
      )}
    </div>
  );
}
