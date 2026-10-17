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
  applications: Array<{ cycleId: string; id: string | null; status?: string }>;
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
    if (match.status === 'DRAFT') {
      return { cycleId: match.cycleId, kind: 'CURRENT' };
    }
    return { applicationId: match.id || match.cycleId, cycleId: match.cycleId, kind: 'HISTORY' };
  }
  if (input.cycleId) {
    return { cycleId: input.cycleId, kind: 'CURRENT' };
  }
  return { kind: 'LIST' };
}
