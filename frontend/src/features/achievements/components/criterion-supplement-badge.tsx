'use client';

import { AlertCircle } from 'lucide-react';
import React from 'react';

import type { CriterionSupplementInfo } from '@/features/achievements/components/achievement-selector-helpers';

interface CriterionSupplementBadgeProps {
  criterionCode: string;
  supplement: CriterionSupplementInfo;
}

export function CriterionSupplementBadge({
  criterionCode,
  supplement,
}: CriterionSupplementBadgeProps) {
  return (
    <span
      tabIndex={0}
      role="note"
      aria-label={`Tiêu chí cần bổ sung ${supplement.evidenceCount} minh chứng. ${
        supplement.comments.length > 0
          ? `Nhận xét của giảng viên: ${supplement.comments.join('; ')}`
          : 'Giảng viên yêu cầu nộp lại minh chứng mới.'
      }`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation();
        }
      }}
      className="group/supplement relative inline-flex cursor-help items-center gap-1 rounded border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 outline-none focus-visible:ring-2 focus-visible:ring-orange-400 sm:rounded-full sm:px-2.5 sm:text-[11px] dark:border-orange-500/50 dark:bg-orange-950/60 dark:text-orange-200"
    >
      <AlertCircle className="size-2.5 sm:size-3" />
      Cần bổ sung
      {supplement.evidenceCount > 0 ? ` (${supplement.evidenceCount})` : ''}
      <span
        role="tooltip"
        className="dark:bg-surface pointer-events-none absolute top-full left-0 z-20 mt-1.5 w-64 rounded-lg border border-orange-200 bg-white p-2.5 text-left font-normal whitespace-normal opacity-0 shadow-lg transition-opacity duration-150 group-focus-within/supplement:opacity-100 group-hover/supplement:opacity-100 dark:border-orange-500/40"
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
      </span>
    </span>
  );
}
