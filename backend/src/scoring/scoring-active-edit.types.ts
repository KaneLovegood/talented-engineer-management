import type { RuleSetVersionResponse, RuleSetVersionUsage } from './scoring.types';

export type ActiveEditHardBlockerCode =
  | 'APPROVED_PROPOSAL'
  | 'PUBLISHED_PROPOSAL'
  | 'CLASS_ASSIGNED_APPLICATION'
  | 'OUTCOME_RECORDED'
  | 'PROGRAM_ENROLLMENT_EXISTS'
  | 'CYCLE_PERMISSION_DENIED';

export interface ActiveEditBlockerReason {
  code: ActiveEditHardBlockerCode;
  message: string;
}

export interface ActiveEditCycleImpact {
  cycleId: string;
  cycleName: string;
  cycleType: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  cycleStatus: string;
  programId: string;
  programCode: string;
  programName: string;
  submittedApplicationCount: number;
  totalApplicationCount: number;
  canUnlock: boolean;
  blockerReasons: ActiveEditBlockerReason[];
}

export interface ActiveEditImpactResponse {
  versionId: string;
  ruleSetId: string;
  ruleSetName: string;
  versionNumber: number;
  canUnlock: boolean;
  blockers: ActiveEditBlockerReason[];
  affectedCycles: ActiveEditCycleImpact[];
  totalSubmittedApplications: number;
  totalApplications: number;
  usage: RuleSetVersionUsage;
}

export interface UnlockActiveEditResponse {
  version: RuleSetVersionResponse;
  pausedCycleCount: number;
  deletedApplicationCount: number;
  notifiedStudentCount: number;
}

export interface PausedCycleReopenCandidate {
  cycleId: string;
  cycleName: string;
  cycleType: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  cycleStatus: string;
  intakePaused: boolean;
  wasInProgress: boolean;
  canReopen: boolean;
  cannotReopenReason: string | null;
}

export interface CompleteActiveEditResponse {
  version: RuleSetVersionResponse;
  syncedCycleCount: number;
  pausedCycles: PausedCycleReopenCandidate[];
}

export interface ReopenPausedCyclesResponse {
  reopenedCycleIds: string[];
  reopenedCount: number;
}
