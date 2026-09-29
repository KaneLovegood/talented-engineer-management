'use client';

import type { CriterionInput, EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionErrorBoundary } from './criterion-error-boundary';
import { ScoringCriterionForm } from './scoring-criterion-form';

export function ScoringCriterionFormDialog({
  criterion,
  existingCriteria,
  ruleSetName,
  versionNumber,
  onClose,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  existingCriteria: EvaluationCriterion[];
  ruleSetName?: string;
  versionNumber?: number;
  onClose: () => void;
  onSave: (
    input: CriterionInput,
    id?: string,
    isPartial?: boolean,
    diff?: Partial<CriterionInput>,
  ) => Promise<void>;
}) {
  return (
    <CriterionErrorBoundary>
      <ScoringCriterionForm
        key={criterion?.id ?? 'new'}
        criterion={criterion}
        existingCriteria={existingCriteria}
        ruleSetName={ruleSetName}
        versionNumber={versionNumber}
        onClose={onClose}
        onSave={onSave}
      />
    </CriterionErrorBoundary>
  );
}
