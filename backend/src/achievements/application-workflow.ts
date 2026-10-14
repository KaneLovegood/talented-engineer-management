import type { ApplicationStatus } from './schemas/application.schema';

/**
 * Statuses that can only exist after the application was received successfully.
 * `DRAFT` never reached intake, and an unknown status must not be treated
 * as submitted.
 */
export const SUBMITTED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];

/** Statuses that may still be edited and re-submitted inside a running cycle. */
export const RESUBMITTABLE_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'REJECTED',
];

/**
 * Hồ sơ được nộp lại trên cùng bản ghi khi còn hạn và còn đủ điều kiện:
 * PENDING, NEEDS_SUPPLEMENT, APPROVED và REJECTED đều về PENDING sau khi nộp
 * lại thành công. CLASS_ASSIGNED/CONTINUED/COMPLETED không được tự mở lại.
 */
export const IN_PLACE_RESUBMITTABLE_STATUSES: readonly ApplicationStatus[] = [
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'REJECTED',
];

export function canSubmitApplication(application: {
  requiresCriteriaResubmission?: boolean;
  status: string;
}): boolean {
  // Nháp, chờ bổ sung, chờ duyệt và cả hồ sơ đã có kết luận (đạt/không đạt)
  // đều được nộp/nộp lại trên cùng hồ sơ khi còn hạn. Hồ sơ nộp lại (đã từng
  // nộp thành công) được backend đánh dấu resubmitCount để giảng viên thấy
  // nhãn "Nộp lại"; nộp lần đầu giữ nguyên resubmitCount 0.
  return (
    application.status === 'DRAFT' ||
    IN_PLACE_RESUBMITTABLE_STATUSES.includes(application.status as ApplicationStatus)
  );
}

/**
 * Ràng buộc phụ khi chốt nộp trong transaction. Hiện mọi trạng thái được
 * nộp đều chốt trực tiếp nên luôn trả về rỗng; giữ hàm để call-site và test
 * không phải sửa khi chính sách siết lại trong tương lai.
 */
export function submissionPermissionFilter(): { requiresCriteriaResubmission?: true } {
  return {};
}

export type ApplicationSubmissionEvidence = {
  status?: string | null;
  submittedAt?: Date | string | null;
} | null;

/**
 * The single definition of "this application is in the review flow". Neither the
 * presence of a database record nor a criteria-resubmission flag proves intake,
 * because both exist before the first submission.
 */
export function hasSubmittedSuccessfully(
  application: ApplicationSubmissionEvidence | undefined,
): boolean {
  if (!application?.status) {
    return false;
  }
  const { status, submittedAt } = application;
  if (!SUBMITTED_APPLICATION_STATUSES.includes(status as ApplicationStatus)) {
    return false;
  }
  return isValidSubmittedAt(submittedAt);
}

export function isValidSubmittedAt(submittedAt: Date | string | null | undefined): boolean {
  if (submittedAt === null || submittedAt === undefined) {
    return false;
  }
  const value = submittedAt instanceof Date ? submittedAt : new Date(submittedAt);
  return !Number.isNaN(value.getTime());
}

/**
 * A cycle accepts a new submission attempt only while it is open. Re-applying
 * copies a rejected record into a fresh draft and is allowed once per cycle, so
 * the attempt ceiling is part of the workflow, not of the cycle clock.
 */
export const MAX_APPLICATION_ATTEMPTS_PER_CYCLE = 2;

export function canStartAnotherAttempt(currentAttemptNumber: number): boolean {
  return currentAttemptNumber < MAX_APPLICATION_ATTEMPTS_PER_CYCLE;
}
