import type { RuleSetVersion, ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import type { WizardStep } from './wizard.types';

const SCORING_DASHBOARD_PATH = '/dashboard/scoring';

export const STEP2_UNLOCK_REQUIRED_MESSAGE =
  'Hoàn tất đầy đủ thông tin ở Bước 1 (Tên, Khoa, Ngành, Khóa áp dụng) để mở khóa Bước 2.';
export const STEP3_UNLOCK_REQUIRED_MESSAGE = 'Thêm ít nhất 1 tiêu chí ở Bước 2 để mở khóa Bước 3.';
export const STEP3_REQUIRES_STEP1_AND_2_MESSAGE =
  'Hoàn tất Bước 1 và thêm ít nhất 1 tiêu chí ở Bước 2 để mở khóa Bước 3.';

export interface WizardStepAccess {
  canAccessStep2: boolean;
  canAccessStep3: boolean;
  step2LockedReason: string | null;
  step3LockedReason: string | null;
}

/** Computes sequential unlock state: Step 1 -> Step 2 (valid info) -> Step 3 (>= 1 criterion). */
export function getWizardStepAccess(params: {
  isStep1Complete: boolean;
  hasRuleSetId: boolean;
  criteriaCount: number;
}): WizardStepAccess {
  const canAccessStep2 = params.isStep1Complete;
  const canAccessStep3 = canAccessStep2 && params.hasRuleSetId && params.criteriaCount > 0;

  let step3LockedReason: string | null = null;
  if (!canAccessStep2) {
    step3LockedReason = STEP3_REQUIRES_STEP1_AND_2_MESSAGE;
  } else if (!canAccessStep3) {
    step3LockedReason = STEP3_UNLOCK_REQUIRED_MESSAGE;
  }

  return {
    canAccessStep2,
    canAccessStep3,
    step2LockedReason: canAccessStep2 ? null : STEP2_UNLOCK_REQUIRED_MESSAGE,
    step3LockedReason,
  };
}

/** Parses a raw query-string step into a valid `WizardStep` (`1 | 2 | 3`) or `undefined`. */
export function parseWizardStepParam(rawStep: string | null | undefined): WizardStep | undefined {
  switch (rawStep?.trim()) {
    case '1':
      return 1;
    case '2':
      return 2;
    case '3':
      return 3;
    default:
      return undefined;
  }
}

/** Returns `true` when a manageable non-system rule set is on a single `v1 DRAFT`. */
export function shouldResumeInCreateWizard(params: {
  isSystemTemplate?: boolean;
  isManageable?: boolean;
  ruleSet?: Pick<ScoringRuleSet, 'isManageable' | 'latestVersion'> | null;
  versions?: ReadonlyArray<Pick<RuleSetVersion, 'versionNumber' | 'status'>>;
}): boolean {
  if (params.isSystemTemplate === true) {
    return false;
  }
  if (params.isManageable === false || params.ruleSet?.isManageable === false) {
    return false;
  }
  if (params.versions !== undefined) {
    return (
      params.versions.length === 1 &&
      params.versions[0].versionNumber === 1 &&
      params.versions[0].status === 'DRAFT'
    );
  }
  const latest = params.ruleSet?.latestVersion;
  if (!latest) {
    return false;
  }
  return latest.versionNumber === 1 && latest.status === 'DRAFT';
}

/** Resolves initial step: `1` without `ruleSetId`, clamped to `2` when Step 3 is locked (0 criteria). */
export function resolveInitialWizardStep(params: {
  urlStep?: WizardStep;
  savedStep?: WizardStep | null;
  hasRuleSetId: boolean;
  criteriaCount: number;
}): WizardStep {
  if (!params.hasRuleSetId) {
    return 1;
  }
  const requested = params.urlStep ?? params.savedStep ?? (params.criteriaCount === 0 ? 2 : 3);
  if (requested === 3 && params.criteriaCount === 0) {
    return 2;
  }
  return requested;
}

/** Builds a canonical `/dashboard/scoring?action=create` URL with optional wizard query params. */
export function buildWizardUrl(
  params: { ruleSetId?: string; versionId?: string; step?: WizardStep } = {},
): string {
  const searchParams = new URLSearchParams({ action: 'create' });
  const ruleSetId = params.ruleSetId?.trim();
  const versionId = params.versionId?.trim();
  if (ruleSetId) {
    searchParams.set('ruleSetId', ruleSetId);
  }
  if (versionId) {
    searchParams.set('versionId', versionId);
  }
  if (params.step !== undefined) {
    searchParams.set('step', String(params.step));
  }
  return `${SCORING_DASHBOARD_PATH}?${searchParams.toString()}`;
}
