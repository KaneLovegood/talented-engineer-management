import type { RuleSetVersion, ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import type { WizardStep } from './wizard.types';

const SCORING_DASHBOARD_PATH = '/dashboard/scoring';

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

/** Resolves initial step: `1` without `ruleSetId`, else `urlStep` -> `savedStep` -> `2 | 3`. */
export function resolveInitialWizardStep(params: {
  urlStep?: WizardStep;
  savedStep?: WizardStep | null;
  hasRuleSetId: boolean;
  criteriaCount: number;
}): WizardStep {
  if (!params.hasRuleSetId) {
    return 1;
  }
  return params.urlStep ?? params.savedStep ?? (params.criteriaCount === 0 ? 2 : 3);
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
