import type { ApplicationStatus } from '../achievements/schemas/application.schema';

export const ROSTER_CYCLE_TYPES = ['PROMOTION', 'COMPLETION'] as const;
export type RosterCycleType = (typeof ROSTER_CYCLE_TYPES)[number];
export type ManagedCycleType = 'ADMISSION' | RosterCycleType;

/**
 * PROMOTION and COMPLETION cycles review every student already enrolled in the
 * program, so their applicant list is created by the system when the cycle opens
 * instead of by students registering.
 */
export function isRosterCycleType(type: string): type is RosterCycleType {
  return (ROSTER_CYCLE_TYPES as readonly string[]).includes(type);
}

/** Application statuses that still need a reviewer conclusion. */
export const UNDECIDED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'DRAFT',
  'PENDING',
  'NEEDS_SUPPLEMENT',
];

/** Personal admission drafts have never entered review and do not block manual end. */
export const PENDING_SUBMITTED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
];

export const EARLY_END_DECISION_REASON = 'Đợt xét tuyển kết thúc sớm';
export const UNSUBMITTED_END_DECISION_REASON = 'Không nộp hồ sơ trong thời hạn của đợt xét duyệt';
export const CLOSED_UNSUBMITTED_DECISION_REASONS = [
  EARLY_END_DECISION_REASON,
  UNSUBMITTED_END_DECISION_REASON,
] as const;
