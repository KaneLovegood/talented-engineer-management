'use client';

import { BookmarkPlus, Check, Eye, LoaderCircle, Menu, Sparkles, X } from 'lucide-react';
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
  hasMaxScoreCap?: boolean;
  maxScore?: number;
  calculatedTheoreticalMax?: number | null;
  weight?: number;
  setWeight?: (w: number) => void;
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

          {/* Hamburger Menu grouping Xem mẫu, Lưu mẫu, Xem thử */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-haspopup="true"
              title="Menu tùy chọn"
              aria-label="Menu tùy chọn tiêu chí"
              className="hover:text-accent flex size-9 items-center justify-center rounded-lg border border-transparent text-slate-700 transition hover:border-slate-200 hover:bg-slate-100 active:scale-98"
            >
              <Menu className="size-5" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="border-line animate-in fade-in zoom-in-95 absolute top-full right-0 z-50 mt-1.5 w-44 rounded-xl border bg-white p-1.5 shadow-lg"
              >
                {!isEditing && (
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
                    <span>Xem mẫu</span>
                  </button>
                )}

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
                    <span>Lưu mẫu</span>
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
              </div>
            )}
          </div>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            title="Hủy"
            aria-label="Hủy"
            className="hover:text-danger flex size-9 items-center justify-center rounded-lg border border-transparent text-slate-700 transition hover:border-slate-200 hover:bg-slate-100 active:scale-98 disabled:opacity-50"
          >
            <X className="size-5" />
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            title={isEditing ? 'Lưu thay đổi' : 'Lưu tiêu chí'}
            aria-label={isEditing ? 'Lưu thay đổi' : 'Lưu tiêu chí'}
            className="text-accent hover:border-accent/30 hover:bg-accent/10 hover:text-accent-strong flex size-9 items-center justify-center rounded-lg border border-transparent transition active:scale-98 disabled:opacity-50"
          >
            {isSubmitting ? (
              <LoaderCircle className="size-5 animate-spin" />
            ) : (
              <Check className="size-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
