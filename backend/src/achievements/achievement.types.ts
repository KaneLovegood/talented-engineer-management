import type { Readable } from 'node:stream';

import type {
  CreditRegulationConfigResponse,
  CriterionScoringConfig,
  GpaIncrementConfigResponse,
  ProfessionalTrainingConfigResponse,
} from '../scoring/scoring.types';

export const ACHIEVEMENT_STATUSES = [
  'DRAFT',
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;

export type AchievementStatus = (typeof ACHIEVEMENT_STATUSES)[number];

export const ACHIEVEMENT_SOURCE_FLOWS = ['MANUAL'] as const;
export type AchievementSourceFlow = (typeof ACHIEVEMENT_SOURCE_FLOWS)[number];

export const ATTRIBUTE_FIELD_TYPES = [
  'text',
  'number',
  'date',
  'select',
  'textarea',
  'file',
] as const;
export type AttributeFieldType = (typeof ATTRIBUTE_FIELD_TYPES)[number];

export interface AttributeFieldValidation {
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  minLength?: number;
  maxLength?: number;
  maxFiles?: number;
  maxFileSizeMb?: number;
  allowedFileTypes?: string[];
  maxSelect?: number;
  minSelect?: number;
  allowOther?: boolean;
  /**
   * Mutually exclusive option pairs for multi-select questions.
   * Each pair `[a, b]` means `a` and `b` cannot be selected together.
   */
  exclusivePairs?: string[][];
}

export interface AchievementAttributeField {
  key: string;
  label: string;
  mapsTo?: string;
  type: AttributeFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  validation?: AttributeFieldValidation;
}

export const ACHIEVEMENT_CONFIGURATION_TYPES = [
  'STANDARD',
  'LANGUAGE_CERTIFICATE',
  'PORTFOLIO',
  'COMPETITION',
] as const;
export type AchievementConfigurationType = (typeof ACHIEVEMENT_CONFIGURATION_TYPES)[number];

export interface AchievementTypeResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  configurationType?: AchievementConfigurationType;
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

export interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
}

export interface EvidenceDownload {
  stream: Readable;
  mimeType: string;
  originalName: string;
}

export interface StudentAchievementResponse {
  id: string;
  inWarehouse?: boolean;
  declarationCycleId?: string | null;
  declarationCriterionCode?: string | null;
  declarationInputSchema?: AchievementAttributeField[] | null;
  achievementType: AchievementTypeResponse;
  title: string;
  issuer: string;
  issuedDate: string;
  achievementYear?: number | null;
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
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveCycleCriterionResponse {
  achievementTypeId: string | null;
  code: string;
  name: string;
  description?: string;
  inputSchema: AchievementAttributeField[];
  condition: string;
  evidence: string;
  isMandatory: boolean;
  requiresStudentSelection: boolean;
  pointsDescription: string;
  maxScore?: number;
  weight?: number;
  allowMultipleEvidence?: boolean;
  scoring?: CriterionScoringConfig;
  gpaConfig?: GpaIncrementConfigResponse | null;
  creditConfig?: CreditRegulationConfigResponse | null;
  professionalTrainingConfig?: ProfessionalTrainingConfigResponse | null;
}

export interface ActiveCycleResponse {
  id: string;
  name: string;
  type: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';
  programId: string;
  programName?: string;
  programCode?: string;
  facultyName?: string;
  academicYear?: string;
  roundNumber: number;
  allowPaperSubmission: boolean;
  applicationStartAt: string;
  applicationEndAt: string;
  isExpired: boolean;
  status: 'DRAFT' | 'IN_PROGRESS' | 'ENDED';
  intakePaused: boolean;
  endedAt: string | null;
  endReason: 'MANUAL' | 'DEADLINE' | 'CANCELLED' | null;
  scoringRuleSet: {
    id: string;
    code: string;
    versionCode: string;
    title: string;
  };
  criteria: ActiveCycleCriterionResponse[];
  applicationFormTemplate?: Record<string, unknown> | null;
}

export interface StudentApplicationResponse {
  enrollment?: {
    id: string;
    classId: string | null;
    class: { id: string; code: string; name: string } | null;
  } | null;
  id: string | null;
  cycleId: string;
  cycleName?: string;
  academicYear?: string | null;
  programId?: string;
  programName?: string;
  programCode?: string;
  facultyName?: string;
  totalScore?: number;
  scoreBreakdown?: Array<Record<string, unknown>>;
  status: string;
  outcomeStatus?: 'CLASS_ASSIGNED' | 'CONTINUED' | 'COMPLETED' | null;
  decisionReason?: string | null;
  attemptNumber: number;
  sourceApplicationId: string | null;
  /**
   * Computed by the backend from status plus submittedAt. Never accepted from a
   * request, and never true for a draft or a saved-but-not-submitted record.
   */
  hasSubmittedSuccessfully: boolean;
  canReapply: boolean;
  submittedAt: string | null;
  updatedAt: string | null;
  /**
   * Số lần hồ sơ đã nộp bị sửa rồi nộp lại (0 với hồ sơ nộp mới).
   * Giảng viên dùng cờ này để hiện nhãn "Nộp lại".
   */
  resubmitCount: number;
  /** Thời điểm nộp lại gần nhất (null khi chưa từng nộp lại). */
  lastResubmittedAt: string | null;
  /** Tăng đúng một lần khi nộp thành công; 0 với dữ liệu trước revision. */
  submissionRevision: number;
  /** Tăng khi kết quả duyệt thay đổi; client duyệt gửi kèm để chống ghi đè. */
  reviewRevision: number;
  /** Chống tab cũ ghi đè bản nháp mới. */
  draftRevision: number;
  /** Quyền nộp/sửa do backend tính; frontend không tự suy luận. */
  canSubmit: boolean;
  canEdit: boolean;
  blockedReasonCode: string | null;
  selections: Array<{
    criterionCode: string;
    achievementIds: string[];
    criterionName?: string;
    criterionCondition?: string | null;
    isMandatory?: boolean;
    score?: number;
    items?: Array<Record<string, unknown>>;
  }>;
  applicationForm: Record<string, unknown> | null;
  /**
   * Bản nháp đang sửa, tách khỏi kết quả bản đã nộp. Null khi chưa từng lưu
   * nháp sau lần nộp gần nhất.
   */
  draft: {
    applicationForm: Record<string, unknown> | null;
    selections: Array<{ achievementIds: string[]; criterionCode: string }>;
  } | null;
  studyPlan?: Record<string, unknown> | null;
  applicationPdfFileId?: string | null;
  currentStepId?: string | null;
  lastSavedAt?: string | null;
  submissionMethod: 'ONLINE' | 'PAPER';
  paperReceivedAt: string | null;
  requiresCriteriaResubmission: boolean;
}
