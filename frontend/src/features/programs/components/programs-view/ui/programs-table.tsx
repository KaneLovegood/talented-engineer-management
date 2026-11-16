'use client';

import { GraduationCap, LoaderCircle, Plus, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { emptyStateTitles, ITEMS_PER_PAGE } from '../lib/programs-view-constants';
import { ProgramsGridMode } from './programs-grid-mode';
import { ProgramsListMode } from './programs-list-mode';

export function ProgramsTable({ vm }: { vm: ProgramsViewModel }) {
  const {
    canCollapse,
    canCreateProgram,
    handleCollapse,
    handleLoadMore,
    handleResetFilters,
    hasMore,
    isFetchingMore,
    isFilterActive,
    isLoading,
    programs,
    tab,
    viewMode,
  } = vm;

  const emptyTitle = isFilterActive ? 'Không tìm thấy chương trình phù hợp' : emptyStateTitles[tab];
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa bớt tiêu chí lọc để tìm kiếm lại.'
    : 'Bắt đầu bằng cách thêm chương trình đào tạo KSTN đầu tiên.';

  const renderEmptyState = () => (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
      <div
        aria-hidden="true"
        className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
      >
        <GraduationCap className="size-7" />
      </div>
      <h2 className="mt-4 text-base font-bold text-slate-900">{emptyTitle}</h2>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm">
        {emptySubtitle}
      </p>
      {isFilterActive ? (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill"
          onClick={handleResetFilters}
          className="mt-4"
        >
          <RotateCcw className="size-3.5" />
          <span>Xóa bộ lọc</span>
        </Button>
      ) : canCreateProgram ? (
        <div className="mt-4">
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/programs/new" />}
            variant="drive-primary"
            shape="pill"
            size="pill"
            className="shadow-2xs"
          >
            <Plus className="size-4" />
            <span>Thêm chương trình ngay</span>
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (isLoading && programs.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            <TableRowsSkeleton columns={5} rows={ITEMS_PER_PAGE} />
          </tbody>
        </table>
      </div>
    );
  }

  if (programs.length === 0) {
    return <div className="min-h-0 flex-1 overflow-y-auto pt-1">{renderEmptyState()}</div>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      {/* Chế độ lưới (Grid cards) */}
      <ProgramsGridMode vm={vm} />

      {/* Chế độ danh sách kiểu Google Drive */}
      {viewMode === 'list' && <ProgramsListMode vm={vm} />}

      {/* Nút Xem thêm / Ẩn bớt chuẩn Google Drive */}
      {(hasMore || canCollapse) && (
        <div className="flex shrink-0 items-center gap-4 pt-3 pb-1">
          {hasMore && (
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={isFetchingMore}
              className="bg-accent-soft text-accent hover:bg-accent-soft/80 inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold shadow-2xs transition-all disabled:opacity-50 sm:text-sm"
            >
              {isFetchingMore && <LoaderCircle className="size-4 animate-spin" />}
              <span>Xem thêm</span>
            </button>
          )}

          {canCollapse && (
            <button
              type="button"
              onClick={handleCollapse}
              className="text-accent hover:text-accent-strong cursor-pointer text-xs font-semibold transition-colors hover:underline sm:text-sm"
            >
              Ẩn bớt
            </button>
          )}
        </div>
      )}
    </div>
  );
}
