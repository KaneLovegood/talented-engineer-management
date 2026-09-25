'use client';

import { Laptop, Smartphone, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';

import { CriterionFormRenderer } from './criterion-form-renderer';

export interface CriterionPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  fields: AchievementAttributeField[];
  layout: CriterionFormLayout;
  criterionName: string;
  criterionDescription?: string;
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
  allowMultipleEvidence?: boolean;
  hasEvidence?: boolean;
}

export function CriterionPreviewModal({
  allowMultipleEvidence,
  criterionDescription,
  criterionName,
  fields,
  hasEvidence,
  isOpen,
  layout,
  isMandatory,
  maxScore,
  onClose,
  weight,
}: CriterionPreviewModalProps) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước form sinh viên"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="border-line bg-bg flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-line flex items-center justify-between border-b bg-white px-5 py-3">
          <div>
            <h3 className="text-accent text-sm font-bold">Xem trước dưới góc nhìn sinh viên</h3>
            <p className="text-[11px] text-slate-500">
              Kiểm tra cách biểu mẫu hiển thị và trải nghiệm nhập liệu của ứng viên.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Device Switcher */}
            <div className="border-line flex items-center rounded-lg border bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setDevice('desktop')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  device === 'desktop'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Laptop className="size-3.5" />
                <span className="hidden sm:inline">Máy tính</span>
              </button>
              <button
                type="button"
                onClick={() => setDevice('mobile')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  device === 'mobile'
                    ? 'bg-accent text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="size-3.5" />
                <span className="hidden sm:inline">Điện thoại</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div
            className={`mx-auto transition-all duration-300 ${
              device === 'mobile'
                ? 'max-w-sm rounded-3xl border-4 border-slate-800 bg-white p-3 shadow-xl'
                : 'max-w-3xl'
            }`}
          >
            <CriterionFormRenderer
              fields={fields}
              layout={layout}
              mode="preview"
              showHeader={true}
              criterionName={criterionName}
              criterionDescription={criterionDescription}
              isMandatory={isMandatory}
              maxScore={maxScore}
              weight={weight}
              allowMultipleEvidence={allowMultipleEvidence}
              showEvidenceUpload={hasEvidence ?? (allowMultipleEvidence !== undefined)}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="border-line flex justify-end border-t bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="bg-accent hover:bg-accent-strong rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-98"
          >
            Đóng xem trước
          </button>
        </div>
      </div>
    </div>
  );
}
