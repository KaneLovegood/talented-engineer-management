import type {
  AdmissionCycleStatus,
  AdmissionCycleType,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';

export interface ProposalQueueItem {
  academicAffairsNotes: string | null;
  academicAffairsReturnNotes: string | null;
  academicAffairsReturnedAt: string | null;
  academicAffairsReviewedAt: string | null;
  academicAffairsReviewedByName: string | null;
  academicYear: string;
  cycleId: string;
  cycleName: string;
  cycleStatus: AdmissionCycleStatus | string;
  cycleType: AdmissionCycleType | string;
  entryCohortCode: string | null;
  facultyCode: string;
  facultyName: string;
  majorCode: string;
  primaryClassCode: string | null;
  primaryClassId: string | null;
  primaryClassName: string | null;
  programCode: string;
  programId: string;
  programName: string;
  proposalNotes: string | null;
  proposalStatus: CycleProposalStatus | string;
  proposedAt: string | null;
  proposedByName: string | null;
  proposedCount: number;
  quota: number | null;
  rectorDecision: 'APPROVED' | 'REJECTED' | string | null;
  rectorDecisionNo: string | null;
  rectorNotes: string | null;
  rectorReviewedAt: string | null;
  requiresMyAction: boolean;
  roundNumber: number;
  updatedAt: string;
}

export interface ProposalQueueResponse {
  items: ProposalQueueItem[];
  pendingActionCount: number;
}
