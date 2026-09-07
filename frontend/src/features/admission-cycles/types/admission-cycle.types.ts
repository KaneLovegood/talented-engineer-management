import type { ApplicationFormTemplateConfig } from './application-form-template.types';

export type AdmissionCycleStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'OPEN'
  | 'CLOSED'
  | 'UNDER_REVIEW'
  | 'RESULT_READY'
  | 'PUBLISHED'
  | 'CANCELLED';

export type AdmissionCycleType = 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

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
  sourceKstnYear?: number | null;
  status: AdmissionCycleStatus;
  targetKstnYear?: number | null;
  type: AdmissionCycleType;
  applicationFormTemplate?: ApplicationFormTemplateConfig | null;
}

export interface CycleCreationOption {
  id: string;
  name: string;
  nextRoundNumber: number;
  scoringRuleSetVersions: Array<{
    id: string;
    versionNumber: number;
  }>;
}

export interface CycleApplicationSummary {
  id: string;
  paperReceivedAt: string | null;
  requiresCriteriaResubmission?: boolean;
  status: string;
  studentId: string;
  submissionMethod: 'ONLINE' | 'PAPER';
  submittedAt: string | null;
}

export interface ListAdmissionCyclesParams {
  programId?: string;
  status?: AdmissionCycleStatus;
}

export interface CreateAdmissionCycleInput {
  academicYear: string;
  allowPaperSubmission?: boolean;
  applicationEndAt: string;
  applicationStartAt: string;
  description?: string;
  eligibleUniversityYear: number;
  minimumRequiredScore?: number;
  name: string;
  programId: string;
  quota?: number;
  reviewEndAt: string;
  reviewStartAt: string;
  scoringRuleSetVersionId: string;
  sourceKstnYear?: number;
  targetKstnYear?: number;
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
  confirmApplicationReset?: boolean;
  sourceKstnYear?: number;
  targetKstnYear?: number;
  type?: AdmissionCycleType;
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
