'use client';

import { Lightbulb } from 'lucide-react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';

import type { EffectiveClassItem } from '../hooks/use-program-create';

interface ProgramCreateSyncModalProps {
  code: string;
  effectiveClasses: EffectiveClassItem[];
  entryCohortNumber: string;
  isClassCodesCustomized: boolean;
  isOpen: boolean;
  isSubmitting: boolean;
  name: string;
  onApplyAll: () => void;
  onClose: () => void;
  onConfirmWithoutSync: () => void;
  suggestedClassCodes: string[];
  suggestions: {
    suggestedCode?: string;
    suggestedCohort?: string;
    suggestedName?: string;
    targetCohort?: string;
  };
}

export function ProgramCreateSyncModal({
  code,
  effectiveClasses,
  entryCohortNumber,
  isClassCodesCustomized,
  isOpen,
  isSubmitting,
  name,
  onApplyAll,
  onClose,
  onConfirmWithoutSync,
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
      description="Một số thông tin tên, mã hoặc lớp học chưa đồng bộ theo khóa tuyển sinh KSTN. Bạn có muốn tiếp tục tạo chương trình mà không áp dụng gợi ý?"
      confirmText="Vẫn tạo chương trình"
      cancelText="Quay lại chỉnh sửa"
      maxWidth="md"
    >
      <div className="mt-3.5 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs text-slate-700">
        <div className="font-semibold text-slate-800">Chi tiết các mục chưa đồng bộ:</div>
        <ul className="space-y-2.5">
          {suggestions.suggestedName && suggestions.suggestedName !== name.trim() && (
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
              <div>
                <span className="text-slate-600">Tên chương trình: </span>
                <strong className="text-slate-900">{name || '(Chưa nhập)'}</strong>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                  <strong className="font-semibold text-slate-700">
                    {suggestions.suggestedName}
                  </strong>
                </div>
              </div>
            </li>
          )}
          {suggestions.suggestedCode && suggestions.suggestedCode !== code.trim().toUpperCase() && (
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
              <div>
                <span className="text-slate-600">Mã chương trình: </span>
                <strong className="font-mono text-slate-900">{code || '(Chưa có)'}</strong>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                  <strong className="font-mono font-semibold text-slate-700">
                    {suggestions.suggestedCode}
                  </strong>
                </div>
              </div>
            </li>
          )}
          {suggestions.suggestedCohort &&
            suggestions.suggestedCohort !== entryCohortNumber.trim() && (
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div>
                  <span className="text-slate-600">Khóa áp dụng: </span>
                  <strong className="text-slate-900">K{entryCohortNumber}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý:{' '}
                    <strong className="font-semibold text-slate-700">
                      K{suggestions.suggestedCohort}
                    </strong>
                  </div>
                </div>
              </li>
            )}
          {mismatchedClassesCount > 0 && (
            <li className="flex items-start gap-2.5">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
              <div>
                <span className="text-slate-600">Mã lớp học: </span>
                <strong className="text-slate-900">{mismatchedClassesCount} lớp</strong> chưa đồng
                bộ theo khóa K{suggestions.targetCohort}
              </div>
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
