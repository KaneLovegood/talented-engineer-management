'use client';

import { BookCopy, BookPlus, Eye, Languages, MoreVertical, Trash2 } from 'lucide-react';
import React from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';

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

  const renderWeightControl = () =>
    setWeight ? (
      <input
        type="number"
        min={0.1}
        step={0.1}
        value={weight ?? 1}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          setWeight(Number.isNaN(val) || val <= 0 ? 1 : val);
        }}
        className="border-line/80 bg-surface text-fg focus:border-accent focus:ring-accent/20 h-6 w-12 rounded-md border px-1 text-center font-mono text-xs font-semibold outline-none focus:ring-1"
        title="Cấu hình trọng số tiêu chí"
        aria-label="Cấu hình trọng số tiêu chí"
      />
    ) : (
      <span className="text-fg font-mono font-semibold tabular-nums">{weight ?? 1}</span>
    );

  return (
    <div
      role="region"
      aria-label="Thanh điều hướng tiêu chí"
      className="border-line/70 bg-surface/95 sticky top-16 z-20 shrink-0 border-b backdrop-blur-sm lg:static lg:z-auto"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2.5 px-4 sm:gap-3 sm:px-6 lg:px-8">
        {/* Left: Back button & Title info */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <BackButton
            className={isSubmitting ? 'pointer-events-none opacity-45' : undefined}
            onClick={() => {
              if (!isSubmitting) {
                onClose();
              }
            }}
            title="Quay lại danh sách tiêu chí"
          />
          <div className="min-w-0">
            {ruleSetName ? (
              <div className="text-fg-muted hidden items-center gap-1.5 text-xs sm:flex">
                <span className="max-w-xs truncate font-medium md:max-w-sm">{ruleSetName}</span>
                {versionNumber ? (
                  <span className="text-fg-subtle shrink-0 font-mono text-xs">
                    · v{versionNumber}
                  </span>
                ) : null}
              </div>
            ) : null}
            <h1 className="text-fg truncate text-sm font-semibold sm:text-base">
              {isEditing ? 'Chỉnh sửa tiêu chí' : 'Tạo tiêu chí'}
            </h1>
          </div>
        </div>

        {/* Right: Metrics pill, quick Preview, grouped Overflow Menu, primary Save */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {/* Desktop unified metrics pill */}
          <div className="bg-surface-2/80 text-fg-muted mr-1 hidden h-8.5 items-center gap-2 rounded-full px-3 text-xs sm:inline-flex">
            <div className="flex items-center gap-1.5">
              <span>Trọng số:</span>
              {renderWeightControl()}
            </div>
            <span className="bg-line/80 h-3.5 w-px" aria-hidden="true" />
            <div
              className="flex items-center gap-1 whitespace-nowrap"
              title="Tổng điểm tối đa của tiêu chí"
            >
              <span>Tổng:</span>
              <span className="text-fg font-mono font-semibold tabular-nums">
                {effectiveMaxScore} đ
              </span>
            </div>
          </div>

          {/* Frequent action: Preview form (Google Forms Eye icon) */}
          <SimpleTooltip content="Xem thử biểu mẫu">
            <button
              type="button"
              onClick={onOpenPreview}
              aria-label="Xem thử biểu mẫu"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/30 flex size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <Eye className="size-4.5" aria-hidden="true" />
            </button>
          </SimpleTooltip>

          {/* Overflow menu: Templates / Reference / Delete */}
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Thêm tùy chọn"
              title="Thêm tùy chọn"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/30 flex size-8.5 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <MoreVertical className="size-4.5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="min-w-[240px] p-1.5">
              <DropdownMenuItem onClick={onOpenTemplatePicker}>
                <BookCopy className="text-fg-muted size-4" aria-hidden="true" />
                <span>Chọn mẫu tiêu chí có sẵn</span>
              </DropdownMenuItem>

              {canCreateTemplate ? (
                <DropdownMenuItem disabled={isSavingTemplate} onClick={onSaveAsTemplate}>
                  <BookPlus className="text-fg-muted size-4" aria-hidden="true" />
                  <span>Lưu tiêu chí này làm mẫu</span>
                </DropdownMenuItem>
              ) : null}

              {onOpenEnglishBenchmark ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={onOpenEnglishBenchmark}>
                    <Languages className="text-accent size-4" aria-hidden="true" />
                    <span>Tra cứu chuẩn tiếng Anh (CEFR)</span>
                  </DropdownMenuItem>
                </>
              ) : null}

              {isEditing && onDelete ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive disabled={isSubmitting} onClick={onDelete}>
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span>Xóa tiêu chí</span>
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="bg-line/70 mx-1 hidden h-5 w-px sm:block" aria-hidden="true" />

          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            onClick={onSubmit}
            disabled={isSubmitting || (isEditing && !isDirty)}
            title={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu tiêu chí'}
            aria-label={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu tiêu chí'}
            className="h-8.5 px-4 sm:px-5"
          >
            Lưu
          </Button>
        </div>
      </div>

      {/* Mobile secondary metrics strip */}
      <div className="border-line/55 bg-surface-2/45 text-fg-muted flex items-center justify-between gap-3 border-t px-4 py-1.5 text-xs sm:hidden">
        <div className="flex items-center gap-1.5">
          <span>Trọng số:</span>
          {renderWeightControl()}
        </div>
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span>Tổng điểm:</span>
          <span className="text-fg font-mono font-semibold tabular-nums">
            {effectiveMaxScore} đ
          </span>
        </div>
      </div>
    </div>
  );
}
