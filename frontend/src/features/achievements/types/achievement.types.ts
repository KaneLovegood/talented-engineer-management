import type { ApplicationFormTemplateConfig } from '@/features/admission-cycles/types/application-form-template.types';
import type {
  CreditRegulationConfigResponse,
  CriterionScoringConfig,
  GpaIncrementConfigResponse,
  ProfessionalTrainingConfigResponse,
} from '@/features/scoring/types/scoring.types';

export type AchievementStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
export type AchievementSourceFlow = 'MANUAL' | 'AI_ASSISTED';

export type AttributeFieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'file';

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
  type: AttributeFieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  validation?: AttributeFieldValidation;
  mapsTo?: string;
}

export type AchievementConfigurationType =
  'STANDARD' | 'LANGUAGE_CERTIFICATE' | 'PORTFOLIO' | 'COMPETITION';

export interface AchievementType {
  id: string;
  code: string;
  name: string;
  description: string;
  configurationType?: AchievementConfigurationType;
  attributesSchema: AchievementAttributeField[];
  schemas?: Array<{ version: number; fields: AchievementAttributeField[] }>;
  currentSchemaVersion?: number;
}

export interface AchievementEvidence {
  id: string;
  fileId: string;
  documentType: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export interface AchievementAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  duplicate?: boolean;
}

