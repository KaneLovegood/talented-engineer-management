'use client';

import { ArrowLeft, Check, Info } from 'lucide-react';
import React, { useState } from 'react';

export interface ScoringRuleSetShareSettingsViewProps {
  ruleSetName: string;
  allowEditorsToShare: boolean;
  onAllowEditorsToShareChange: (val: boolean) => void;
  onBack: () => void;
}

export function ScoringRuleSetShareSettingsView({
  ruleSetName,
  allowEditorsToShare,
  onAllowEditorsToShareChange,
  onBack,
}: ScoringRuleSetShareSettingsViewProps) {
  const [showExplanation, setShowExplanation] = useState(false);

  return (
    <div className="animate-in fade-in-50 duration-150">
      {/* Header with Back Arrow and Title */}
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onBack}
          title="Quay lại"
          aria-label="Quay lại"
          className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
        >
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1 pt-0.5">
          <h2 className="text-[20px] leading-snug font-normal break-words text-slate-900">
            Chế độ cài đặt của &quot;{ruleSetName || 'Bộ tiêu chí'}&quot;
          </h2>
        </div>
      </div>

      {/* Settings Content */}
      <div className="mt-8">
        <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase">Truy cập</h3>

        <div className="mt-4 flex items-start gap-3.5">
          {/* Custom Styled Material Checkbox */}
          <button
            type="button"
            role="checkbox"
            aria-checked={allowEditorsToShare}
            onClick={() => onAllowEditorsToShareChange(!allowEditorsToShare)}
            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-sm transition-colors ${
              allowEditorsToShare
                ? 'bg-blue-600 text-white'
                : 'border-2 border-slate-400 bg-white hover:border-slate-600'
            }`}
          >
            {allowEditorsToShare && <Check className="size-3.5 stroke-[3]" />}
          </button>

          <div className="min-w-0 flex-1">
            <label
              onClick={() => onAllowEditorsToShareChange(!allowEditorsToShare)}
              className="cursor-pointer text-sm leading-snug font-normal text-slate-800 select-none"
            >
              Cho phép người chỉnh sửa thay đổi quyền và chia sẻ
            </label>
            <div className="mt-1">
              <button
                type="button"
                onClick={() => setShowExplanation((prev) => !prev)}
                className="text-left text-xs text-blue-600 hover:text-blue-700 hover:underline"
              >
                Tìm hiểu thêm về chế độ cài đặt cách chia sẻ của người chỉnh sửa
              </button>
            </div>

            {showExplanation && (
              <div className="animate-in fade-in-50 mt-2.5 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/80 p-2.5 text-xs text-slate-600 duration-150">
                <Info className="mt-0.5 size-4 shrink-0 text-blue-600" />
                <p className="leading-relaxed">
                  Khi cài đặt này được bật, người có quyền <strong>Người chỉnh sửa</strong> có thể
                  thêm cộng tác viên mới, điều chỉnh vai trò hoặc thay đổi cấu hình quyền truy cập
                  chung. Khi tắt, chỉ <strong>Chủ sở hữu</strong> mới có thể quản lý việc chia sẻ.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
