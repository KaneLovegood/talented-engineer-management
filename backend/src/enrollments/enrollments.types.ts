export const PROGRAM_ENROLLMENT_STATUSES = [
  'ACTIVE',
  'SUSPENDED',
  'REMOVED',
  'COMPLETED',
  'WITHDRAWN',
] as const;

export type ProgramEnrollmentStatus = (typeof PROGRAM_ENROLLMENT_STATUSES)[number];

export interface AdmissionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  result: 'ADMITTED';
  studentId: string;
  type: 'ADMISSION';
}

export interface PromotionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  result: 'PROMOTED';
  studentId: string;
  type: 'PROMOTION';
}

export interface CompletionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  result: 'COMPLETED';
  studentId: string;
  type: 'COMPLETION';
}

export type PublishedOutcome = AdmissionOutcome | PromotionOutcome | CompletionOutcome;
