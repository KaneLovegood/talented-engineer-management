'use client';

import { GraduationCap, Plus, RotateCcw } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { emptyStateTitles } from '../lib/programs-view-constants';

export function ProgramsEmptyState({ vm }: { vm: ProgramsViewModel }) {
  const { canCreateProgram, handleResetFilters, isFilterActive, tab } = vm;

  return (
    <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
      <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
        <GraduationCap aria-hidden="true" className="size-6" />
      </span>
      <h2 className="font-heading mt-4 text-lg font-semibold text-slate-900">
        {isFilterActive ? 'Không có chương trình phù hợp' : emptyStateTitles[tab]}
      </h2>
      <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
        {isFilterActive
          ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
          : 'Bắt đầu bằng cách thêm chương trình đào tạo KSTN đầu tiên.'}
      </p>
      {isFilterActive ? (
        <Button
          type="button"
          variant="outline"
          onClick={handleResetFilters}
          className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="size-3.5" />
          Xóa bộ lọc
        </Button>
      ) : canCreateProgram ? (
        <div className="mt-4">
          <Button
            nativeButton={false}
            render={<Link href="/dashboard/programs/new" />}
            className="bg-accent hover:bg-accent-strong text-white"
          >
            <Plus className="mr-1.5 size-4" /> Thêm chương trình ngay
          </Button>
        </div>
      ) : null}
    </section>
  );
}
