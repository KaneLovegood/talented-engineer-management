'use client';

import { Info, Sparkles } from 'lucide-react';
import React from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

export interface CriteriaNextStepTooltipProps {
  missingCriteria: Array<Pick<ActiveCycleCriterion, 'code' | 'name'>>;
  children: React.ReactElement;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}

/**
 * Google Material Design 3 Rich Tooltip:
 * Hiển thị danh sách tiêu chí bắt buộc cần hoàn thành để tiếp tục bước tiếp theo.
 */
export function GoogleCriteriaRichTooltipContent({
  missingCriteria,
}: {
  missingCriteria: Array<Pick<ActiveCycleCriterion, 'code' | 'name'>>;
}) {
  return (
    <div className="w-80 max-w-[90vw] p-1 select-none">
      {/* Header theo phong cách Google M3 */}
      <div className="flex items-start gap-2.5">
        <div className="grid size-7 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600 ring-1 ring-blue-500/20">
          <Info className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-semibold tracking-tight text-slate-900">
            Tiêu chí cần nộp để đến bước tiếp theo
          </h4>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
            Vui lòng chọn minh chứng đạt điểm sàn tối thiểu cho các tiêu chí bắt buộc:
          </p>
        </div>
      </div>

      {/* Danh sách tiêu chí còn thiếu dạng Google Cards */}
      <div className="mt-2.5 max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
        {missingCriteria.map((criterion) => (
          <div
            key={criterion.code}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 text-xs transition-colors hover:bg-slate-100/70"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="size-1.5 shrink-0 rounded-full bg-amber-500" />
              <span className="truncate font-medium text-slate-800">{criterion.name}</span>
            </div>
            <span className="shrink-0 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
              Chưa đạt sàn
            </span>
          </div>
        ))}
      </div>

      {/* Footer gợi ý thao tác */}
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
        <Sparkles className="size-3 shrink-0 text-blue-500" />
        <span>Bấm vào tiêu chí bên dưới để chọn minh chứng từ kho hoặc khai báo mới.</span>
      </div>
    </div>
  );
}

/**
 * Chip Google M3 đặt ở thanh công cụ Bước 2:
 * "Tiêu chí cần nộp để tiếp tục (x)" — Hover mở Google M3 Rich Tooltip.
 */
export function GoogleCriteriaChip({
  missingCriteria,
}: {
  missingCriteria: Array<Pick<ActiveCycleCriterion, 'code' | 'name'>>;
}) {
  if (!missingCriteria || missingCriteria.length === 0) {
    return null;
  }

  return (
    <Tooltip>
      <TooltipTrigger
        delay={100}
        render={
          <button
            type="button"
            className="group shadow-3xs inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/90 bg-amber-50/80 px-2.5 py-1 text-xs font-medium text-amber-900 transition-all hover:border-amber-400 hover:bg-amber-100/90 hover:shadow-2xs focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:outline-none active:scale-95 dark:border-amber-600/60 dark:bg-amber-950/50 dark:text-amber-100 dark:hover:bg-amber-900/60"
            aria-label="Xem tiêu chí cần nộp để đến bước tiếp theo"
          >
            <span className="size-1.5 animate-pulse rounded-full bg-amber-500 ring-2 ring-amber-300/60" />
            <span className="font-semibold text-amber-950 dark:text-slate-200">
              Tiêu chí cần nộp để tiếp tục
            </span>
            <span className="grid size-4 place-items-center rounded-full bg-amber-200/90 text-[10px] font-bold text-amber-900 dark:bg-amber-400/25 dark:text-slate-200">
              {missingCriteria.length}
            </span>
          </button>
        }
      />
      <TooltipContent
        side="bottom"
        align="start"
        className="animate-in fade-in-0 zoom-in-95 z-[110] rounded-2xl border border-slate-200/90 bg-white p-3 text-slate-900 shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
      >
        <GoogleCriteriaRichTooltipContent missingCriteria={missingCriteria} />
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Tooltip Google M3 bọc nút "Tiếp tục" hoặc tab Bước 3 khi chưa đủ điều kiện:
 * Hover vào sẽ thấy thông tin tiêu chí cần nộp để đến bước tiếp theo.
 */
export function GoogleNextStepTooltip({
  missingCriteria,
  children,
  side = 'top',
  align = 'center',
}: CriteriaNextStepTooltipProps) {
  if (!missingCriteria || missingCriteria.length === 0) {
    return children;
  }

  return (
    <Tooltip>
      <TooltipTrigger delay={120} render={children} />
      <TooltipContent
        side={side}
        align={align}
        className="animate-in fade-in-0 zoom-in-95 z-[110] rounded-2xl border border-slate-200/90 bg-white p-3 text-slate-900 shadow-[0_8px_30px_rgba(0,0,0,0.12)]"
      >
        <GoogleCriteriaRichTooltipContent missingCriteria={missingCriteria} />
      </TooltipContent>
    </Tooltip>
  );
}
