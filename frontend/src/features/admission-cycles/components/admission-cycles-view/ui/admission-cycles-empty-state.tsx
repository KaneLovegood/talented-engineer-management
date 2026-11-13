'use client';

import { CalendarDays, Plus, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { Button } from '@/components/ui/button';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import { emptyStateTitles } from '../lib/admission-cycles-view-constants';

interface AdmissionCyclesEmptyStateProps {
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesEmptyState({ vm }: AdmissionCyclesEmptyStateProps) {
  const { canCreatePermission, handleResetFilters, isFilterActive, tab } = vm;

  const emptyTitle = isFilterActive
    ? 'Không tìm thấy đợt xét tuyển phù hợp'
    : emptyStateTitles[tab];
  const emptySubtitle = isFilterActive
    ? 'Thử thay đổi hoặc xóa bớt tiêu chí lọc để tìm kiếm lại.'
    : 'Bắt đầu bằng cách tạo đợt xét tuyển hoặc đánh giá định kỳ mới.';

  const renderActionButton = () => {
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
          <RotateCcw className="size-3.5" />
          <span>Xóa bộ lọc</span>
        </Button>
      );
    }
    if (canCreatePermission) {
      return (
        <div className="mt-4">
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/admission-cycles/new" />}
            variant="drive-primary"
            shape="pill"
            size="pill"
            className="shadow-2xs"
          >
            <Plus className="size-4" />
            <span>Tạo đợt xét tuyển ngay</span>
          </Button>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12">
      <div
        aria-hidden="true"
        className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
      >
        <CalendarDays className="size-7" />
      </div>
      <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-neutral-100">
        {emptyTitle}
      </h2>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
        {emptySubtitle}
      </p>
      {renderActionButton()}
    </div>
  );
}
