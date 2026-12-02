export type ApplicationReviewDecision = 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'REJECTED';

export interface SubmittedCriterionReview {
  code: string;
  reviewStatus: string;
  reviewerComment?: string | null;
  /**
   * True khi là tiêu chí bắt buộc. `undefined` được coi như bắt buộc để giữ
   * tương thích ngược (caller cũ chưa truyền trường này).
   */
  isMandatory?: boolean;
}

const DONE_STATUSES = new Set(['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED']);

export interface ApplicationReviewOutcome {
  canFinish: boolean;
  canRejectEarly: boolean;
  decision: ApplicationReviewDecision;
  reason: string;
}

/** Hoàn tất sau khi chấm hết. Chỉ kết luận Không đạt có thể chốt sớm. */
export function resolveApplicationReviewOutcome(
  criteria: readonly SubmittedCriterionReview[],
): ApplicationReviewOutcome {
  const allReviewed = criteria.every((criterion) => DONE_STATUSES.has(criterion.reviewStatus));
  const hasResubmissionRequest = criteria.some(
    (criterion) => criterion.reviewStatus === 'NEEDS_SUPPLEMENT',
  );
  // A request for corrections takes precedence, so rejected evidence can still
  // be replaced when another submitted criterion requires resubmission.
  // Chỉ tiêu chí BẮT BUỘC bị từ chối mới lan thành REJECTED cả hồ sơ.
  // Tiêu chí tùy chọn bị từ chối chỉ bị trừ điểm (0đ), hồ sơ vẫn APPROVED.
  const mandatoryRejections = criteria.filter(
    (criterion) => criterion.reviewStatus === 'REJECTED' && criterion.isMandatory !== false,
  );
  const decision: ApplicationReviewDecision = hasResubmissionRequest
    ? 'NEEDS_SUPPLEMENT'
    : mandatoryRejections.length > 0
      ? 'REJECTED'
      : 'APPROVED';
  const criteriaForReason =
    decision === 'REJECTED'
      ? mandatoryRejections
      : criteria.filter((criterion) => criterion.reviewStatus === decision);
  const reason = criteriaForReason
    .map((criterion) => criterion.reviewerComment?.trim())
    .filter((comment): comment is string => Boolean(comment))
    .join('\n');
  return {
    canFinish: criteria.length > 0 && allReviewed,
    canRejectEarly: !allReviewed && decision === 'REJECTED',
    decision,
    reason,
  };
}
