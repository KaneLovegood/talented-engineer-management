'use client';

import { X } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionStudentFormPreview } from '../criterion/criterion-student-form-preview';

export function CriterionPreviewDialog({
  criterion,
  onClose,
}: {
  criterion: EvaluationCriterion;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Xem form sinh viên - ${criterion.name}`}
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
      >
        <header className="flex items-center justify-between border-b border-[#e0e3e6] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#191c1e]">Xem trước form nộp của sinh viên</h2>
            <p className="mt-0.5 text-xs text-[#62656f]">
              Tiêu chí: <strong>{criterion.name}</strong>
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng xem trước"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          <CriterionStudentFormPreview
            criterionName={criterion.name}
            criterionDescription={criterion.description}
            isMandatory={criterion.isMandatory}
            allowMultipleEvidence={criterion.allowMultipleEvidence}
            maxScore={criterion.maxScore}
            weight={criterion.weight}
            fields={criterion.inputSchema ?? []}
          />
        </div>

        <footer className="flex justify-end border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-3">
          <Button
            type="button"
            onClick={onClose}
            className="h-9 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a]"
          >
            Đóng
          </Button>
        </footer>
      </div>
    </div>
  );
}
