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

/** Một bình luận nháp ghim vào trường/tệp của tiêu chí (chưa gửi cho sinh viên). */
export interface FieldThread {
  fieldKey: string;
  fieldLabel: string;
  text: string;
  at: number;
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

// Con trỏ cây bút ở chế độ bình luận.
export const PEN_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='%23b45309' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/%3E%3Cpath d='m15 5 4 4'/%3E%3C/svg%3E") 2 24, pointer`;
