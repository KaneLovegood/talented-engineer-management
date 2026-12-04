import type { ApplicationFormTemplateConfig } from './application-form-template.types';

export type AdmissionCycleStatus = 'DRAFT' | 'IN_PROGRESS' | 'ENDED' | 'PUBLISHED';

export type AdmissionCycleType = 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

export type ReviewCycleTypeCode = AdmissionCycleType | 'SUPPLEMENTARY_RECRUITMENT';

export const REVIEW_CYCLE_TYPE_LABELS: Record<AdmissionCycleType, string> = {
  ADMISSION: 'Tuyển đầu vào',
  COMPLETION: 'Hoàn thành chương trình',
  PROMOTION: 'Xét lên lớp',
};

export const ALL_CYCLE_TYPE_LABELS: Record<string, string> = {
  ...REVIEW_CYCLE_TYPE_LABELS,
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
};

export function getReviewCycleTypeLabel(type: string | null | undefined): string {
  if (!type) {
    return '';
  }
  return ALL_CYCLE_TYPE_LABELS[type] ?? type;
}

/** Promotion and completion cycles review a fixed roster instead of applicants. */
export function isRosterCycleType(type: string): boolean {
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
  pausedForRuleSetEditVersionId?: string | null;
  endedAt?: string | null;
  endReason?: 'MANUAL' | 'DEADLINE' | 'CANCELLED' | null;
}

export interface CycleCriteriaVersionOption {
  criterionCount: number;
  entryCohortCode?: string | null;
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
  facultyCode: string;
  majorCode: string;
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

export interface CycleCreationProgramItem {
  code: string;
  entryCohortCode: string;
  facultyCode: string;
  id: string;
  majorCode: string;
  name: string;
  talentedEngineerYear: number;
}

export interface CycleCreationProgramsParams {
  cohort?: string;
  limit?: number;
  page?: number;
  q?: string;
}

export interface CycleCreationProgramsResponse {
  availableCohorts: string[];
  items: CycleCreationProgramItem[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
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
  submittedPendingCount?: number;
  totalCount: number;
  type: AdmissionCycleType;
  unsubmittedCount?: number;
}

export type CyclePublicationSummary = CycleEndSummary;

export interface CycleApplicationSummary {
  studentName?: string;
  studentCode?: string;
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
  intakePaused?: boolean;
  limit?: number;
  page?: number;
  programId?: string;
  q?: string;
  status?: AdmissionCycleStatus;
  type?: AdmissionCycleType;
}

export interface CreateAdmissionCycleInput {
  sourceCycleId?: string;
  rosterEnrollmentIds?: string[];
  academicYear: string;
  allowPaperSubmission?: boolean;
  applicationFormTemplate?: ApplicationFormTemplateConfig;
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

export type CycleProposalStatus =
  | 'DRAFT'
  | 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
  | 'SUBMITTED_TO_RECTOR'
  | 'WAITING_ACADEMIC_AFFAIRS_RETURN'
  | 'APPROVED_BY_RECTOR'
  | 'REJECTED';

export const CYCLE_PROPOSAL_STATUS_LABELS: Record<CycleProposalStatus, string> = {
  DRAFT: 'Dự thảo (Chưa trình)',
  SUBMITTED_TO_ACADEMIC_AFFAIRS: 'Chờ P. Đào tạo thẩm định',
  SUBMITTED_TO_RECTOR: 'Chờ Ban Giám hiệu phê duyệt',
  WAITING_ACADEMIC_AFFAIRS_RETURN: 'Chờ PĐT trả kết quả',
  APPROVED_BY_RECTOR: 'Ban Giám hiệu đã phê duyệt',
  REJECTED: 'Yêu cầu điều chỉnh lại',
};

export interface CycleProposalCandidateAchievement {
  category: 'ACADEMIC' | 'TRAINING' | 'LANGUAGE' | 'RESEARCH' | 'OTHER';
  criterionCode?: string;
  criterionName?: string;
  files: Array<{
    fileId: string;
    originalName: string;
    url: string;
  }>;
  id?: string;
  score?: number;
  sourceAchievementId?: string;
  title: string;
  value?: string;
}

export interface CycleProposalCandidate {
  academicScore: string;
  achievements?: CycleProposalCandidateAchievement[];
  avatarUrl?: string | null;
  classId?: string | null;
  className: string;
  cohort?: string;
  conductScore: string;
  dateOfBirth?: string;
  email?: string;
  id: string;
  isProposed: boolean;
  languageCert: string;
  major: string;
  name: string;
  note: string;
  phone?: string;
  rank: number | null;
  recommendationStatus: string;
  researchAchievements: string;
  status: string;
  stt: number;
  studentCode: string;
  studentId: string;
  totalScore: number;
}

export interface CycleProposalUserSummary {
  email?: string;
  name: string;
}

export interface CycleProposalDetail {
  candidates: CycleProposalCandidate[];
  cycle: {
    academicYear: string;
    facultyName: string;
    id: string;
    name: string;
    programId: string;
    programName: string;
    publishedAt: string | null;
    quota: number | null;
    roundNumber: number;
    status: AdmissionCycleStatus;
    type: AdmissionCycleType;
  };
  proposal: {
    academicAffairsNotes: string | null;
    academicAffairsReviewedAt: string | null;
    academicAffairsReviewedBy: CycleProposalUserSummary | null;
    proposalNotes: string | null;
    proposedAt: string | null;
    proposedBy: CycleProposalUserSummary | null;
    proposedCandidateIds: string[];
    publishedAt: string | null;
    publishedBy: CycleProposalUserSummary | null;
    rectorDecision?: 'APPROVED' | 'REJECTED' | null;
    rectorDecisionDate: string | null;
    rectorDecisionNo: string | null;
    rectorNotes: string | null;
    rectorReviewedAt: string | null;
    rectorReviewedBy: CycleProposalUserSummary | null;
    rectorSignerName: string | null;
    academicAffairsReturnedAt?: string | null;
    academicAffairsReturnedBy?: CycleProposalUserSummary | null;
    academicAffairsReturnNotes?: string | null;
    status: CycleProposalStatus;
  };
  stats: {
    approvedCount: number;
    proposedCount: number;
    quota: number | null;
    totalCandidates: number;
  };
}

export interface SubmitCycleProposalInput {
  candidateIds?: string[];
  notes?: string;
}

export interface ForwardCycleProposalInput {
  notes?: string;
}

export interface ReturnCycleProposalResultInput {
  notes?: string;
}

export interface DecideCycleProposalInput {
  action: 'APPROVE' | 'REJECT';
  decisionDate?: string;
  decisionNo?: string;
  notes?: string;
  signerName?: string;
}
