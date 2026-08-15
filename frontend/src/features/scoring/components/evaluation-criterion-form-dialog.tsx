'use client';

import { useEffect } from 'react';

import { CriterionErrorBoundary } from '@/features/scoring/components/criterion-error-boundary';
import { CriterionForm } from '@/features/scoring/components/criterion-form';
import type { CriterionInput, EvaluationCriterion } from '@/features/scoring/types/scoring.types';

export function CriterionFormDialog({
  criterion,
  existingCriteria,
  onClose,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  existingCriteria: EvaluationCriterion[];
  onClose: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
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
        aria-label={criterion ? 'Chỉnh sửa tiêu chí' : 'Thêm tiêu chí đánh giá'}
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-6xl overflow-y-auto rounded-xl"
      >
        <CriterionErrorBoundary>
          <CriterionForm
            key={criterion?.id ?? 'new'}
            criterion={criterion}
            existingCriteria={existingCriteria}
            onCancel={onClose}
            onSave={onSave}
          />
        </CriterionErrorBoundary>
      </div>
    </div>
  );
}
