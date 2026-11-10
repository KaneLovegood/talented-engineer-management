'use client';

import { Eye, Lightbulb } from 'lucide-react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';

import type { EffectiveClassItem } from '../hooks/use-program-create';

interface ProgramCreateSyncModalProps {
  code: string;
  description: string;
  effectiveClasses: EffectiveClassItem[];
  entryCohortNumber: string;
  isClassCodesCustomized: boolean;
  isOpen: boolean;
  isSubmitting: boolean;
  name: string;
  onApplyAll: () => void;
  onClose: () => void;
  onConfirmWithoutSync: () => void;
  onReview: (field?: string) => void;
  suggestedClassCodes: string[];
  suggestions: {
    isDescriptionMismatched?: boolean;
    suggestedCode?: string;
    suggestedCohort?: string;
    suggestedDescription?: string;
    suggestedName?: string;
    targetCohort?: string;
  };
}

export function ProgramCreateSyncModal({
  code,
  description,
  effectiveClasses,
  entryCohortNumber,
  isClassCodesCustomized,
  isOpen,
  isSubmitting,
  name,
  onApplyAll,
  onClose,
  onConfirmWithoutSync,
  onReview,
  suggestedClassCodes,
  suggestions,
}: ProgramCreateSyncModalProps) {
  const mismatchedClassesCount = isClassCodesCustomized
    ? effectiveClasses.filter(
        ({ code: classCode }, i) => suggestedClassCodes[i] && classCode !== suggestedClassCodes[i],
      ).length
    : 0;

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirmWithoutSync}
      isLoading={isSubmitting}
      variant="warning"
      title="Lưu ý đồng bộ thông tin"
      description="Một số thông tin (tên, mã, lớp học hoặc mô tả) chưa đồng bộ với Khoa, Ngành và Khóa đã chọn. Bạn có muốn bỏ qua để tiếp tục tạo hay chọn xem lại?"
      confirmText="Bỏ qua & Tiếp tục"
      cancelText="Xem lại"
      maxWidth="md"
    >
      <div className="mt-3.5 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs text-slate-700">
        <div className="font-semibold text-slate-800">Chi tiết các mục chưa đồng bộ:</div>
        <ul className="space-y-3">
          {suggestions.suggestedName && suggestions.suggestedName !== name.trim() && (
            <li className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div className="min-w-0 flex-1">
                  <span className="text-slate-600">Tên chương trình: </span>
                  <strong className="text-slate-900">{name || '(Chưa nhập)'}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-semibold text-slate-700">
                      {suggestions.suggestedName}
                    </strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReview('name')}
                className="text-drive-blue inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold hover:underline"
              >
                <Eye className="size-3" />
                <span>Xem vị trí</span>
              </button>
            </li>
          )}

          {suggestions.suggestedCode && suggestions.suggestedCode !== code.trim().toUpperCase() && (
            <li className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div className="min-w-0 flex-1">
                  <span className="text-slate-600">Mã chương trình: </span>
                  <strong className="font-mono text-slate-900">{code || '(Chưa có)'}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-mono font-semibold text-slate-700">
                      {suggestions.suggestedCode}
                    </strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReview('code')}
                className="text-drive-blue inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold hover:underline"
              >
                <Eye className="size-3" />
                <span>Xem vị trí</span>
              </button>
            </li>
          )}

          {suggestions.suggestedCohort &&
            suggestions.suggestedCohort !== entryCohortNumber.trim() && (
              <li className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div className="min-w-0 flex-1">
                    <span className="text-slate-600">Khóa áp dụng: </span>
                    <strong className="text-slate-900">K{entryCohortNumber}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý:{' '}
                      <strong className="font-semibold text-slate-700">
                        K{suggestions.suggestedCohort}
                      </strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReview('cohort')}
                  className="text-drive-blue inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold hover:underline"
                >
                  <Eye className="size-3" />
                  <span>Xem vị trí</span>
                </button>
              </li>
            )}

          {suggestions.isDescriptionMismatched && (
            <li className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div className="min-w-0 flex-1">
                  <span className="text-slate-600">Mô tả chương trình: </span>
                  <p className="line-clamp-2 text-slate-800 italic">
                    {description ? `"${description}"` : '(Chưa có mô tả)'}
                  </p>
                  {suggestions.suggestedDescription && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                      <span className="line-clamp-2 font-medium text-slate-700">
                        {suggestions.suggestedDescription}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReview('description')}
                className="text-drive-blue inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold hover:underline"
              >
                <Eye className="size-3" />
                <span>Xem vị trí</span>
              </button>
            </li>
          )}

          {mismatchedClassesCount > 0 && (
            <li className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div className="min-w-0 flex-1">
                  <span className="text-slate-600">Mã lớp học: </span>
                  <strong className="text-slate-900">{mismatchedClassesCount} lớp</strong> chưa đồng
                  bộ theo khóa K{suggestions.targetCohort}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onReview('classes')}
                className="text-drive-blue inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold hover:underline"
              >
                <Eye className="size-3" />
                <span>Xem vị trí</span>
              </button>
            </li>
          )}
        </ul>

        <div className="border-t border-slate-200/80 pt-3">
          <button
            type="button"
            onClick={onApplyAll}
            className="text-drive-blue inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 py-2 text-xs font-semibold shadow-2xs transition-colors hover:bg-blue-50"
          >
            <Lightbulb className="size-3.5 text-amber-500" />
            Đồng bộ tất cả & Tạo ngay
          </button>
        </div>
      </div>
    </ConfirmationModal>
  );
}
