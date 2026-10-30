'use client';

import { Archive, Plus } from 'lucide-react';
import React from 'react';

import { CriterionIcon } from '@/features/achievements/components/achievement-selector-helpers';
import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

interface CriterionEmptyStateProps {
  criterion: ActiveCycleCriterion;
  disabled: boolean;
  onDeclareNew: () => void;
  onPickFromWarehouse?: () => void;
}

export function CriterionEmptyState({
  criterion,
  disabled,
  onDeclareNew,
  onPickFromWarehouse,
}: CriterionEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center space-y-3 py-4 text-center sm:py-6">
      <div className="grid size-11 place-items-center rounded-full bg-slate-100 text-slate-400">
        <CriterionIcon code={criterion.code} className="size-5" />
      </div>
      <div className="w-full max-w-xl space-y-1">
        <p className="text-sm font-semibold text-slate-800">
          {disabled
            ? `Không có minh chứng nào được gắn cho tiêu chí "${criterion.name}"`
            : `Chưa có thành tích phù hợp cho tiêu chí "${criterion.name}"`}
        </p>
        <p className="text-xs leading-relaxed text-slate-500">
          {disabled
            ? criterion.isMandatory
              ? 'Hồ sơ đã nộp không có minh chứng được đính kèm cho tiêu chí bắt buộc này.'
              : 'Tiêu chí này là tự chọn và không có minh chứng nào được đính kèm trong hồ sơ đã nộp.'
            : criterion.isMandatory
              ? 'Đây là tiêu chí bắt buộc. Bạn có thể chọn từ Kho thành tích hoặc khai báo mới để hoàn thiện hồ sơ.'
              : 'Tiêu chí này là tự chọn. Bạn có thể chọn từ kho, khai báo thêm hoặc bỏ qua nếu chưa có minh chứng.'}
        </p>
      </div>
      {!disabled && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 sm:w-auto">
          {onPickFromWarehouse && (
            <button
              type="button"
              onClick={onPickFromWarehouse}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none active:scale-95"
            >
              <Archive className="size-3.5 text-slate-500" />
              <span>Chọn từ kho</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDeclareNew}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-xs transition hover:bg-blue-700 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none active:scale-95 active:bg-blue-800"
          >
            <Plus className="size-3.5" strokeWidth={2.5} />
            <span>Khai báo mới</span>
          </button>
        </div>
      )}
    </div>
  );
}
