import type {
  AchievementAttachment,
  AchievementEvidence,
  AchievementInput,
  AchievementType,
  ActiveCycle,
  AiAchievementBatch,
  AiAchievementBatchItem,
  ApplicationFormPrefillResponse,
  ApplicationRevision,
  StudentAchievement,
  StudentApplication,
  StudyPlanData,
  SubmitApplicationInput,
  SubmittedAchievementInput,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

export async function getAdmissionCycles(): Promise<ActiveCycle[]> {
  const response = await apiClient.get<ActiveCycle[]>('/student/admission-cycles');
  return response.data;
}

export async function getAdmissionCycle(cycleId: string): Promise<ActiveCycle> {
  const response = await apiClient.get<ActiveCycle>(`/student/admission-cycles/${cycleId}`);
  return response.data;
}

export async function getApplicationFormPrefill(
  cycleId: string,
): Promise<ApplicationFormPrefillResponse> {
  const response = await apiClient.get<ApplicationFormPrefillResponse>(
    `/student/admission-cycles/${cycleId}/application-form/prefill`,
  );
  return response.data;
}

/** Every evaluation attempt of the student, newest attempt first within a cycle. */
export async function getMyApplications(): Promise<StudentApplication[]> {
  const response = await apiClient.get<StudentApplication[]>('/student/applications');
  return response.data;
}

/** The current attempt of a cycle. */
export async function getMyApplication(cycleId: string): Promise<StudentApplication> {
  const response = await apiClient.get<StudentApplication>(`/student/applications/${cycleId}`);
  return response.data;
}

/** One exact attempt, including a rejected record that is no longer current. */
export async function getMyApplicationById(applicationId: string): Promise<StudentApplication> {
  const response = await apiClient.get<StudentApplication>(
    `/student/applications/by-id/${applicationId}`,
  );
  return response.data;
}

export async function saveApplicationDraft(
  cycleId: string,
  input: {
    currentStepId?: string;
    applicationForm?: Record<string, unknown>;
    studyPlan?: StudyPlanData | Record<string, unknown>;
    applicationPdfFileId?: string;
    selections: StudentApplication['selections'];
    submissionMethod?: 'ONLINE' | 'PAPER';
    expectedDraftRevision?: number;
  },
): Promise<StudentApplication> {
  return (await apiClient.put<StudentApplication>(`/student/applications/${cycleId}/draft`, input))
    .data;
}

export async function submitApplication(
  cycleId: string,
  input?: SubmitApplicationInput,
): Promise<StudentApplication> {
  return (
    await apiClient.post<StudentApplication>(`/student/applications/${cycleId}/submit`, input ?? {})
  ).data;
}

export async function reapplyApplication(cycleId: string): Promise<StudentApplication> {
  return (await apiClient.post<StudentApplication>(`/student/applications/${cycleId}/reapply`))
    .data;
}

export async function withdrawApplication(cycleId: string): Promise<null> {
  return (await apiClient.delete<null>(`/student/applications/${cycleId}`)).data;
}

export async function getAchievementTypes(): Promise<AchievementType[]> {
  const response = await apiClient.get<AchievementType[]>('/achievements/types');
  return response.data;
}

export async function getMyAchievements(): Promise<StudentAchievement[]> {
  const response = await apiClient.get<StudentAchievement[]>('/achievements/my');
  return response.data;
}

export async function getAchievement(id: string): Promise<StudentAchievement> {
  return (await apiClient.get<StudentAchievement>(`/achievements/${id}`)).data;
}

export async function createAchievement(input: AchievementInput): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>('/achievements/my', input);
  return response.data;
}

export async function uploadAchievementAttachment(
  file: File,
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AchievementAttachment> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<AchievementAttachment>('/attachments', formData, {
    signal: options?.signal,
    timeout: 30_000,
    onUploadProgress: (event) => {
      if (event.total) {
        options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
      }
    },
  });
  return response.data;
}

