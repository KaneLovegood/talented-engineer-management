import { apiClient } from '@/features/auth/api/auth.api';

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
