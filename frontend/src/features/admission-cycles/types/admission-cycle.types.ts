import type { ApplicationFormTemplateConfig } from './application-form-template.types';

export type AdmissionCycleStatus = 'DRAFT' | 'IN_PROGRESS' | 'ENDED' | 'PUBLISHED';

export type AdmissionCycleType = 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

export const REVIEW_CYCLE_TYPE_LABELS: Record<AdmissionCycleType, string> = {
  ADMISSION: 'Tuyển đầu vào',
  COMPLETION: 'Hoàn thành chương trình',
  PROMOTION: 'Xét lên lớp',
};

/** Promotion and completion cycles review a fixed roster instead of applicants. */
export function isRosterCycleType(type: AdmissionCycleType): boolean {
  return type === 'PROMOTION' || type === 'COMPLETION';
}

export interface ScoringRuleSetVersionHistoryItem {
  versionId: string;
  replacedAt: string;
  replacedByUserId: string;
  reason: string;
}

export interface AdmissionCycle {
  academicYear: string;
  allowPaperSubmission: boolean;
  applicationEndAt: string;
  applicationStartAt: string;
  closedAt: string | null;
  description: string | null;
  eligibleUniversityYear?: number;
  id: string;
  minimumRequiredScore: string | null;
  name: string;
  programId: string;
  quota: number | null;
  reviewEndAt: string;
  reviewStartAt: string;
  roundNumber: number;
  scoringRuleSetVersionId: string;
  scoringRuleSetVersionHistory?: ScoringRuleSetVersionHistoryItem[];
  status: AdmissionCycleStatus;
  type: AdmissionCycleType;
  applicationFormTemplate?: ApplicationFormTemplateConfig | null;
  scoringRuleSetId?: string | null;
  scoringRuleSetName?: string | null;
  scoringRuleSetVersionNumber?: number | null;
  criterionCount?: number | null;
  intakePaused?: boolean;
  endedAt?: string | null;
  endReason?: 'MANUAL' | 'DEADLINE' | null;
}

export interface CycleCriteriaVersionOption {
  criterionCount: number;
  id: string;
  majorCode: string | null;
  managingDepartment: string | null;
  name: string;
  publicationScope: 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE' | null;
  scoringRuleSetId: string;
  selectable?: boolean;
  templateKind: AdmissionCycleType;
  unselectableReason?: 'DRAFT' | 'EMPTY' | null;
  versionNumber: number;
}

export function getCriteriaUnselectableReasonLabel(
  reason?: 'DRAFT' | 'EMPTY' | null,
): string | null {
  if (reason === 'EMPTY') {
    return 'Chưa có tiêu chí';
  }
  if (reason === 'DRAFT') {
    return 'Nháp — chưa công bố';
  }
  return null;
}

export interface CycleCreationOption {
  entryCohortCode: string;
  id: string;
  name: string;
  nextRoundNumber: number;
  scoringRuleSetVersions: CycleCriteriaVersionOption[];
  talentedEngineerYear?: number | null;
  targetStudentCount?: number | null;
}

export interface CycleCreationOptionsParams {
  academicYear?: string;
  programId?: string;
  type?: AdmissionCycleType;
}

/** One ACTIVE student the mandatory roster of a promotion/completion cycle covers. */
export interface CycleRosterEntry {
  classId: string | null;
  enrollmentId: string;
  studentCode: string | null;
  studentEmail: string | null;
  studentId: string;
  studentName: string | null;
}

export interface CycleEndSummary {
  admittedCount: number;
  completedCount: number;
  confirmedCount: number;
  continuingCount: number;
  notAdmittedCount: number;
  pendingCount: number;
  removedCount: number;
  totalCount: number;
  type: AdmissionCycleType;
}

export type CyclePublicationSummary = CycleEndSummary;

export interface CycleApplicationSummary {
  decisionReason?: string | null;
  enrollmentId?: string | null;
  id: string;
  paperReceivedAt: string | null;
  requiresCriteriaResubmission?: boolean;
  status: string;
  studentId: string;
  submissionMethod: 'ONLINE' | 'PAPER';
  submittedAt: string | null;
}

export interface PaginatedAdmissionCyclesResponse {
  items: AdmissionCycle[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
}

export interface ListAdmissionCyclesParams {
  cohort?: string;
  limit?: number;
  page?: number;
  programId?: string;
  q?: string;
  status?: AdmissionCycleStatus;
  type?: AdmissionCycleType;
}

export interface CreateAdmissionCycleInput {
  academicYear: string;
  allowPaperSubmission?: boolean;
  applicationEndAt: string;
  applicationStartAt: string;
  description?: string;
  eligibleUniversityYear?: number;
  minimumRequiredScore?: number;
  name: string;
  programId: string;
  quota?: number;
  reviewEndAt: string;
  reviewStartAt: string;
  scoringRuleSetVersionId: string;
  type?: AdmissionCycleType;
}

export interface UpdateAdmissionCycleInput {
  academicYear?: string;
  allowPaperSubmission?: boolean;
  applicationEndAt?: string;
  applicationStartAt?: string;
  description?: string;
  eligibleUniversityYear?: number;
  minimumRequiredScore?: number;
  name?: string;
  quota?: number;
  reviewEndAt?: string;
  reviewStartAt?: string;
  scoringRuleSetVersionId?: string;
  currentScoringRuleSetVersionId?: string;
  replacementReason?: string;
  status?: AdmissionCycleStatus;
  intakePaused?: boolean;
}

export interface ApplicationFormFields {
  academicAchievements?: string;
  academicResult: string;
  className: string;
  cohortCode: string;
  commitmentAccepted: boolean;
  conductResult: string;
  dateOfBirth: string;
  facultyName: string;
  fullName: string;
  languageCertificate?: string;
  majorName: string;
  phone: string;
  placeOfBirth: string;
  specialization?: string;
  studentCode: string;
}

export interface RecordPaperApplicationInput {
  applicationForm: ApplicationFormFields;
  note?: string;
  paperFormAttachmentId?: string;
  selections?: Array<{
    achievementIds: string[];
    criterionCode: string;
  }>;
  studentCode: string;
}

export interface ConfirmPaperApplicationInput {
  note?: string;
  paperFormAttachmentId?: string;
}