export async function createSubmittedAchievement(
  input: SubmittedAchievementInput,
): Promise<StudentAchievement> {
  return (await apiClient.post<StudentAchievement>('/achievements', input)).data;
}

export async function createAiAchievementBatch(
  files: File[],
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AiAchievementBatch> {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));
  return (
    await apiClient.post<AiAchievementBatch>('/achievements/ai-batches', formData, {
      signal: options?.signal,
      timeout: 60_000,
      onUploadProgress: (event) => {
        if (event.total) {
          options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
        }
      },
    })
  ).data;
}

export async function getAiAchievementBatch(batchId: string): Promise<AiAchievementBatch> {
  return (await apiClient.get<AiAchievementBatch>(`/achievements/ai-batches/${batchId}`)).data;
}

export async function getAiAchievementBatches(): Promise<AiAchievementBatch[]> {
  return (await apiClient.get<AiAchievementBatch[]>('/achievements/ai-batches')).data;
}

export async function getAchievementAttachmentBlob(attachmentId: string): Promise<Blob> {
  return (
    await apiClient.get<Blob>(`/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    })
  ).data;
}

export async function getAiExtractionJob(jobId: string): Promise<AiAchievementBatchItem> {
  return (await apiClient.get<AiAchievementBatchItem>(`/achievements/ai-jobs/${jobId}`)).data;
}

export async function confirmAiAchievement(
  jobId: string,
  input: AchievementInput,
): Promise<StudentAchievement> {
  return (await apiClient.post<StudentAchievement>(`/achievements/ai-jobs/${jobId}/confirm`, input))
    .data;
}

export async function confirmAllAiAchievements(
  batchId: string,
  items: Array<{ jobId: string; achievement: AchievementInput }>,
): Promise<StudentAchievement[]> {
  return (
    await apiClient.post<StudentAchievement[]>(`/achievements/ai-batches/${batchId}/confirm-all`, {
      items,
    })
  ).data;
}

export async function retryAiExtractionJob(jobId: string): Promise<AiAchievementBatchItem> {
  return (await apiClient.post<AiAchievementBatchItem>(`/achievements/ai-jobs/${jobId}/retry`))
    .data;
}

export async function updateAchievement(
  id: string,
  input: AchievementInput,
): Promise<StudentAchievement> {
  const response = await apiClient.put<StudentAchievement>(`/achievements/my/${id}`, input);
  return response.data;
}

export async function deleteAchievement(id: string): Promise<void> {
  await apiClient.delete(`/achievements/my/${id}`);
}

export async function submitAchievement(id: string): Promise<StudentAchievement> {
  const response = await apiClient.post<StudentAchievement>(`/achievements/my/${id}/submit`);
  return response.data;
}

export async function uploadAchievementEvidence(
  achievementId: string,
  file: File,
  documentType = 'Minh chứng thành tích',
  options?: { onProgress?: (percentage: number) => void; signal?: AbortSignal },
): Promise<AchievementEvidence> {
  const formData = new FormData();
  formData.append('achievementId', achievementId);
  formData.append('documentType', documentType);
  formData.append('file', file);
  const response = await apiClient.post<AchievementEvidence>(
    '/achievements/upload-evidence',
    formData,
    {
      timeout: 30_000,
      signal: options?.signal,
      onUploadProgress: (event) => {
        if (event.total) {
          options?.onProgress?.(Math.round((event.loaded * 100) / event.total));
        }
      },
    },
  );
  return response.data;
}

export async function deleteAchievementEvidence(fileId: string): Promise<void> {
  await apiClient.delete(`/achievement-evidence/${fileId}`);
}

export async function downloadAchievementEvidence(
  fileId: string,
  originalName: string,
): Promise<void> {
  const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = originalName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function getAchievementType(id: string): Promise<AchievementType> {
  return (await apiClient.get<AchievementType>(`/achievements/types/${id}`)).data;
}

export async function createAchievementType(
  input: Partial<AchievementType>,
): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>('/achievements/types', input)).data;
}

export async function updateAchievementType(
  id: string,
  input: Partial<AchievementType>,
): Promise<AchievementType> {
  return (await apiClient.put<AchievementType>(`/achievements/types/${id}`, input)).data;
}

export async function deleteAchievementType(id: string): Promise<void> {
  await apiClient.delete(`/achievements/types/${id}`);
}

export async function publishAchievementTypeSchema(id: string): Promise<AchievementType> {
  return (await apiClient.post<AchievementType>(`/achievements/types/${id}/publish`)).data;
}

export async function getReviewerApplications(
  cycleId?: string,
  status?: string,
  programId?: string,
): Promise<any[]> {
  const params: Record<string, string> = {};
  if (programId && programId !== 'ALL') {
    params.programId = programId;
  }
  if (cycleId && cycleId !== 'ALL') {
    params.cycleId = cycleId;
  }
  if (status && status !== 'ALL') {
    params.status = status;
  }
  return (await apiClient.get<any[]>('/reviewer/applications', { params })).data;
}

export interface ReviewerApplicationsPageQuery {
  cycleId?: string;
  status?: string;
  programId?: string;
  /** Tìm theo tên / MSSV / studentId (server-side, có debounce ở caller). */
  q?: string;
  submissionMethod?: string;
  sortBy?: 'submittedAt' | 'totalScore' | 'name' | 'status' | 'criterionScore';
  order?: 'asc' | 'desc';
  /** Page size 1–100. Khi có limit/cursor, server trả về envelope phân trang. */
  limit?: number;
  /** Keyset cursor từ trang trước (base64url {v, id}). */
  cursor?: string;
  /** Nhóm tab: PENDING (chưa quyết định) / DECIDED (đã quyết định). */
  decisionGroup?: 'PENDING' | 'DECIDED';
  /** Lọc theo 1 tiêu chí (mã tiêu chí, chữ hoa). Server-side qua collection links. */
  criterionCode?: string;
  /** Lọc theo trạng thái minh chứng của tiêu chí (server-side). */
  criterionStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT' | 'NOT_SUBMITTED';
}

export interface ReviewerApplicationsPageResult {
  items: any[];
  nextCursor: string | null;
  hasMore: boolean;
  total: number;
}

/**
 * Server-side filtering + sorting + cursor pagination cho danh sách hồ sơ.
 * Frontend gửi `filter + sort + pagination`, database dùng index để lọc/sort
 * và chỉ trả về một trang — không tải toàn bộ rồi `filter()`/`sort()` ở client.
 */
export async function getReviewerApplicationsPage(
  query: ReviewerApplicationsPageQuery,
): Promise<ReviewerApplicationsPageResult> {
  const params: Record<string, string> = {};
  if (query.programId && query.programId !== 'ALL') {
    params.programId = query.programId;
  }
  if (query.cycleId && query.cycleId !== 'ALL') {
    params.cycleId = query.cycleId;
  }
  if (query.status && query.status !== 'ALL') {
    params.status = query.status;
  }
  if (query.q?.trim()) {
    params.q = query.q.trim().slice(0, 100);
  }
  if (query.submissionMethod && query.submissionMethod !== 'ALL') {
    params.submissionMethod = query.submissionMethod;
  }
  if (query.sortBy) {
    params.sortBy = query.sortBy;
  }
  if (query.order) {
    params.order = query.order;
  }
  if (query.limit !== undefined) {
    params.limit = String(query.limit);
  }
  if (query.cursor) {
    params.cursor = query.cursor;
  }
  if (query.decisionGroup) {
    params.decisionGroup = query.decisionGroup;
  }
  if (query.criterionCode) {
    params.criterionCode = query.criterionCode;
  }
  if (query.criterionStatus) {
    params.criterionStatus = query.criterionStatus;
  }
  return (await apiClient.get<ReviewerApplicationsPageResult>('/reviewer/applications', { params }))
    .data;
}

export interface ReviewerApplicationStats {
  total: number;
  byStatus: Record<string, number>;
  byCycle: Array<{ cycleId: string; count: number }>;
}

/**
 * Thống kê nhẹ số lượng hồ sơ (chỉ count/group trên DB, không tải full list).
 * Dùng cho dashboard và các nơi chỉ cần tổng số.
 */
export async function getReviewerApplicationStats(query?: {
  cycleId?: string;
  programId?: string;
}): Promise<ReviewerApplicationStats> {
  const params: Record<string, string> = {};
  if (query?.cycleId) {
    params.cycleId = query.cycleId;
  }
  if (query?.programId) {
    params.programId = query.programId;
  }
  return (await apiClient.get<ReviewerApplicationStats>('/reviewer/applications/stats', { params }))
    .data;
}

export async function getReviewerApplicationDetails(id: string): Promise<any> {
  return (await apiClient.get<any>(`/reviewer/applications/${id}`)).data;
}

/**
 * Revision hiện tại của hồ sơ đã nộp. Màn hình duyệt poll endpoint này để
 * phát hiện bản nộp mới mà không tự thay detail đang xem.
 */
export async function getReviewerApplicationRevision(id: string): Promise<ApplicationRevision> {
  return (await apiClient.get<ApplicationRevision>(`/reviewer/applications/${id}/revision`)).data;
}

export async function reviewApplicationAchievement(
  id: string,
  achievementId: string,
  status: string,
  comment?: string,
  revision?: { expectedSubmissionRevision?: number; expectedReviewRevision?: number },
): Promise<any> {
  return (
    await apiClient.put<any>(`/reviewer/applications/${id}/achievements/${achievementId}/review`, {
      status,
      comment,
      expectedSubmissionRevision: revision?.expectedSubmissionRevision,
      expectedReviewRevision: revision?.expectedReviewRevision,
    })
  ).data;
}

export type ApplicationReviewDecision = 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

export type ApplicationAllowedAction =
  'DECIDE_APPROVED' | 'DECIDE_NEEDS_SUPPLEMENT' | 'DECIDE_REJECTED' | 'CONFIRM_OUTCOME' | 'UNDO';

export interface UndoableApplicationTransition {
  action: string;
  actedAt: string;
  actorUserId: string | null;
  fromStatus: string;
  id: string;
  reason: string | null;
  toStatus: string;
}

export async function enrollReviewerApplication(id: string): Promise<any> {
  return (await apiClient.post<any>(`/reviewer/applications/${id}/enroll`)).data;
}

export async function confirmReviewerApplication(id: string): Promise<any> {
  return (await apiClient.post<any>(`/reviewer/applications/${id}/confirm-outcome`)).data;
}

export async function undoReviewerApplicationTransition(
  id: string,
  transitionId: string,
  reason?: string,
): Promise<any> {
  return (
    await apiClient.post<any>(`/reviewer/applications/${id}/undo`, {
      transitionId,
      reason,
    })
  ).data;
}

export async function updateReviewerApplicationStatus(
  id: string,
  status: ApplicationReviewDecision,
  score?: number,
  scoreBreakdown?: Array<Record<string, unknown>>,
  reason?: string,
  revision?: { expectedSubmissionRevision?: number; expectedReviewRevision?: number },
): Promise<any> {
  return (
    await apiClient.put<any>(`/reviewer/applications/${id}/status`, {
      reason,
      status,
      score,
      scoreBreakdown,
      expectedSubmissionRevision: revision?.expectedSubmissionRevision,
      expectedReviewRevision: revision?.expectedReviewRevision,
    })
  ).data;
}

export interface CriteriaAppraisalCriterion {
  id: string;
  code: string;
  name: string;
  description?: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  inputSchema: Array<{
    code: string;
    label: string;
    type: string;
    required?: boolean;
    options?: Array<{ label: string; value: string }>;
  }>;
}

export interface CriterionSubmissionItem {
  hasSubmission: boolean;
  achievementId: string | null;
  sourceAchievementId: string | null;
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT' | 'NOT_SUBMITTED';
  reviewerComment: string;
  title: string;
  attributes: Record<string, unknown>;
  numericValue: number | null;
  files: Array<{
    id?: string;
    fileId?: string;
    originalName?: string;
    originalFileName?: string;
    name?: string;
    fileName?: string;
    fileUrl?: string;
    url?: string;
    mimeType?: string;
  }>;
  autoScore: number;
  manualScore: number;
  activeScore: number;
  isAutoScored: boolean;
  evidenceReviewStatus?: string | null;
  details?: any;
}

export interface CriteriaAppraisalRow {
  applicationId: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  applicationStatus: string;
  submissionMethod: string;
  submittedAt: string | null;
  totalScore: number;
  applicationForm: Record<string, unknown>;
  studyPlan: Record<string, unknown>;
  applicationPdfFileId: string | null;
  criterionSubmissions: Record<string, CriterionSubmissionItem>;
}

export interface CriteriaAppraisalResponse {
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  academicYear: string;
  criteria: CriteriaAppraisalCriterion[];
  rows: CriteriaAppraisalRow[];
  /** Chế độ phân trang server-side: tổng số hồ sơ khớp bộ lọc. */
  total?: number;
  /** Tổng số hồ sơ đã nộp tiêu chí đang xem (bỏ qua lọc trạng thái). */
  submittedTotal?: number;
  /** Tổng số hồ sơ của đợt (bỏ qua mọi bộ lọc). */
  cycleTotal?: number;
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface CriteriaAppraisalPageQuery {
  /** Mã tiêu chí đang xem (bắt buộc ở chế độ phân trang). */
  criterionCode?: string;
  /** Tìm theo tên / MSSV (server-side, có debounce ở caller). */
  q?: string;
  /** Lọc theo trạng thái thẩm định của tiêu chí (server-side). */
  reviewStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
  sortBy?: 'score' | 'name' | 'code' | 'status' | 'evidence' | string;
  order?: 'asc' | 'desc';
  /** Page size 1–100. Khi có limit/cursor, server chỉ chấm + trả về 1 trang. */
  limit?: number;
  /** Keyset cursor từ trang trước (base64url {v, id}). */
  cursor?: string;
}

export async function getCycleCriteriaAppraisal(
  cycleId: string,
  applicationIds?: string[],
  pageQuery?: CriteriaAppraisalPageQuery,
): Promise<CriteriaAppraisalResponse> {
  const params: Record<string, string> = {};
  if (applicationIds && applicationIds.length > 0) {
    params.applicationIds = applicationIds.slice(0, 500).join(',');
  }
  if (pageQuery?.criterionCode) {
    params.criterionCode = pageQuery.criterionCode;
  }
  if (pageQuery?.q?.trim()) {
    params.q = pageQuery.q.trim().slice(0, 100);
  }
  if (pageQuery?.reviewStatus) {
    params.reviewStatus = pageQuery.reviewStatus;
  }
  if (pageQuery?.sortBy) {
    params.sortBy = pageQuery.sortBy;
  }
  if (pageQuery?.order) {
    params.order = pageQuery.order;
  }
  if (pageQuery?.limit !== undefined) {
    params.limit = String(pageQuery.limit);
  }
  if (pageQuery?.cursor) {
    params.cursor = pageQuery.cursor;
  }
  return (
    await apiClient.get<CriteriaAppraisalResponse>(
      `/reviewer/applications/cycle/${cycleId}/criteria-appraisal`,
      { params: Object.keys(params).length > 0 ? params : undefined },
    )
  ).data;
}

export async function updateSingleCriterionScore(
  applicationId: string,
  criterionCode: string,
  dto: { score?: number; isAutoScored: boolean },
): Promise<any> {
  return (
    await apiClient.put<any>(
      `/reviewer/applications/${applicationId}/criteria/${criterionCode}/score`,
      dto,
    )
  ).data;
}
