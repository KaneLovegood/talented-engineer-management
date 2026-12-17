import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

function normalizeScalar(value: unknown, fieldType?: string): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeScalar(item)).filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => [key, normalizeScalar(val)] as const)
      .filter(([, val]) => val !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (fieldType === 'number' && trimmed !== '' && Number.isFinite(Number(trimmed))) {
      return Number(trimmed);
    }
    return trimmed;
  }
  return value;
}

function projectComparableAttributes(
  item: StudentAchievement,
  criterion?: Pick<ActiveCycleCriterion, 'inputSchema'>,
): string {
  const nonFileFields = (criterion?.inputSchema ?? []).filter((f) => f.type !== 'file');
  const raw = item.attributes ?? {};
  const entries = nonFileFields.length
    ? nonFileFields.map(
        (field) => [field.key, normalizeScalar(raw[field.key], field.type)] as const,
      )
    : Object.entries(raw).map(([key, val]) => [key, normalizeScalar(val)] as const);

  const normalized = entries
    .filter(([, val]) => val !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(Object.fromEntries(normalized));
}

function sortedEvidenceIds(item: StudentAchievement): string[] {
  return [...new Set((item.evidence ?? []).map((file) => file.fileId).filter(Boolean))].sort();
}

/**
 * Finds an existing declaration under the active criterion that has identical
 * ID or identical projected attributes, scalar fields, and attached evidence files.
 */
export function findEquivalentCriterionDeclaration(
  candidate: StudentAchievement,
  existingDeclarations: readonly StudentAchievement[],
  criterion?: Pick<ActiveCycleCriterion, 'achievementTypeId' | 'inputSchema'>,
): StudentAchievement | null {
  const candidateFiles = sortedEvidenceIds(candidate);
  const candidateAttrs = projectComparableAttributes(candidate, criterion);

  for (const existing of existingDeclarations) {
    if (existing.id === candidate.id) {
      return existing;
    }
    if (
      candidate.achievementType?.id &&
      existing.achievementType?.id &&
      candidate.achievementType.id !== existing.achievementType.id
    ) {
      continue;
    }
    if ((existing.numericValue ?? null) !== (candidate.numericValue ?? null)) {
      continue;
    }
    if ((existing.textValue?.trim() ?? null) !== (candidate.textValue?.trim() ?? null)) {
      continue;
    }
    if ((existing.level?.trim() ?? null) !== (candidate.level?.trim() ?? null)) {
      continue;
    }
    if (projectComparableAttributes(existing, criterion) !== candidateAttrs) {
      continue;
    }
    const existingFiles = sortedEvidenceIds(existing);
    if (
      existingFiles.length === candidateFiles.length &&
      existingFiles.every((fileId, idx) => fileId === candidateFiles[idx])
    ) {
      return existing;
    }
  }
  return null;
}
