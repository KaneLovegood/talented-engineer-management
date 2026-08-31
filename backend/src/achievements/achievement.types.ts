export const ACHIEVEMENT_STATUSES = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;

export type AchievementStatus = (typeof ACHIEVEMENT_STATUSES)[number];

export const ACHIEVEMENT_SOURCE_FLOWS = ['MANUAL', 'AI_ASSISTED'] as const;
export type AchievementSourceFlow = (typeof ACHIEVEMENT_SOURCE_FLOWS)[number];

export const ATTRIBUTE_FIELD_TYPES = ['text', 'number', 'date', 'select', 'textarea'] as const;
export type AttributeFieldType = (typeof ATTRIBUTE_FIELD_TYPES)[number];

export interface AchievementAttributeField {
  key: string;
  label: string;
  type: AttributeFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface AchievementTypeResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  attributesSchema: AchievementAttributeField[];
  schemas?: Array<{ version: number; fields: AchievementAttributeField[] }>;
  currentSchemaVersion?: number;
}

export interface AchievementEvidenceResponse {
  id: string;
  fileId: string;
  documentType: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface AchievementAttachmentResponse {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  duplicate?: boolean;
}

export interface StudentAchievementResponse {
  id: string;
  achievementType: AchievementTypeResponse;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue: number | null;
  textValue: string | null;
  level: string | null;
  attributes: Record<string, unknown>;
  attributesSchemaVersion?: number;
  status: AchievementStatus;
  sourceFlow: AchievementSourceFlow;
  aiJobId: string | null;
  reviewerComment: string | null;
  evidence: AchievementEvidenceResponse[];
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveCycleCriterionResponse {
  code: string;
  name: string;
  condition: string;
  evidence: string;
  isMandatory: boolean;
  requiresStudentSelection: boolean;
  pointsDescription: string;
}

export interface ActiveCycleResponse {
  id: string;
  name: string;
  type: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';
  programId: string;
  roundNumber: number;
  type: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  allowPaperSubmission: boolean;
  applicationStartAt: string;
  applicationEndAt: string;
  isExpired: boolean;
  scoringRuleSet: {
    id: string;
    code: string;
    versionCode: string;
    title: string;
  };
  criteria: ActiveCycleCriterionResponse[];
}

export interface StudentApplicationResponse {
  id: string | null;
  cycleId: string;
  status: string;
  result?: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
  selections: Array<{ criterionCode: string; achievementIds: string[] }>;
  applicationForm: Record<string, unknown> | null;
  submissionMethod: 'ONLINE' | 'PAPER';
  paperReceivedAt: string | null;
}
