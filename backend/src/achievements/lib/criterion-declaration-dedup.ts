import {
  getActiveAchievementFiles,
  type StudentAchievementFile,
} from '../schemas/student-achievement.schema';

function normalizeComparableValue(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeComparableValue(item)).filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, val]) => [key, normalizeComparableValue(val)] as const)
      .filter(([, val]) => val !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries);
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

function stableComparableJson(value: unknown): string {
  return JSON.stringify(normalizeComparableValue(value) ?? {});
}

export interface ComparableDeclarationCandidate {
  attributes?: Record<string, unknown> | null;
  fileIds?: readonly string[];
  files?: StudentAchievementFile[] | null;
  level?: string | null;
  numericValue?: number | null;
  textValue?: string | null;
}

function extractSortedFileIds(candidate: ComparableDeclarationCandidate): string[] {
  if (Array.isArray(candidate.fileIds)) {
    return [...new Set(candidate.fileIds.filter(Boolean))].sort();
  }
  return [...new Set(getActiveAchievementFiles(candidate).map((f) => f.fileId))].sort();
}

/**
 * Checks whether an incoming criterion declaration has the exact same declared
 * values and active evidence files as an existing declaration in the same cycle/criterion.
 */
export function areCriterionDeclarationsEquivalent(
  existing: ComparableDeclarationCandidate,
  incoming: ComparableDeclarationCandidate,
): boolean {
  if ((existing.numericValue ?? null) !== (incoming.numericValue ?? null)) {
    return false;
  }
  if ((existing.textValue?.trim() ?? null) !== (incoming.textValue?.trim() ?? null)) {
    return false;
  }
  if ((existing.level?.trim() ?? null) !== (incoming.level?.trim() ?? null)) {
    return false;
  }
  if (
    stableComparableJson(existing.attributes ?? {}) !==
    stableComparableJson(incoming.attributes ?? {})
  ) {
    return false;
  }

  const existingFiles = extractSortedFileIds(existing);
  const incomingFiles = extractSortedFileIds(incoming);
  if (existingFiles.length !== incomingFiles.length) {
    return false;
  }
  return existingFiles.every((fileId, idx) => fileId === incomingFiles[idx]);
}
