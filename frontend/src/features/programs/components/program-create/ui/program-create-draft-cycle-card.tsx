'use client';

import { CalendarPlus, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface ProgramCreateDraftCycleCardProps {
  canCreateWithDraftCycle: boolean;
  isSubmitting: boolean;
  onDraftCycleSubmit: () => void;
}

export function ProgramCreateDraftCycleCard({
  canCreateWithDraftCycle,
  isSubmitting,
  onDraftCycleSubmit,
}: ProgramCreateDraftCycleCardProps) {
  if (!canCreateWithDraftCycle) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4.5 shadow-2xs sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0B57D0] shadow-2xs">
            <CalendarPlus className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Tạo kèm đợt xét tuyển đầu tiên (Tùy chọn)
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Chương trình sẽ được kích hoạt ngay và tự động tạo một đợt xét tuyển nháp để bạn cấu
              hình tiêu chí xét duyệt.
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={isSubmitting}
          onClick={onDraftCycleSubmit}
          className="shrink-0 rounded-full bg-[#0B57D0] px-4.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0842A0]"
        >
          {isSubmitting ? (
            <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <CalendarPlus className="mr-1.5 size-3.5" />
          )}
          Tạo kèm đợt xét tuyển
        </Button>
      </div>
    </section>
  );
}
