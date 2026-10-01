import type {
  ActiveCycleCriterion,
  StudentApplicationSelection,
} from '@/features/achievements/types/achievement.types';

export function includeHistoricalApplicationCriteria(
  currentCriteria: ActiveCycleCriterion[],
  selections: StudentApplicationSelection[],
): ActiveCycleCriterion[] {
  const result = [...currentCriteria];
  const knownCodes = new Set(result.map((criterion) => criterion.code));
  for (const selection of selections) {
    if (knownCodes.has(selection.criterionCode)) {
      continue;
    }
    knownCodes.add(selection.criterionCode);
    result.push({
      code: selection.criterionCode,
      condition: selection.criterionCondition ?? '',
      evidence: '',
      isMandatory: selection.isMandatory === true,
      name: selection.criterionName ?? selection.criterionCode,
      pointsDescription: '',
      requiresStudentSelection: true,
    });
  }
  return result;
}
