import type { ApplicationStatus } from '../schemas/application.schema';

export const LOCKING_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'RESUBMITTED',
  'SCORED',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
];
