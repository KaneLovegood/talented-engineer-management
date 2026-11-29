'use client';

import { Plus, RotateCcw, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { UsersManagementViewModel } from './hooks/use-users-management-view';
import { USER_EMPTY_STATE_TITLES, type UserSortField } from './lib/users-view-constants';
import { UsersGridMode } from './ui/users-grid-mode';
import { UsersListMode } from './ui/users-list-mode';

export type { UserSortField };

interface UsersTableProps {
  vm: UsersManagementViewModel;
}

export function UsersTable({ vm }: UsersTableProps) {
  const {
    canCreateUser,
    handleResetFilters,
    isFetching,
    isFilterActive,
    isLoading,
    limit,
    selectedStatus,
    setIsCreateOpen,
    sortedItems,
    viewMode,
  } = vm;

  const emptyTitle = isFilterActive
    ? 'Không tìm thấy tài khoản phù hợp'
    : USER_EMPTY_STATE_TITLES[selectedStatus];
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa bớt tiêu chí lọc để tìm kiếm lại.'
    : 'Bắt đầu bằng cách thêm tài khoản người dùng đầu tiên.';

  const renderEmptyAction = () => {
    if (isFilterActive) {
      return (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill"
          onClick={handleResetFilters}
          className="mt-4"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>Xóa bộ lọc</span>
        </Button>
      );
    }

    if (!canCreateUser) {
      return null;
    }

    return (
      <Button
        type="button"
        variant="drive-primary"
        shape="pill"
        size="pill"
        onClick={() => setIsCreateOpen(true)}
        className="mt-4 shadow-2xs"
      >
        <Plus className="size-4" aria-hidden="true" />
        <span>Thêm tài khoản ngay</span>
      </Button>
    );
  };

  if (isLoading && sortedItems.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            <TableRowsSkeleton columns={5} rows={limit} />
          </tbody>
        </table>
      </div>
    );
  }

  if (sortedItems.length === 0) {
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
          {renderEmptyAction()}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1" aria-busy={isFetching}>
      {/* Chế độ lưới (Grid cards) */}
      <UsersGridMode vm={vm} />

      {/* Chế độ danh sách kiểu Google Drive */}
      {viewMode === 'list' && <UsersListMode vm={vm} />}
    </div>
  );
}
