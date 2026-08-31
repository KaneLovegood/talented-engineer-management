export const PROGRAM_ENROLLMENT_STATUSES = [
  'ACTIVE',
  'SUSPENDED',
  'REMOVED',
  'COMPLETED',
  'WITHDRAWN',
] as const;

export type ProgramEnrollmentStatus = (typeof PROGRAM_ENROLLMENT_STATUSES)[number];
