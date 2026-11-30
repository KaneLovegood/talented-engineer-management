import type { ApplicationRevision } from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';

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
  sortBy?: 'submittedAt' | 'totalScore' | 'name' | 'status' | 'criterionScore' | `attr:${string}`;
  order?: 'asc' | 'desc';
  /** Page size 1–100. Khi có limit/cursor, server trả về envelope phân trang. */
  limit?: number;
  /** Keyset cursor từ trang trước (base64url {v, id}). */
  cursor?: string;
  /** Nhóm tab: PENDING (chưa quyết định) / DECIDED (đã quyết định) / UNSUBMITTED (chưa nộp). */
  decisionGroup?: 'PENDING' | 'DECIDED' | 'UNSUBMITTED' | 'PASSED' | 'FAILED';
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
  bySubmissionMethod?: Record<string, number>;
  unsubmittedCount?: number;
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
  transitionId?: string,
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
  options?: { sendEmail?: boolean },
): Promise<any> {
  return (
    await apiClient.put<any>(`/reviewer/applications/${id}/status`, {
      reason,
      status,
      score,
      scoreBreakdown,
      expectedSubmissionRevision: revision?.expectedSubmissionRevision,
      expectedReviewRevision: revision?.expectedReviewRevision,
      sendEmail: options?.sendEmail,
    })
  ).data;
}
