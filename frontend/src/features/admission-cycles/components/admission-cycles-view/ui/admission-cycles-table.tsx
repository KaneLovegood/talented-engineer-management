'use client';

import React from 'react';

import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import { ITEMS_PER_PAGE } from '../lib/admission-cycles-view-constants';
import { AdmissionCyclesDialogs } from './admission-cycles-dialogs';
import { AdmissionCyclesEmptyState } from './admission-cycles-empty-state';
import { AdmissionCyclesGridMode } from './admission-cycles-grid-mode';
import { AdmissionCyclesListMode } from './admission-cycles-list-mode';

interface AdmissionCyclesTableProps {
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesTable({ vm }: AdmissionCyclesTableProps) {
  const {
    cycles,
    handlePageSizeChange,
    isFetching,
    isLoading,
    page,
    setPage,
    totalCount,
    totalPages,
    viewMode,
    visiblePageSize,
  } = vm;

  if (isLoading && cycles.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full border-collapse">
          <tbody>
            <TableRowsSkeleton columns={5} rows={ITEMS_PER_PAGE} />
          </tbody>
        </table>
      </div>
    );
  }

  if (cycles.length === 0) {
    return (
      <>
        <div className="min-h-0 flex-1 overflow-y-auto pt-1">
          <AdmissionCyclesEmptyState vm={vm} />
        </div>
        <AdmissionCyclesDialogs vm={vm} />
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1" aria-busy={isFetching}>
      {/* Chế độ lưới (Grid cards) */}
      <AdmissionCyclesGridMode vm={vm} />

      {/* Chế độ danh sách chuẩn Google Drive */}
      {viewMode === 'list' && <AdmissionCyclesListMode vm={vm} />}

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
            itemLabel="đợt xét duyệt"
            variant="default"
          />
        </div>
      )}

      {/* Các hộp thoại xác nhận (bắt đầu, kết thúc, xóa đợt) */}
      <AdmissionCyclesDialogs vm={vm} />
    </div>
  );
}
