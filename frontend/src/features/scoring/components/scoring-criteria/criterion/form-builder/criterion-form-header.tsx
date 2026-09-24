'use client';

import { ArrowLeft, BookmarkPlus, Check, Eye, LoaderCircle, Plus, Sparkles, X } from 'lucide-react';
import React from 'react';

import type { FormBuilderTab } from './form-layout.types';

export interface CriterionFormHeaderProps {
  ruleSetName?: string;
  versionNumber?: number;
  isEditing: boolean;
  activeTab: FormBuilderTab;
  onChangeTab: (tab: FormBuilderTab) => void;
  canCreateTemplate: boolean;
  isSavingTemplate: boolean;
  isSubmitting: boolean;
  onOpenTemplatePicker: () => void;
  onSaveAsTemplate: () => void;
  onOpenPreview: () => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CriterionFormHeader({
  activeTab,
  canCreateTemplate,
  isEditing,
  isSavingTemplate,
  isSubmitting,
  onChangeTab,
  onClose,
  onOpenPreview,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  versionNumber,
}: CriterionFormHeaderProps) {
  return (
    <div
      role="region"
      aria-label="Thanh điều hướng tiêu chí"
      className="border-line sticky top-16 z-20 border-b bg-white/95 px-4 py-2.5 shadow-2xs backdrop-blur-sm sm:px-6"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Back & Title info */}
        <div>
          <button
            type="button"
            onClick={onClose}
            className="hover:text-accent flex items-center gap-1 text-xs text-slate-500 transition"
          >
            <ArrowLeft className="size-3.5" />
            <span>
              {ruleSetName
                ? `${ruleSetName}${versionNumber ? ` · Phiên bản ${versionNumber}` : ''}`
                : 'Quay lại danh sách'}
            </span>
          </button>
          <h1 className="text-accent mt-0.5 text-base font-bold sm:text-lg">
            {isEditing ? 'Chỉnh sửa tiêu chí đánh giá' : 'Tạo mới tiêu chí đánh giá'}
          </h1>
        </div>

        {/* Center: Tabs (Google Forms style with system theme) */}
        <div className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-100/90 p-1">
          <button
            type="button"
            onClick={() => onChangeTab('form')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'form'
                ? 'bg-accent text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Biểu mẫu
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('settings')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'settings'
                ? 'bg-accent text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cài đặt
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {!isEditing && (
            <button
              type="button"
              onClick={onOpenTemplatePicker}
              title="Bắt đầu từ mẫu tiêu chí có sẵn trong thư viện"
              className="hover:text-accent flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Sparkles className="size-3.5 text-amber-500" />
              <span className="hidden sm:inline">Từ mẫu</span>
            </button>
          )}

          {canCreateTemplate && (
            <button
              type="button"
              disabled={isSavingTemplate}
              onClick={onSaveAsTemplate}
              title="Lưu tiêu chí này thành mẫu tái sử dụng"
              className="hover:text-accent flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
            >
              <BookmarkPlus className="size-3.5 text-slate-500" />
              <span className="hidden sm:inline">Lưu mẫu</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPreview}
            title="Xem trước dưới góc nhìn sinh viên"
            className="border-accent/30 bg-accent/5 text-accent hover:bg-accent/10 flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition"
          >
            <Eye className="size-3.5" />
            <span>Xem trước</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="size-3.5" />
            <span className="hidden sm:inline">Hủy</span>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isSubmitting}
            className="bg-accent hover:bg-accent-strong flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs transition active:scale-98 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <LoaderCircle className="size-3.5 animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : isEditing ? (
              <>
                <Check className="size-3.5" />
                <span>Lưu thay đổi</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Tạo tiêu chí</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
