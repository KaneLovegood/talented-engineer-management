import type { ApplicationStatus } from '../schemas/application.schema';

export const LOCKING_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];
