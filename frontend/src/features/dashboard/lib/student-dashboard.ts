import { deriveStudentApplicationState } from '@/features/achievements/lib/student-application-state';
import { studentApplicationCurrentHref } from '@/features/achievements/lib/student-application-target';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

export const APPROVED_STATUSES = new Set(['APPROVED', 'CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED']);

export function latestApplicationsByCycle(applications: StudentApplication[]) {
  const current = new Map<string, StudentApplication>();
  for (const application of applications) {
    const key = application.cycleId.toLowerCase();
    const known = current.get(key);
    if (!known || application.attemptNumber > known.attemptNumber) {
      current.set(key, application);
    }
  }
  return current;
}

export function isOpenCycle(cycle: ActiveCycle, now: number) {
  return (
    (!cycle.status || cycle.status === 'IN_PROGRESS') &&
    !cycle.isExpired &&
    !cycle.endedAt &&
    new Date(cycle.applicationStartAt).getTime() <= now &&
    new Date(cycle.applicationEndAt).getTime() > now
  );
}

export function applicationDetails(application: StudentApplication, cycle?: ActiveCycle) {
  return {
    name:
      application.cycleName && application.cycleName !== 'Đợt xét tuyển KSTN'
        ? application.cycleName
        : cycle?.name || application.cycleName || 'Đợt xét tuyển KSTN',
    program:
      application.programName && application.programName !== 'Chương trình KSTN'
        ? application.programName
        : cycle?.programName || application.programName || 'Chương trình Kỹ sư Tài năng',
    faculty: application.facultyName || cycle?.facultyName,
  };
}

export function applicationViewHref(application: StudentApplication) {
  return `/dashboard/applications?id=${encodeURIComponent(application.id || application.cycleId)}&cycleId=${encodeURIComponent(application.cycleId)}`;
}

export function applicationNextAction(
  application: StudentApplication,
  cycle: ActiveCycle | undefined,
  isCurrent: boolean,
  now: number,
) {
  if (!cycle || !isCurrent || !isOpenCycle(cycle, now)) {
    return null;
  }
  const state = deriveStudentApplicationState({ application, cycle, now, profileComplete: true });
  if (!state.canEdit || state.isIntakeBlocked) {
    return null;
  }
  const href = studentApplicationCurrentHref(application.cycleId);
  if (state.mode === 'CRITERIA_RESUBMISSION') {
    return { href, label: 'Cập nhật tiêu chí', priority: 0 };
  }
  if (state.mode === 'SUPPLEMENT') {
    return { href, label: 'Bổ sung hồ sơ', priority: 0 };
  }
  if (state.mode === 'DRAFT') {
    return { href, label: 'Tiếp tục hồ sơ', priority: 1 };
  }
  return null;
}

export function applicationSupplementReason(application: StudentApplication) {
  const reasons = [
    application.decisionReason,
    application.reviewerComment,
    ...application.selections.flatMap((selection) =>
      (selection.items ?? []).map((item) =>
        item.reviewStatus === 'NEEDS_SUPPLEMENT' && typeof item.reviewerComment === 'string'
          ? item.reviewerComment
          : null,
      ),
    ),
  ].filter((reason): reason is string => Boolean(reason?.trim()));
  return [...new Set(reasons)].join(' · ');
}
