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
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveCycleCriterion {
  code: string;
  name: string;
  condition: string;
  evidence: string;
  isMandatory: boolean;
  requiresStudentSelection: boolean;
  pointsDescription: string;
}

export interface ActiveCycle {
  id: string;
  name: string;
  type: "ADMISSION" | "PROMOTION" | "COMPLETION";
  applicationStartAt: string;
  applicationEndAt: string;
  isExpired: boolean;
  criteriaProfile: {
    id: string;
    code: string;
    versionCode: string;
    title: string;
  };
  criteria: ActiveCycleCriterion[];
}

export interface StudentApplication {
  id: string | null;
  cycleId: string;
  status: string;
  submittedAt: string | null;
  updatedAt: string | null;
  selections: Array<{ criterionCode: string; achievementIds: string[] }>;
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
