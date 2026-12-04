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

/** Tìm mã tiêu chí chưa chấm tiếp theo (vòng lại đầu danh sách nếu cần), bỏ qua tiêu chí hiện tại. */
export function findNextPendingCriterionCode(
  submittedCriteria: ReadonlyArray<{
    criterion: { code: string };
    hasSubmission: boolean;
    reviewStatus: string;
  }>,
  currentCode: string | null,
): string | null {
  const total = submittedCriteria.length;
  if (total === 0) {
    return null;
  }
  const currentIndex = submittedCriteria.findIndex((item) => item.criterion.code === currentCode);
  const startIndex = currentIndex >= 0 ? currentIndex : -1;
  for (let offset = 1; offset <= total; offset += 1) {
    const candidate = submittedCriteria[(startIndex + offset) % total];
    if (candidate && candidate.criterion.code !== currentCode && !isDoneItem(candidate)) {
      return candidate.criterion.code;
    }
  }
  return null;
}

export function reviewStatusClass(status: string): string {
  if (status === 'APPROVED') {
    return 'border border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'border border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200';
  }
  if (status === 'REJECTED') {
    return 'border border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200';
  }
  return 'border border-blue-200/90 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-200';
}

export function reviewStatusDotClass(status: string): string {
  if (status === 'APPROVED') {
    return 'bg-emerald-500';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'bg-amber-500';
  }
  if (status === 'REJECTED') {
    return 'bg-rose-500';
  }
  return 'bg-drive-blue dark:bg-blue-400';
}

export function resolveFinishSuccessMessage(
  decision: string,
  rejectedOptionalCount: number,
): string {
  if (decision === 'REJECTED') {
    return 'Đã kết luận hồ sơ Không đạt do có tiêu chí bắt buộc không đạt.';
  }
  if (decision === 'NEEDS_SUPPLEMENT') {
    return 'Đã gửi yêu cầu nộp lại cho sinh viên.';
  }
  if (rejectedOptionalCount > 0) {
    return `Đã duyệt Đạt, đã trừ điểm ${rejectedOptionalCount} tiêu chí tùy chọn không đạt.`;
  }
  return 'Đã chuyển hồ sơ sang tab Đã duyệt.';
}
