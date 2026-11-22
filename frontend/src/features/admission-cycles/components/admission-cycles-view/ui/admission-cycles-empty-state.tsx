'use client';

import { CalendarDays, Plus, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import React from 'react';

import { Button } from '@/components/ui/button';
import { clearCycleCreateDraft } from '@/features/admission-cycles/components/admission-cycle-create/hooks/use-cycle-create-draft';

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
            render={<Link href="/dashboard/admission-cycles/new" onClick={clearCycleCreateDraft} />}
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
    <div className="border-line-strong/80 bg-drive-surface/70 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12">
      <div
        aria-hidden="true"
        className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
      >
        <CalendarDays className="size-7" />
      </div>
      <h2 className="text-fg mt-4 text-base font-bold">{emptyTitle}</h2>
      <p className="text-fg-muted mt-1 max-w-sm text-xs leading-relaxed sm:text-sm">
        {emptySubtitle}
      </p>
      {renderActionButton()}
    </div>
  );
}
