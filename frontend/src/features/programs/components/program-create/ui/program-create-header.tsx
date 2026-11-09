'use client';

import { CalendarPlus, ChevronRight, LoaderCircle, Plus } from 'lucide-react';
import Link from 'next/link';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';

interface ProgramCreateHeaderProps {
  canCreateWithDraftCycle: boolean;
  isSubmitting: boolean;
  onDraftCycleSubmit: () => void;
  onSubmit: () => void;
}

export function ProgramCreateHeader({
  canCreateWithDraftCycle,
  isSubmitting,
  onDraftCycleSubmit,
  onSubmit,
}: ProgramCreateHeaderProps) {
  return (
    <div className="flex flex-col gap-3.5 border-b border-slate-200/70 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pb-5">
      {/* Breadcrumb & Back button */}
      <div className="flex items-center gap-3">
        <BackButton
          fallbackUrl="/dashboard/programs"
          title="Quay lại danh sách chương trình"
          className="size-10 rounded-full text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200"
        />
        <nav
          aria-label="Breadcrumb"
          className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:flex"
        >
          <Link
            href="/dashboard/programs"
            className="rounded-sm px-1 py-0.5 transition-colors hover:text-[#0B57D0]"
          >
            Chương trình
          </Link>
          <ChevronRight className="size-3 text-slate-400" />
          <span className="px-1 py-0.5 font-semibold text-slate-800">Tạo chương trình mới</span>
        </nav>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link href="/dashboard/programs">
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            className="h-9 rounded-full border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            Hủy
          </Button>
        </Link>

        {canCreateWithDraftCycle && (
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onDraftCycleSubmit}
            className="h-9 rounded-full border-blue-200 bg-blue-50/70 px-4 text-xs font-semibold text-[#0B57D0] shadow-2xs hover:bg-blue-100/80"
          >
            {isSubmitting ? (
              <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <CalendarPlus className="mr-1.5 size-3.5" />
            )}
            Tạo kèm đợt xét tuyển
          </Button>
        )}

        <Button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting}
          className="h-9 rounded-full bg-[#0B57D0] px-4.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0842A0]"
        >
          {isSubmitting ? (
            <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Plus className="mr-1.5 size-3.5" />
          )}
          Tạo chương trình
        </Button>
      </div>
    </div>
  );
}
