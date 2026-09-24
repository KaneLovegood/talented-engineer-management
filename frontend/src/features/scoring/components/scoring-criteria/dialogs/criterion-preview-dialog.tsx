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
      className="hover:bg-accent-strong/45 fixed inset-0 z-50 grid place-items-center p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Xem form sinh viên - ${criterion.name}`}
        onMouseDown={(event) => event.stopPropagation()}
        className="border-line-strong flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
      >
        <header className="border-line flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="text-fg text-base font-bold">Xem trước form nộp của sinh viên</h2>
            <p className="text-fg-subtle mt-0.5 text-xs">
              Tiêu chí: <strong>{criterion.name}</strong>
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng xem trước"
            onClick={onClose}
            className="hover:bg-surface-2 focus-visible:ring-accent/35 grid size-9 place-items-center rounded-lg focus-visible:ring-1"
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
            layout={criterion.formLayout}
          />
        </div>

        <footer className="border-line bg-bg flex justify-end border-t px-5 py-3">
          <Button
            type="button"
            onClick={onClose}
            className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white"
          >
            Đóng
          </Button>
        </footer>
      </div>
    </div>
  );
}
