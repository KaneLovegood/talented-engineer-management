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
  'AWAITING_SUBMISSION',
  'DRAFT',
  'SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'NEEDS_SUPPLEMENT',
  'RESUBMITTED',
  'SCORED',
];

/** Personal admission drafts have never entered review and do not block manual end. */
export const PENDING_SUBMITTED_APPLICATION_STATUSES: readonly ApplicationStatus[] =
  UNDECIDED_APPLICATION_STATUSES.filter(
    (status) => status !== 'DRAFT' && status !== 'AWAITING_SUBMISSION',
  );

const APPROVED_RESULT_BY_TYPE: Readonly<Record<ManagedCycleType, string>> = {
  ADMISSION: 'ADMITTED',
  COMPLETION: 'COMPLETED',
  PROMOTION: 'PROMOTED',
};

const REJECTED_RESULT_BY_TYPE: Readonly<Record<ManagedCycleType, string>> = {
  ADMISSION: 'NOT_ADMITTED',
  COMPLETION: 'REMOVED',
  PROMOTION: 'REMOVED',
};

/**
 * The single source of truth for what a reviewer decision means per cycle type.
 * `PROMOTED` is kept for backwards compatibility and now reads as "eligible to
 * continue studying" rather than "moved up a KSTN year".
 */
export function approvedResultForCycleType(type: string): string {
  return APPROVED_RESULT_BY_TYPE[type as ManagedCycleType] ?? 'ADMITTED';
}

export function rejectedResultForCycleType(type: string): string {
  return REJECTED_RESULT_BY_TYPE[type as ManagedCycleType] ?? 'NOT_ADMITTED';
}
