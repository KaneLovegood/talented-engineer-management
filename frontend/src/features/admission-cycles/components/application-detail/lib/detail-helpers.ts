'use client';

import {
  APPLICATION_STATUS_LABELS,
  CRITERION_REVIEW_STATUS_LABELS,
} from '@/features/admission-cycles/lib/review-status-vocabulary';

// Nhãn trạng thái dùng chung toàn cụm duyệt (xem review-status-vocabulary):
// cùng status code thì mọi màn hình hiển thị cùng một chữ.
export const statusDisplayNames = APPLICATION_STATUS_LABELS;
export const reviewStatusNames = CRITERION_REVIEW_STATUS_LABELS;

/** Một tiêu chí được coi là "đã xong" khi đã chốt 1 trong 3 trạng thái này. */
export const DONE_REVIEW_STATUSES = ['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'];

export function isDoneItem(item: { hasSubmission: boolean; reviewStatus: string }): boolean {
  return item.hasSubmission && DONE_REVIEW_STATUSES.includes(item.reviewStatus);
}

export function isActionableItem(item: { hasSubmission: boolean; reviewStatus: string }): boolean {
  return item.hasSubmission && !isDoneItem(item);
}

export function reviewStatusClass(status: string): string {
  if (status === 'APPROVED') {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'border border-amber-200 bg-amber-50 text-amber-700';
  }
  if (status === 'REJECTED') {
    return 'border border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border border-blue-200 bg-blue-50 text-blue-700';
}
