'use client';

import { Building2, Plus, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { Faculty, Major } from '@/features/departments/types/departments.types';

import type { FacultySortField } from '../lib/faculties-view-constants';
import { FacultiesGridMode } from './faculties-grid-mode';
import { FacultiesListMode } from './faculties-list-mode';

interface FacultiesTableProps {
  canCreate?: boolean;
  canDelete?: boolean;
  canManage: boolean;
  canManageMajors: boolean;
  faculties: Faculty[];
  isFetching: boolean;
  isFilterActive: boolean;
  isLoading: boolean;
  majorsByFaculty: Map<string, Major[]>;
  onDelete: (faculty: Faculty) => void;
  onEdit: (faculty: Faculty) => void;
  onOpenCreate: () => void;
  onResetFilters: () => void;
  onSort: (field: FacultySortField) => void;
  onViewDetail: (faculty: Faculty) => void;
  sortDirection: 'asc' | 'desc';
  sortField: FacultySortField;
  viewMode: ViewMode;
}

export function FacultiesTable({
  canCreate,
  canDelete,
  canManage,
  canManageMajors,
  faculties,
  isFetching,
  isFilterActive,
  isLoading,
  majorsByFaculty,
  onDelete,
  onEdit,
  onOpenCreate,
  onResetFilters,
  onSort,
  onViewDetail,
  sortDirection,
  sortField,
  viewMode,
}: FacultiesTableProps) {
  const emptyTitle = isFilterActive ? 'Không tìm thấy khoa phù hợp' : 'Chưa có khoa nào';
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa từ khóa tìm kiếm để xem toàn bộ danh sách.'
    : 'Bắt đầu bằng cách thêm khoa đào tạo đầu tiên.';

  const renderEmptyAction = () => {
    if (isFilterActive) {
      return (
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
      );
    }

    if (!(canCreate ?? canManage)) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="drive-primary"
        shape="pill"
        size="pill"
        onClick={onOpenCreate}
        className="mt-4 shadow-2xs"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Thêm khoa mới</span>
      </Button>
    );
  };

  if (isLoading && faculties.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            <TableRowsSkeleton columns={4} rows={5} />
          </tbody>
        </table>
      </div>
    );
  }

  if (faculties.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto pt-1">
        <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
          <div
            aria-hidden="true"
            className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
          >
            <Building2 className="size-7" />
          </div>
          <h2 className="text-fg mt-4 text-base font-bold">{emptyTitle}</h2>
          <p className="text-fg-muted mt-1 max-w-sm text-xs leading-relaxed sm:text-sm">
            {emptySubtitle}
          </p>
          {renderEmptyAction()}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1" aria-busy={isFetching}>
      <FacultiesGridMode
        canDelete={canDelete}
        canManage={canManage}
        canManageMajors={canManageMajors}
        faculties={faculties}
        majorsByFaculty={majorsByFaculty}
        onDelete={onDelete}
        onEdit={onEdit}
        onViewDetail={onViewDetail}
        viewMode={viewMode}
      />

      {viewMode === 'list' && (
        <FacultiesListMode
          canDelete={canDelete}
          canManage={canManage}
          canManageMajors={canManageMajors}
          faculties={faculties}
          majorsByFaculty={majorsByFaculty}
          onDelete={onDelete}
          onEdit={onEdit}
          onSort={onSort}
          onViewDetail={onViewDetail}
          sortDirection={sortDirection}
          sortField={sortField}
        />
      )}
    </div>
  );
}
