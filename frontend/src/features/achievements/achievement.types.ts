export type AchievementStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "NEEDS_SUPPLEMENT";

export type AttributeFieldType =
  | "text"
  | "number"
  | "date"
  | "select"
  | "textarea";

export interface AchievementAttributeField {
  key: string;
  label: string;
  type: AttributeFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
}

export interface AchievementType {
  id: string;
  code: string;
  name: string;
  description: string;
  attributesSchema: AchievementAttributeField[];
}

export interface AchievementEvidence {
  id: string;
  fileId: string;
  documentType: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
}

export interface StudentAchievement {
  id: string;
  achievementType: AchievementType;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue: number | null;
  textValue: string | null;
  level: string | null;
  attributes: Record<string, unknown>;
  status: AchievementStatus;
  reviewerComment: string | null;
  evidence: AchievementEvidence[];
  createdAt: string;
  updatedAt: string;
}

export interface AchievementInput {
  achievementTypeId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue?: number;
  textValue?: string;
  level?: string;
  attributes: Record<string, unknown>;
}
