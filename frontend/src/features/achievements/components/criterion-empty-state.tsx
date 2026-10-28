'use client';

import { Plus } from 'lucide-react';
import React from 'react';

import { CriterionIcon } from '@/features/achievements/components/achievement-selector-helpers';
import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

interface CriterionEmptyStateProps {
  criterion: ActiveCycleCriterion;
  disabled: boolean;
  onDeclareNew: () => void;
}

export function CriterionEmptyState({
  criterion,
  disabled,
  onDeclareNew,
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
              ? 'Đây là tiêu chí bắt buộc. Hãy khai báo thông tin và tải tệp minh chứng trong Kho thành tích để hoàn thiện hồ sơ.'
              : 'Tiêu chí này là tự chọn. Bạn có thể bỏ qua nếu không có minh chứng hoặc khai báo thêm để được cộng điểm.'}
        </p>
      </div>
      {!disabled && (
        <div className="flex w-full justify-center pt-1 sm:w-auto">
          <button
            type="button"
            onClick={onDeclareNew}
            className="bg-accent hover:bg-accent-strong shadow-3xs inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white transition active:scale-95 sm:w-auto"
          >
            <Plus className="size-3.5" /> Khai báo thành tích ngay
          </button>
        </div>
      )}
    </div>
  );
}
