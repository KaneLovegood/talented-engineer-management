'use client';

import { BookmarkPlus, Eye, MoreHorizontal, Sparkles, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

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
  onOpenPreview,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  setWeight,
  versionNumber,
  weight,
}: CriterionFormHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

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

          {/* Menu thao tác grouping Xem mẫu, Lưu mẫu, Xem thử, Xóa */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-haspopup="true"
              title="Menu thao tác"
              aria-label="Menu thao tác"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none"
            >
              <MoreHorizontal className="size-3.5 text-slate-500" />
              <span>Thao tác</span>
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="border-line animate-in fade-in zoom-in-95 absolute top-full right-0 z-50 mt-1.5 w-44 rounded-xl border bg-white p-1.5 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenTemplatePicker();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <Sparkles className="size-4 text-amber-500" />
                  <span>Áp dụng mẫu</span>
                </button>

                {canCreateTemplate && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isSavingTemplate}
                    onClick={() => {
                      setIsMenuOpen(false);
                      onSaveAsTemplate();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
                  >
                    <BookmarkPlus className="size-4 text-slate-600" />
                    <span>Lưu làm mẫu</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenPreview();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <Eye className="size-4 text-slate-600" />
                  <span>Xem thử</span>
                </button>

                {isEditing && onDelete && (
                  <>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isSubmitting}
                      onClick={() => {
                        setIsMenuOpen(false);
                        onDelete();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                    >
                      <Trash2 className="size-4 text-rose-500" />
                      <span>Xóa tiêu chí</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {isEditing && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={isSubmitting}
              title="Xóa tiêu chí"
              aria-label="Xóa tiêu chí"
              className="flex size-9 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-98 disabled:opacity-50"
            >
              <Trash2 className="size-4.5" />
            </button>
          )}

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            title="Huỷ"
            aria-label="Huỷ"
            className="flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-98 disabled:opacity-50"
          >
            Huỷ
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting || (isEditing && !isDirty)}
            title={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu'}
            aria-label={isEditing && !isDirty ? 'Hiện chưa có thay đổi' : 'Lưu'}
            className="bg-accent hover:bg-accent-strong flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold text-white shadow-2xs transition active:scale-98 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
