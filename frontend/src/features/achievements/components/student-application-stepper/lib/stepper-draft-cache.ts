import { criterionHasApprovedDeclaration } from '@/features/achievements/lib/criterion-declaration-limit';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';
import type { PendingCriterionSelection } from '@/features/scoring/utils/criterion-preview';

import { resolveDeclaredDraftRevision } from './stepper-helpers';
import type { CachedApplicationDraft } from './stepper-types';

export function hasCachedDraftRevision(
  draft: CachedApplicationDraft | null | undefined,
): draft is CachedApplicationDraft & { draftRevision: number } {
  return Number.isSafeInteger(draft?.draftRevision) && (draft?.draftRevision ?? -1) >= 0;
}

export function readCachedApplicationDraft(cacheKey: string): CachedApplicationDraft | null {
  try {
    const raw = localStorage.getItem(cacheKey);
    const draft = raw ? (JSON.parse(raw) as CachedApplicationDraft | null) : null;
    if (hasCachedDraftRevision(draft)) {
      return draft;
    }
    // Legacy data has no provable base revision and must never borrow the server's.
    localStorage.removeItem(cacheKey);
  } catch {
    // An unreadable cache cannot seed an editable form.
  }
  return null;
}

/** Only restore a snapshot whose base is current or reconciled by declaration writes. */
export function restoreCachedApplicationDraft(input: {
  application: StudentApplication;
  cacheKey: string;
  canEditSubmitted: boolean;
  pending: PendingCriterionSelection[];
}): CachedApplicationDraft | null {
  const { application, cacheKey, canEditSubmitted, pending } = input;
  const parsed = readCachedApplicationDraft(cacheKey);
  if (!parsed) {
    return null;
  }
  try {
    const canRestore =
      application.status === 'DRAFT' ||
      !application.status ||
      (canEditSubmitted &&
        parsed.applicationStatus === application.status &&
        (parsed.editingSubmitted || application.status === 'NEEDS_SUPPLEMENT'));
    const serverSavedTime = application.lastSavedAt
      ? new Date(application.lastSavedAt).getTime()
      : 0;
    const returnedFromDeclaration = pending.some((item) => item.createdAt >= (parsed.savedAt ?? 0));
    const matchesServer =
      typeof application.draftRevision !== 'number' ||
      parsed.draftRevision === application.draftRevision ||
      resolveDeclaredDraftRevision(parsed.draftRevision, application.draftRevision, pending) !==
        undefined;
    if (
      !canRestore ||
      !matchesServer ||
      (parsed.savedAt &&
        serverSavedTime &&
        parsed.savedAt < serverSavedTime &&
        !returnedFromDeclaration)
    ) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    if (!returnedFromDeclaration) {
      return parsed;
    }
    const restored = {
      ...parsed,
      savedAt: Math.max(Date.now(), serverSavedTime),
      selections: { ...parsed.selections },
    };
    for (const item of pending) {
      if (!criterionHasApprovedDeclaration(application.selections ?? [], item.criterionCode)) {
        restored.selections[item.criterionCode] = item.achievementIds;
      }
    }
    localStorage.setItem(cacheKey, JSON.stringify(restored));
    return restored;
  } catch {
    return null;
  }
}
