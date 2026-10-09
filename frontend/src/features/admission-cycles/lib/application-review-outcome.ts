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

/** A reviewer cannot finish while any submitted criterion is still pending. */
export function resolveApplicationReviewOutcome(
  criteria: readonly SubmittedCriterionReview[],
  draftCodes: readonly string[],
  draftReasons: readonly string[] = [],
): { canFinish: boolean; decision: ApplicationReviewDecision; reason: string } {
  const canFinish =
    criteria.length > 0 &&
    criteria.every(
      (criterion) =>
        DONE_STATUSES.has(criterion.reviewStatus) || draftCodes.includes(criterion.code),
    );
  // A request for corrections takes precedence, so rejected evidence can still
  // be replaced when another submitted criterion requires resubmission.
  // Chỉ tiêu chí BẮT BUỘC bị từ chối mới lan thành REJECTED cả hồ sơ.
  // Tiêu chí tùy chọn bị từ chối chỉ bị trừ điểm (0đ), hồ sơ vẫn APPROVED.
  const hasMandatoryRejection = criteria.some(
    (criterion) => criterion.reviewStatus === 'REJECTED' && criterion.isMandatory !== false,
  );
  const decision: ApplicationReviewDecision =
    criteria.some((criterion) => criterion.reviewStatus === 'NEEDS_SUPPLEMENT') ||
    draftCodes.length > 0
      ? 'NEEDS_SUPPLEMENT'
      : hasMandatoryRejection
        ? 'REJECTED'
        : 'APPROVED';
  const reason = [
    ...criteria
      .filter((criterion) => criterion.reviewStatus === decision)
      .map((criterion) => criterion.reviewerComment?.trim())
      .filter((comment): comment is string => Boolean(comment)),
    ...(decision === 'NEEDS_SUPPLEMENT' ? draftReasons.filter(Boolean) : []),
  ].join('\n');
  return { canFinish, decision, reason };
}
