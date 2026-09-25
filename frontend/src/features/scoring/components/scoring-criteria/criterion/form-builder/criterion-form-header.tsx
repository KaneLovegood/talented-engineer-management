'use client';

import { BookmarkPlus, Check, Eye, LoaderCircle, Sparkles } from 'lucide-react';
import React from 'react';

import { BackButton } from '@/components/ui/back-button';

export interface CriterionFormHeaderProps {
  ruleSetName?: string;
  versionNumber?: number;
  isEditing: boolean;
  canCreateTemplate: boolean;
  isSavingTemplate: boolean;
  isSubmitting: boolean;
  onOpenTemplatePicker: () => void;
  onSaveAsTemplate: () => void;
  onOpenPreview: () => void;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent | React.MouseEvent) => void;
  hasMaxScoreCap?: boolean;
  maxScore?: number;
  calculatedTheoreticalMax?: number | null;
  weight?: number;
}

export function CriterionFormHeader({
  calculatedTheoreticalMax,
  canCreateTemplate,
  hasMaxScoreCap,
  isEditing,
  isSavingTemplate,
  isSubmitting,
  maxScore,
  onClose,
  onOpenPreview,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  versionNumber,
  weight,
}: CriterionFormHeaderProps) {
  const effectiveMaxScore = hasMaxScoreCap ? (maxScore ?? 0) : (calculatedTheoreticalMax ?? 0);

  return (
    <div
      role="region"
      aria-label="Thanh điều hướng tiêu chí"
      className="border-line sticky top-16 z-20 border-b bg-white/95 shadow-2xs backdrop-blur-sm"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Back button & Title info */}
        <div className="flex min-w-0 items-center gap-3">
          <BackButton onClick={onClose} title="Quay lại danh sách tiêu chí" />
          <div className="min-w-0">
            {ruleSetName ? (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="max-w-[180px] truncate font-medium text-slate-600 sm:max-w-xs md:max-w-sm">
                  {ruleSetName}
                </span>
                {versionNumber ? (
                  <span className="shrink-0 font-mono text-[11px] text-slate-400">
                    · v{versionNumber}
                  </span>
                ) : null}
              </div>
            ) : null}
            <h1 className="text-accent truncate text-sm font-bold sm:text-base">
              {isEditing ? 'Chỉnh sửa tiêu chí đánh giá' : 'Tạo mới tiêu chí đánh giá'}
            </h1>
          </div>
        </div>

        {/* Right: Score indicator, Preview & Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Total Score Badge (Google Forms Style) */}
          <div className="mr-1 flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-slate-50 px-2.5 py-1 text-xs text-slate-600">
            <span className="text-slate-500">Tổng điểm:</span>
            <span className="font-mono font-bold text-slate-900">{effectiveMaxScore}</span>
            {weight && weight > 1 ? (
              <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
                (x{weight})
              </span>
            ) : null}
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={onOpenTemplatePicker}
              title="Bắt đầu từ mẫu tiêu chí có sẵn"
              aria-label="Chọn từ mẫu có sẵn"
              className="hover:text-accent flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:px-3"
            >
              <Sparkles className="size-4 text-amber-500" />
              <span className="hidden xl:inline">Từ mẫu</span>
            </button>
          )}

          {canCreateTemplate && (
            <button
              type="button"
              disabled={isSavingTemplate}
              onClick={onSaveAsTemplate}
              title="Lưu tiêu chí này thành mẫu tái sử dụng"
              aria-label="Lưu thành mẫu tái sử dụng"
              className="hover:text-accent flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 sm:px-3"
            >
              <BookmarkPlus className="size-4 text-slate-600" />
              <span className="hidden xl:inline">Lưu mẫu</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPreview}
            title="Xem trước dưới góc nhìn sinh viên"
            aria-label="Xem trước biểu mẫu"
            className="hover:text-accent flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:px-3"
          >
            <Eye className="size-4 text-slate-600" />
            <span className="hidden md:inline">Xem thử</span>
          </button>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Hủy
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            title={isEditing ? 'Lưu thay đổi' : 'Lưu tiêu chí'}
            className="bg-accent hover:bg-accent-strong flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition active:scale-98 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="size-3.5 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Check className="size-3.5" />
                <span>{isEditing ? 'Lưu thay đổi' : 'Lưu tiêu chí'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
