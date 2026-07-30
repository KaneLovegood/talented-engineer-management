export const ACHIEVEMENT_STATUSES = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;

export type AchievementStatus = (typeof ACHIEVEMENT_STATUSES)[number];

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
  status: AchievementStatus;
  reviewerComment: string | null;
  evidence: AchievementEvidenceResponse[];
  createdAt: string;
  updatedAt: string;
}
