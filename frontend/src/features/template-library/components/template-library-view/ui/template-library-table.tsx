'use client';

import { FileText, Plus, RotateCcw } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { TemplateLibraryViewModel } from '../hooks/use-template-library-view';
import { ITEMS_PER_PAGE, TYPE_DESCRIPTIONS } from '../lib/template-library-constants';
import { TemplateLibraryGridMode } from './template-library-grid-mode';
import { TemplateLibraryListMode } from './template-library-list-mode';

export function TemplateLibraryTable({ vm }: { vm: TemplateLibraryViewModel }) {
  const {
    activeType,
    canManage,
    handlePageSizeChange,
    handleResetFilters,
    isFetching,
    isFilterActive,
    isLoading,
    openCreate,
    page,
    setPage,
    templates,
    totalCount,
    totalPages,
    viewMode,
    visiblePageSize,
  } = vm;

  const emptyTitle = isFilterActive ? 'Không tìm thấy mẫu phù hợp' : 'Chưa có mẫu phù hợp';
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa bớt tiêu chí lọc để tìm kiếm lại.'
    : activeType === 'ALL'
      ? 'Tạo mẫu đầu tiên và chọn phạm vi để chia sẻ với đúng đơn vị.'
      : TYPE_DESCRIPTIONS[activeType];

  const renderEmptyState = () => (
    <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
      <div
        aria-hidden="true"
        className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
      >
        <FileText className="size-7" />
      </div>
      <h2 className="text-fg mt-4 text-base font-bold">{emptyTitle}</h2>
      <p className="text-fg-muted mt-1 max-w-sm text-xs leading-relaxed sm:text-sm">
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
      ) : canManage ? (
        <div className="mt-4">
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill"
            onClick={openCreate}
            className="shadow-2xs"
          >
            <Plus className="size-4" />
            <span>Tạo mẫu</span>
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (isLoading && templates.length === 0) {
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

  if (templates.length === 0) {
    return <div className="min-h-0 flex-1 overflow-y-auto pt-1">{renderEmptyState()}</div>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1" aria-busy={isFetching}>
      {/* Chế độ lưới (Grid cards) */}
      <TemplateLibraryGridMode vm={vm} />

      {/* Chế độ danh sách kiểu Google Drive */}
      {viewMode === 'list' && <TemplateLibraryListMode vm={vm} />}

      {totalCount > 0 && (
        <div className="mt-2 shrink-0 pt-1">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={totalCount}
            onPageChange={setPage}
            pageSize={visiblePageSize}
            pageSizeOptions={totalCount > 5 ? [5, 10] : [5]}
            onPageSizeChange={handlePageSizeChange}
            disabled={isFetching}
            itemLabel="mẫu"
            variant="default"
          />
        </div>
      )}
    </div>
  );
}