export interface StudentAchievement {
  id: string;
  achievementType: AchievementType;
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
  evidence: AchievementEvidence[];
  locked: boolean;
  submittedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveCycleCriterion {
  code: string;
  name: string;
  description?: string;
  condition: string;
  evidence: string;
  isMandatory: boolean;
  requiresStudentSelection: boolean;
  pointsDescription: string;
  maxScore?: number;
  weight?: number;
  allowMultipleEvidence?: boolean;
  achievementTypeId?: string | null;
  inputSchema?: AchievementAttributeField[];
  scoring?: CriterionScoringConfig;
  gpaConfig?: GpaIncrementConfigResponse | null;
  creditConfig?: CreditRegulationConfigResponse | null;
  professionalTrainingConfig?: ProfessionalTrainingConfigResponse | null;
}

export interface ActiveCycle {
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
  status?: string;
  intakePaused?: boolean;
  endedAt?: string | null;
  endReason?: string | null;
  applicationFormTemplate?: ApplicationFormTemplateConfig | null;
  /** Quyền nộp/sửa do backend tính cho đợt này (null khi client cũ chưa có). */
  canSubmit?: boolean;
  canEdit?: boolean;
  blockedReasonCode?: string | null;
  scoringRuleSet: {
    id: string;
    code: string;
    versionCode: string;
    title: string;
  };
  criteria: ActiveCycleCriterion[];
}

/** Mirrors `APPLICATION_STATUSES` in `backend/src/achievements/schemas/application.schema.ts`. */
export const APPLICATION_STATUSES = [
  'DRAFT',
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Mã lỗi nghiệp vụ cho luồng nộp/nộp lại/duyệt có revision. */
export type ApplicationSubmissionErrorCode =
  | 'APPLICATION_SUBMISSION_CHANGED'
  | 'APPLICATION_REVIEW_CHANGED'
  | 'RESUBMISSION_CONFIRMATION_REQUIRED'
  | 'APPLICATION_NO_CHANGES'
  | 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT'
  | 'APPLICATION_NOT_SUBMITTABLE'
  | 'APPLICATION_NOT_APPROVED_FOR_ENROLLMENT';

export interface SubmitApplicationInput {
  expectedDraftRevision?: number;
  expectedSubmissionRevision?: number;
  resubmitAchievementIds?: string[];
  acknowledgeInvalidation?: boolean;
}

export interface ReviewApplicationInput {
  expectedSubmissionRevision?: number;
  expectedReviewRevision?: number;
}

export interface ApplicationRevision {
  reviewRevision: number;
  submissionRevision: number;
  submittedAt: string | null;
}

export interface StudentApplicationSelection {
  criterionCode: string;
  achievementIds: string[];
  criterionName?: string;
  criterionCondition?: string | null;
  isMandatory?: boolean;
  score?: number;
  items?: Array<Record<string, unknown>>;
}

export interface StudentApplicationSelectionItem {
  id: string;
  sourceAchievementId: string;
  criterionCode: string;
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
  reviewerComment?: string | null;
  /** Dòng đang chờ duyệt lại sau một lần nộp lại. */
  isResubmitted?: boolean;
  lastChangedSubmissionRevision?: number | null;
  reviewedSubmissionRevision?: number | null;
  score?: number;
  snapshot?: Record<string, unknown>;
}

export interface StudentApplication {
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
  status: ApplicationStatus;
  decisionReason?: string | null;
  /** Evaluation round inside the cycle. 0 means the student never applied. */
  attemptNumber: number;
  /** The rejected record this attempt was copied from, when it is a re-application. */
  sourceApplicationId: string | null;
  /** Computed by the backend. Never true for a draft or an unsent record. */
  hasSubmittedSuccessfully: boolean;
  /** False once the cycle's single re-application has already been used. */
  canReapply: boolean;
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
  /** Quyền nộp/sửa do backend tính; vắng mặt với dữ liệu cache cũ. */
  canSubmit?: boolean;
  canEdit?: boolean;
  blockedReasonCode?: string | null;
  /** Bản nháp đang sửa, tách khỏi kết quả bản đã nộp. */
  draft?: {
    applicationForm: Record<string, unknown> | null;
    selections: Array<{ achievementIds: string[]; criterionCode: string }>;
  } | null;
  currentStepId?: string | null;
  lastSavedAt?: string | null;
  submittedAt: string | null;
  updatedAt: string | null;
  selections: StudentApplicationSelection[];
  applicationForm: Record<string, unknown> | null;
  studyPlan?: StudyPlanData | null;
  applicationPdfFileId?: string | null;
  submissionMethod: 'ONLINE' | 'PAPER';
  paperReceivedAt: string | null;
  requiresCriteriaResubmission: boolean;
  reviewerComment?: string | null;
}

export interface StudyPlanItem {
  id: string;
  stage: string;
  goals: string;
  expectedOutcome: string;
  notes?: string;
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
}

export interface StudyPlanData {
  programName?: string;
  academicYear?: string;
  cohortCode?: string;
  studyGoals?: string;
  items: StudyPlanItem[];
}

export interface ApplicationFormFieldPrefill<T = string | null> {
  value: T;
  source: 'USER' | 'ACHIEVEMENT' | 'PROGRAM' | null;
}

export interface ApplicationFormPrefillResponse {
  academicAchievements: ApplicationFormFieldPrefill;
  academicResult: ApplicationFormFieldPrefill;
  className: ApplicationFormFieldPrefill;
  cohortCode: ApplicationFormFieldPrefill;
  conductResult: ApplicationFormFieldPrefill;
  dateOfBirth: ApplicationFormFieldPrefill;
  facultyName: ApplicationFormFieldPrefill;
  fullName: ApplicationFormFieldPrefill;
  languageCertificate: ApplicationFormFieldPrefill;
  majorName: ApplicationFormFieldPrefill;
  phone: ApplicationFormFieldPrefill;
  placeOfBirth: ApplicationFormFieldPrefill;
  specialization: ApplicationFormFieldPrefill;
  studentCode: ApplicationFormFieldPrefill;
}

export interface AchievementInput {
  achievementTypeId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  achievementYear?: number;
  numericValue?: number;
  textValue?: string;
  level?: string;
  attributes: Record<string, unknown>;
}

export interface SubmittedAchievementInput extends AchievementInput {
  attachmentId: string;
}

export type AiExtractionJobStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'RETRY_SCHEDULED'
  | 'COMPLETED'
  | 'NEEDS_REVIEW'
  | 'FAILED'
  | 'CANCELLED';

export type AiAchievementBatchStatus =
  | 'PROCESSING'
  | 'READY_FOR_REVIEW'
  | 'PARTIAL_FAILED'
  | 'PARTIALLY_CONFIRMED'
  | 'COMPLETED'
  | 'FAILED';

export interface AiAchievementCandidate {
  achievementTypeId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue: number | null;
  textValue: string;
  level: string;
  attributes: Record<string, unknown>;
  lowConfidenceFields: string[];
}

export interface AiExtractionResult {
  fields: Array<{
    key: string;
    extractedValue: unknown | null;
    correctedValue?: unknown | null;
    qualityScore: number;
    confidenceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  }>;
  warnings: string[];
  overallConfidence: number | null;
  ocrOutput: {
    pages: Array<{
      page: number;
      text: string;
      averageConfidence: number | null;
      discardedLineCount: number;
      truncated: boolean;
    }>;
    truncated: boolean;
  };
  pipelineVersion: string;
}

export interface AiAchievementBatchItem {
  id: string;
  batchId: string;
  status: AiExtractionJobStatus;
  attemptCount: number;
  error: {
    code: string;
    category: string;
    retryable: boolean;
    safeMessage: string;
  } | null;
  confirmedAchievementId: string | null;
  selectedDefinitionId: string | null;
  achievementTypeId?: string | null;
  file: AchievementAttachment;
  result: AiExtractionResult | null;
  candidate: AiAchievementCandidate;
}

export interface AiAchievementBatch {
  id: string;
  status: AiAchievementBatchStatus;
  progress: {
    total: number;
    queued: number;
    processing: number;
    ready: number;
    failed: number;
    confirmed: number;
  };
  items: AiAchievementBatchItem[];
  createdAt: string;
  updatedAt: string;
}
