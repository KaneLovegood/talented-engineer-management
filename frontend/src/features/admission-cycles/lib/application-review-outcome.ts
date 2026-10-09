export type ApplicationReviewDecision = 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'REJECTED';

export interface SubmittedCriterionReview {
  code: string;
  reviewStatus: string;
  reviewerComment?: string | null;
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
  const decision: ApplicationReviewDecision =
    criteria.some((criterion) => criterion.reviewStatus === 'NEEDS_SUPPLEMENT') ||
    draftCodes.length > 0
      ? 'NEEDS_SUPPLEMENT'
      : criteria.some((criterion) => criterion.reviewStatus === 'REJECTED')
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
