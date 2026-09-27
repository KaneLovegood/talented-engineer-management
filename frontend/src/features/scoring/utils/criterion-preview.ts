import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { normalizeFormLayout } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/form-layout.adapter';
import type {
  CriterionFormLayout,
  CriterionScoringConfig,
  EvaluationCriterion,
} from '@/features/scoring/types/scoring.types';

export const CRITERION_PREVIEW_STORAGE_KEY = 'kstn_criterion_preview_draft';

export interface CriterionPreviewDraftData {
  id?: string;
  code?: string;
  fields: AchievementAttributeField[];
  layout?: CriterionFormLayout | null;
  criterionName: string;
  criterionDescription?: string;
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
  scoring?: CriterionScoringConfig;
  allowMultipleEvidence?: boolean;
  hasEvidence?: boolean;
  timestamp?: number;
}

export function openCriterionPreviewTab(data: CriterionPreviewDraftData) {
  const fields = data.fields ?? [];
  const normalizedLayout = normalizeFormLayout(data.layout, fields);

  const payload: CriterionPreviewDraftData = {
    ...data,
    fields,
    layout: normalizedLayout,
    timestamp: Date.now(),
  };

  try {
    localStorage.setItem(CRITERION_PREVIEW_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Failed to save preview draft to localStorage:', err);
  }

  window.open('/preview/criterion', '_blank', 'noopener,noreferrer');
}

export function openCriterionPreviewFromCriterion(criterion: EvaluationCriterion) {
  const fields = criterion.inputSchema ?? [];
  const hasEvidence =
    fields.some((f) => f.type === 'file') || criterion.allowMultipleEvidence !== undefined;

  openCriterionPreviewTab({
    id: criterion.id,
    code: criterion.code,
    fields,
    layout: criterion.formLayout,
    criterionName: criterion.name,
    criterionDescription: criterion.description,
    isMandatory: criterion.isMandatory,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    scoring: criterion.scoring,
    allowMultipleEvidence: criterion.allowMultipleEvidence,
    hasEvidence,
  });
}
