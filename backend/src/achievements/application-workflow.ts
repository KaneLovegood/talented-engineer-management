import type { ApplicationStatus } from './schemas/application.schema';

/**
 * Statuses that can only exist after the application was received successfully.
 * `DRAFT`, `AWAITING_SUBMISSION` and `CANCELLED` never reached intake, and an
 * unknown status must not be treated as submitted.
 */
export const SUBMITTED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'NEEDS_SUPPLEMENT',
  'RESUBMITTED',
  'SCORED',
  'APPROVED',
  'REJECTED',
];

/** Statuses that may still be edited and re-submitted inside a running cycle. */
export const RESUBMITTABLE_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'SUBMITTED',
  'PENDING',
  'UNDER_REVIEW',
  'NEEDS_SUPPLEMENT',
  'RESUBMITTED',
  'SCORED',
];

export function canSubmitApplication(application: {
  requiresCriteriaResubmission?: boolean;
  status: string;
}): boolean {
  if (
    application.status === 'DRAFT' ||
    application.status === 'AWAITING_SUBMISSION' ||
    application.status === 'NEEDS_SUPPLEMENT'
  ) {
    return true;
  }
  return (
    RESUBMITTABLE_APPLICATION_STATUSES.includes(application.status as ApplicationStatus) &&
    application.requiresCriteriaResubmission === true
  );
}

export function submissionPermissionFilter(application: {
  requiresCriteriaResubmission?: boolean;
  status: string;
}): { requiresCriteriaResubmission?: true } {
  return application.status !== 'NEEDS_SUPPLEMENT' &&
    RESUBMITTABLE_APPLICATION_STATUSES.includes(application.status as ApplicationStatus)
    ? { requiresCriteriaResubmission: true }
    : {};
}

export type ApplicationSubmissionEvidence = {
  status?: string | null;
  submittedAt?: Date | string | null;
} | null;

/**
 * The single definition of "this application is in the review flow". Neither the
 * presence of a database record nor a criteria-resubmission flag proves intake,
 * because both exist before the first submission.
 */
export function hasSubmittedSuccessfully(
  application: ApplicationSubmissionEvidence | undefined,
): boolean {
  if (!application?.status) {
    return false;
  }
  const { status, submittedAt } = application;
  if (!SUBMITTED_APPLICATION_STATUSES.includes(status as ApplicationStatus)) {
    return false;
  }
  return isValidSubmittedAt(submittedAt);
}

export function isValidSubmittedAt(submittedAt: Date | string | null | undefined): boolean {
  if (submittedAt === null || submittedAt === undefined) {
    return false;
  }
  const value = submittedAt instanceof Date ? submittedAt : new Date(submittedAt);
  return !Number.isNaN(value.getTime());
}

/**
 * A cycle accepts a new submission attempt only while it is open. Re-applying
 * copies a rejected record into a fresh draft and is allowed once per cycle, so
 * the attempt ceiling is part of the workflow, not of the cycle clock.
 */
export const MAX_APPLICATION_ATTEMPTS_PER_CYCLE = 2;

export function canStartAnotherAttempt(currentAttemptNumber: number): boolean {
  return currentAttemptNumber < MAX_APPLICATION_ATTEMPTS_PER_CYCLE;
}
