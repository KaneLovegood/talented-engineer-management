/**
 * Mở biểu mẫu minh chứng sinh viên đã nộp trong tab mới để giảng viên thẩm
 * định, rồi đồng bộ kết quả về tab danh sách qua sự kiện localStorage.
 * Tái dùng đúng pattern của tab khai báo tiêu chí (criterion-preview).
 */
export const EVIDENCE_REVIEW_STORAGE_KEY = 'kstn_evidence_review';
export const EVIDENCE_REVIEW_RESULT_KEY = 'kstn_evidence_review_result';

export interface EvidenceReviewTabPayload {
  /** Id hồ sơ xét tuyển (detail.id phía reviewer). */
  appId: string;
  /** Id minh chứng nguồn (sourceAchievementId) cần thẩm định. */
  sourceAchievementId: string;
  criterionCode: string;
  studentName?: string;
  studentCode?: string;
  cycleName?: string;
  timestamp?: number;
}

export interface EvidenceReviewResult {
  appId: string;
  sourceAchievementId: string;
  status: string;
  at: number;
}

export function openEvidenceReviewTab(payload: EvidenceReviewTabPayload) {
  try {
    localStorage.setItem(
      EVIDENCE_REVIEW_STORAGE_KEY,
      JSON.stringify({ ...payload, timestamp: Date.now() }),
    );
  } catch (err) {
    console.error('Failed to save evidence review payload to localStorage:', err);
  }

  window.open('/preview/evidence', '_blank', 'noopener,noreferrer');
}

export function readEvidenceReviewPayload(): EvidenceReviewTabPayload | null {
  try {
    const raw = localStorage.getItem(EVIDENCE_REVIEW_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as EvidenceReviewTabPayload;
    if (!parsed?.appId || !parsed?.sourceAchievementId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Tab thẩm định gọi sau mỗi lần chốt trạng thái để tab danh sách tải lại. */
export function writeEvidenceReviewResult(result: Omit<EvidenceReviewResult, 'at'>) {
  try {
    localStorage.setItem(EVIDENCE_REVIEW_RESULT_KEY, JSON.stringify({ ...result, at: Date.now() }));
  } catch {
    // Bỏ qua: tab danh sách vẫn tươi lại nhờ sự kiện focus.
  }
}
