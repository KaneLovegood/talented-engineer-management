import type { ApplicationStatus } from '../schemas/application.schema';

/** Statuses that may hold unsent draft data. */
export const DRAFT_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'DRAFT',
  'NEEDS_SUPPLEMENT',
];

export const LOCKING_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];
