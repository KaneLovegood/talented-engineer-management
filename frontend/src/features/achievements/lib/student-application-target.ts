export type StudentApplicationTarget =
  | { kind: 'LIST' }
  | { kind: 'PENDING' }
  | { kind: 'NOT_FOUND' }
  | { cycleId: string; kind: 'CURRENT' }
  | { applicationId: string; cycleId: string; kind: 'HISTORY' };

export function studentApplicationCurrentHref(cycleId: string): string {
  return `/dashboard/applications?cycleId=${encodeURIComponent(cycleId)}`;
}

export function resolveStudentApplicationTarget(input: {
  applications: Array<{
    attemptNumber?: number;
    canEdit?: boolean;
    cycleId: string;
    id: string | null;
    requiresCriteriaResubmission?: boolean;
    status?: string;
  }>;
  cycleId: string | null;
  id: string | null;
  isPending: boolean;
}): StudentApplicationTarget {
  if (input.id) {
    if (input.isPending) {
      return { kind: 'PENDING' };
    }
    const normalizedId = input.id.toLowerCase();
    const match = input.applications.find(
      (application) =>
        application.id?.toLowerCase() === normalizedId ||
        application.cycleId?.toLowerCase() === normalizedId,
    );
    if (!match?.id && !match?.cycleId) {
      return { kind: 'NOT_FOUND' };
    }
    const isCurrentAttempt = !input.applications.some(
      (other) =>
        other.cycleId === match.cycleId &&
        other !== match &&
        (other.attemptNumber ?? 0) > (match.attemptNumber ?? 0),
    );
    const isEditableCurrent =
      match.status === 'DRAFT' ||
      (isCurrentAttempt &&
        (match.status === 'NEEDS_SUPPLEMENT' ||
          match.requiresCriteriaResubmission === true ||
          match.canEdit === true));
    if (isEditableCurrent) {
      return { cycleId: match.cycleId, kind: 'CURRENT' };
    }
    return { applicationId: match.id || match.cycleId, cycleId: match.cycleId, kind: 'HISTORY' };
  }
  if (input.cycleId) {
    return { cycleId: input.cycleId, kind: 'CURRENT' };
  }
  return { kind: 'LIST' };
}
