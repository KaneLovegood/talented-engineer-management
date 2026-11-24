import type { NotificationResponse } from '@/features/notifications/types/notifications.types';

/** Resolves the staff target dashboard href for a notification item. */
export function resolveStaffNotificationHref(notif: NotificationResponse): string {
  const data = notif.data;

  if (data?.applicationId) {
    const appId = String(data.applicationId);
    const cycleId = data.cycleId ? String(data.cycleId) : null;
    if (cycleId) {
      if (notif.type === 'APPLICATION_SUBMITTED') {
        return `/dashboard/admission-cycles/${encodeURIComponent(cycleId)}/applications?appTab=pending`;
      }
      return `/dashboard/admission-cycles/${encodeURIComponent(cycleId)}/applications?id=${encodeURIComponent(appId)}`;
    }
    return `/dashboard/applications?id=${encodeURIComponent(appId)}`;
  }

  if (
    notif.type === 'CYCLE_PROPOSAL_SUBMITTED' ||
    notif.type === 'CYCLE_PROPOSAL_FORWARDED' ||
    notif.type === 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR' ||
    notif.type === 'CYCLE_PROPOSAL_REJECTED' ||
    notif.type === 'CYCLE_PROPOSAL_DECIDED_BY_RECTOR' ||
    notif.type === 'CYCLE_PROPOSAL_RESULT_RETURNED' ||
    notif.type === 'CYCLE_PROPOSAL_PUBLISHED'
  ) {
    const classId = data?.classId ? String(data.classId) : null;
    const programId = data?.programId ? String(data.programId) : null;
    if (classId && programId) {
      return `/dashboard/programs/${encodeURIComponent(programId)}/classes/${encodeURIComponent(classId)}`;
    }
    if (data?.cycleId) {
      return `/dashboard/admission-cycles/${encodeURIComponent(String(data.cycleId))}`;
    }
    return '/dashboard/final-results';
  }

  if (notif.type === 'RULE_SET_ACCESS_REQUESTED') {
    const ruleSetId = data?.ruleSetId ? String(data.ruleSetId) : null;
    if (ruleSetId) {
      return `/dashboard/scoring?id=${encodeURIComponent(ruleSetId)}&modal=share`;
    }
    if (data?.actionUrl) {
      const url = String(data.actionUrl);
      const separator = url.includes('?') ? '&' : '?';
      return url.includes('modal=') ? url : `${url}${separator}modal=share`;
    }
    return '/dashboard/scoring';
  }

  if (data?.actionUrl) {
    return String(data.actionUrl);
  }
  if (data?.ruleSetId) {
    return `/dashboard/scoring?id=${encodeURIComponent(String(data.ruleSetId))}`;
  }
  if (data?.cycleId) {
    return `/dashboard/admission-cycles/${encodeURIComponent(String(data.cycleId))}`;
  }
  if (data?.programId) {
    return `/dashboard/programs/${encodeURIComponent(String(data.programId))}`;
  }

  return '/dashboard/notifications';
}
