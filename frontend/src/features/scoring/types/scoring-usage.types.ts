import type { RuleSetVersion, RuleSetVersionUsage, ScoringRuleSetBlockers } from './scoring.types';

export type VersionCycleLinkType = 'CURRENT' | 'HISTORY';

export interface VersionCycleReference {
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  cycleType?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';
  academicYear?: string;
  roundNumber?: number;
  programId: string;
  programName: string;
  programCode?: string;
  entryCohortCode?: string;
  linkType: VersionCycleLinkType;
  isDeleted: boolean;
  applicationCount: number;
  versionId?: string;
  versionNumber?: number;
}

export interface VersionExternalCriterionReference {
  ruleSetId: string;
  ruleSetName: string;
  entryCohortCode: string | null;
  versionId: string;
  versionNumber: number;
  criterionId: string;
  criterionCode: string;
  criterionName: string;
  sourceCriterionId?: string;
  sourceCriterionCode?: string;
  sourceCriterionName?: string;
}

export interface VersionUsageDetailsResponse {
  ruleSetId: string;
  versionId?: string;
  usage: RuleSetVersionUsage;
  references: VersionCycleReference[];
  externalReferences: VersionExternalCriterionReference[];
  unlinkedApplicationCount: number;
}

export interface DeleteBlockedResponsePayload {
  statusCode?: number;
  code: 'SCORING_RULE_SET_DELETE_BLOCKED' | 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED';
  message?: string;
  references?: VersionCycleReference[];
  externalReferences?: VersionExternalCriterionReference[];
  unlinkedApplicationCount?: number;
  blockers?: ScoringRuleSetBlockers;
}

export interface ScoringDeleteBlockedState {
  scope: 'version' | 'ruleSet';
  ruleSetId: string;
  ruleSetName: string;
  entryCohortCode?: string | null;
  versionId?: string;
  versionNumber?: number;
  initialDetails?: VersionUsageDetailsResponse | null;
  fallbackBlockers?: ScoringRuleSetBlockers | null;
}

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
  version: RuleSetVersion;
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
  version: RuleSetVersion;
  syncedCycleCount: number;
  pausedCycles: PausedCycleReopenCandidate[];
}

export interface ReopenPausedCyclesResponse {
  reopenedCycleIds: string[];
  reopenedCount: number;
}
