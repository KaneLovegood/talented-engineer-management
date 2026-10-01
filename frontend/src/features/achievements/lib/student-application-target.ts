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
  applications: Array<{ cycleId: string; id: string | null }>;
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
      (application) => application.id?.toLowerCase() === normalizedId,
    );
    return match?.id
      ? { applicationId: match.id, cycleId: match.cycleId, kind: 'HISTORY' }
      : { kind: 'NOT_FOUND' };
  }
  if (input.cycleId) {
    return { cycleId: input.cycleId, kind: 'CURRENT' };
  }
  return { kind: 'LIST' };
}
