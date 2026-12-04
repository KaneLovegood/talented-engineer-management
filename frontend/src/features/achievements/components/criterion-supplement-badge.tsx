'use client';

import { AlertCircle } from 'lucide-react';
import React, { useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { CriterionSupplementInfo } from '@/features/achievements/components/achievement-selector-helpers';

interface CriterionSupplementBadgeProps {
  criterionCode: string;
  supplement: CriterionSupplementInfo;
}

export function CriterionSupplementBadge({
  criterionCode,
  supplement,
}: CriterionSupplementBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        delay={150}
        render={
          <span
            tabIndex={0}
            role="button"
            aria-expanded={open}
            aria-label={`Tiêu chí cần bổ sung ${supplement.evidenceCount} minh chứng. ${
              supplement.comments.length > 0
                ? `Nhận xét của giảng viên: ${supplement.comments.join('; ')}`
                : 'Giảng viên yêu cầu nộp lại minh chứng mới.'
            }`}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((prev) => !prev);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                setOpen((prev) => !prev);
              }
            }}
            className="inline-flex cursor-help items-center gap-1 rounded border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 outline-none focus-visible:ring-2 focus-visible:ring-orange-400 sm:rounded-full sm:px-2.5 sm:text-[11px] dark:border-orange-500/50 dark:bg-orange-950/60 dark:text-orange-200"
          >
            <AlertCircle className="size-2.5 sm:size-3" />
            Cần nộp lại
            {supplement.evidenceCount > 0 ? ` (${supplement.evidenceCount})` : ''}
          </span>
        }
      />
      <TooltipContent
        side="bottom"
        align="start"
        className="w-64 max-w-[calc(100vw-1.5rem)] rounded-lg border border-orange-200 bg-white p-2.5 text-left font-normal whitespace-normal text-slate-900 shadow-lg dark:border-orange-500/40 dark:bg-neutral-900 dark:text-neutral-100"
      >
        <span className="block text-[11px] font-bold text-orange-900 dark:text-orange-200">
          Nhận xét của giảng viên:
        </span>
        {supplement.comments.length > 0 ? (
          <span className="mt-1 block space-y-1">
            {supplement.comments.map((comment, index) => (
              <span
                key={`${criterionCode}-supplement-tip-${index}`}
                className="block rounded-md bg-orange-50 p-1.5 text-xs leading-relaxed text-orange-950 dark:bg-orange-950/50 dark:text-orange-100"
              >
                {comment}
              </span>
            ))}
          </span>
        ) : (
          <span className="mt-1 block text-xs leading-relaxed text-orange-900 dark:text-orange-200">
            Giảng viên yêu cầu nộp lại minh chứng mới cho tiêu chí này.
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
