'use client';

import { BookmarkPlus, Eye, Languages, MoreHorizontal, Sparkles, Trash2 } from 'lucide-react';
import React from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
  onOpenEnglishBenchmark?: () => void;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent | React.MouseEvent) => void;
  onDelete?: () => void;
  hasMaxScoreCap?: boolean;
  maxScore?: number;
  calculatedTheoreticalMax?: number | null;
  weight?: number;
  setWeight?: (w: number) => void;
  isDirty?: boolean;
}

export function CriterionFormHeader({
  calculatedTheoreticalMax,
  canCreateTemplate,
  hasMaxScoreCap,
  isDirty = true,
  isEditing,
  isSavingTemplate,
  isSubmitting,
  maxScore,
  onClose,
  onDelete,
  onOpenEnglishBenchmark,
  onOpenPreview,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  setWeight,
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
              {isEditing ? 'Chỉnh sửa tiêu chí' : 'Tạo tiêu chí'}
            </h1>
          </div>
        </div>

        {/* Right: Score indicator, Preview & Actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Weight configuration */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="text-slate-500">Trọng số:</span>
            {setWeight ? (
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={weight ?? 1}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setWeight(isNaN(val) || val <= 0 ? 1 : val);
                }}
                className="focus:border-accent focus:ring-accent/20 h-7 w-12 rounded border border-slate-200 bg-slate-50 px-1 text-center font-mono text-xs font-bold text-slate-900 outline-none focus:bg-white focus:ring-1"
                title="Cấu hình trọng số tiêu chí"
                aria-label="Cấu hình trọng số tiêu chí"
              />
            ) : (
              <span className="font-mono font-bold text-slate-900">{weight ?? 1}</span>
            )}
          </div>

          {/* Total Score Badge */}
          <div className="mr-1 flex items-center gap-1 text-xs text-slate-600">
            <span className="text-slate-500">Tổng điểm:</span>
            <span className="font-mono font-bold text-slate-900">{effectiveMaxScore}</span>
          </div>

          {onOpenEnglishBenchmark && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenEnglishBenchmark}
              title="Xem bảng quy chuẩn mức điểm tiếng Anh theo CEFR"
              className="hidden h-8 items-center gap-1.5 rounded-lg border-blue-200 bg-blue-50/40 px-2.5 text-xs font-semibold text-blue-700 shadow-2xs hover:bg-blue-100/60 sm:flex"
            >
              <Languages className="size-3.5 text-blue-600" />
              <span>Chuẩn tiếng Anh</span>
            </Button>
          )}

          {/* Menu thao tác grouping Xem mẫu, Lưu mẫu, Xem thử, Xóa */}
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Menu thao tác"
              title="Menu thao tác"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none"
            >
              <MoreHorizontal className="size-3.5 text-slate-500" />
              <span>Thao tác</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="min-w-[180px] p-1.5">
              <DropdownMenuItem onClick={onOpenTemplatePicker}>
                <Sparkles className="size-4 text-amber-500" />
                <span>Áp dụng mẫu</span>
              </DropdownMenuItem>

              {canCreateTemplate && (
                <DropdownMenuItem disabled={isSavingTemplate} onClick={onSaveAsTemplate}>
                  <BookmarkPlus className="size-4 text-slate-600" />
                  <span>Lưu làm mẫu</span>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem onClick={onOpenPreview}>
                <Eye className="size-4 text-slate-600" />
                <span>Xem thử</span>
              </DropdownMenuItem>

              {onOpenEnglishBenchmark && (
                <DropdownMenuItem onClick={onOpenEnglishBenchmark}>
                  <Languages className="size-4 text-blue-600" />
                  <span>Chuẩn tiếng Anh</span>
                </DropdownMenuItem>
              )}

              {isEditing && onDelete && (
                <>
                  <div className="my-1 border-t border-slate-100" />
                  <DropdownMenuItem
                    destructive
                    disabled={isSubmitting}
                    onClick={onDelete}
                    className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="size-4 text-rose-500" />
                    <span>Xóa tiêu chí</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            title="Huỷ"
            aria-label="Huỷ"
            className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-98 disabled:opacity-50"
          >
            Huỷ
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onSubmit}
            disabled={isSubmitting || (isEditing && !isDirty)}
            title={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu'}
            aria-label={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu'}
            className="bg-accent hover:bg-accent-strong flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold text-white shadow-2xs transition active:scale-98 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Lưu
          </Button>
        </div>
      </div>
    </div>
  );
}
