'use client';

import { LoaderCircle } from 'lucide-react';
import React from 'react';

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
    canCollapse,
    cycles,
    handleCollapse,
    handleLoadMore,
    hasMore,
    isFetchingMore,
    isLoading,
    viewMode,
  } = vm;

  if (isLoading && cycles.length === 0) {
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
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      {/* Chế độ lưới (Grid cards) */}
      <AdmissionCyclesGridMode vm={vm} />

      {/* Chế độ danh sách chuẩn Google Drive */}
      {viewMode === 'list' && <AdmissionCyclesListMode vm={vm} />}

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

      {/* Các hộp thoại xác nhận (bắt đầu, kết thúc, xóa đợt) */}
      <AdmissionCyclesDialogs vm={vm} />
    </div>
  );
}
