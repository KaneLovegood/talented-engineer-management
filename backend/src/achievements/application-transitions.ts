import type { ApplicationStatus } from './schemas/application.schema';

/**
 * Trạng thái hồ sơ thống nhất (8 trạng thái) áp dụng chung cho ba loại đợt:
 * xét tuyển, tiếp tục học và hoàn thành.
 *
 * - DRAFT: nháp/chưa nộp.
 * - PENDING: đã nộp, chờ reviewer duyệt (nộp lần đầu và nộp lại bổ sung
 *   đều về đây).
 * - NEEDS_SUPPLEMENT: cần bổ sung minh chứng.
 * - APPROVED: đã duyệt đạt, chưa xác nhận kết quả.
 * - REJECTED: hồ sơ không đạt (không tự loại sinh viên khỏi chương trình).
 * - CLASS_ASSIGNED: đã xếp lớp (xác nhận của đợt xét tuyển).
 * - CONTINUED: đã xác nhận tiếp tục học (đợt tiếp tục học).
 * - COMPLETED: đã xác nhận hoàn thành (đợt hoàn thành).
 */
export const CONFIRMED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];

export const DECIDED_APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'APPROVED',
  'REJECTED',
  ...CONFIRMED_APPLICATION_STATUSES,
];

export const REVIEW_DECISIONS = ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** Kết luận mà reviewer được phép đưa ra từ từng trạng thái hiện tại. */
const DECISIONS_FROM_STATUS: Readonly<Record<string, readonly ReviewDecision[]>> = {
  // Hồ sơ chờ duyệt: đầy đủ ba kết luận.
  PENDING: ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'],
  // Hồ sơ cần bổ sung (kể cả vừa nộp lại): đầy đủ ba kết luận.
  NEEDS_SUPPLEMENT: ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'],
  // Sửa kết luận không đạt thành đạt.
  REJECTED: ['APPROVED'],
  // Sửa kết luận đạt khi chưa xác nhận (chưa xếp lớp/xác nhận).
  APPROVED: ['NEEDS_SUPPLEMENT', 'REJECTED'],
};

export function isConfirmedApplicationStatus(status: string): boolean {
  return (CONFIRMED_APPLICATION_STATUSES as readonly string[]).includes(status);
}

/**
 * Các quyết định reviewer được phép đưa ra từ trạng thái hiện tại.
 * Trả về null khi hồ sơ đã xác nhận: phải hoàn tác bước xác nhận trước khi
 * sửa kết luận.
 */
export function allowedDecisionsFrom(status: string): readonly ReviewDecision[] | null {
  if (isConfirmedApplicationStatus(status)) {
    return null;
  }
  return DECISIONS_FROM_STATUS[status] ?? [];
}

export type ConfirmTarget = 'CLASS_ASSIGNED' | 'CONTINUED' | 'COMPLETED';

/** Bước xác nhận riêng sau APPROVED theo loại đợt. */
export function confirmTargetForCycleType(cycleType: string): ConfirmTarget {
  if (cycleType === 'PROMOTION') {
    return 'CONTINUED';
  }
  if (cycleType === 'COMPLETION') {
    return 'COMPLETED';
  }
  // ADMISSION và SUPPLEMENTARY_RECRUITMENT đều xác nhận bằng xếp lớp.
  return 'CLASS_ASSIGNED';
}

export const APPLICATION_ALLOWED_ACTIONS = [
  'DECIDE_APPROVED',
  'DECIDE_NEEDS_SUPPLEMENT',
  'DECIDE_REJECTED',
  'CONFIRM_OUTCOME',
  'UNDO',
] as const;
export type ApplicationAllowedAction = (typeof APPLICATION_ALLOWED_ACTIONS)[number];

/**
 * Hành động cán bộ được phép thực hiện, do backend suy ra để giao diện không
 * tự suy đoán. UNDO chỉ xuất hiện khi còn thao tác mới nhất chưa bị hoàn tác.
 */
export function allowedActionsForApplication(input: {
  cycleType: string;
  hasUndoableTransition: boolean;
  status: string;
  outcomeStatus?: string | null;
}): ApplicationAllowedAction[] {
  const { hasUndoableTransition, outcomeStatus, status } = input;
  const actions = new Set<ApplicationAllowedAction>();
  const decisions = outcomeStatus ? null : allowedDecisionsFrom(status);
  if (decisions) {
    for (const decision of decisions) {
      if (decision === 'APPROVED') {
        actions.add('DECIDE_APPROVED');
      } else if (decision === 'NEEDS_SUPPLEMENT') {
        actions.add('DECIDE_NEEDS_SUPPLEMENT');
      } else {
        actions.add('DECIDE_REJECTED');
      }
    }
  }
  if (
    status === 'APPROVED' &&
    !outcomeStatus &&
    input.cycleType !== 'PROMOTION' &&
    input.cycleType !== 'COMPLETION'
  ) {
    actions.add('CONFIRM_OUTCOME');
  }
  if (hasUndoableTransition) {
    actions.add('UNDO');
  }
  return [...actions];
}

/**
 * Guard chu trình cho cán bộ: đợt chưa mở (DRAFT hoặc chưa tới ngày nhận hồ
 * sơ) thì không được xử lý; hết hạn hoặc ENDED vẫn cho duyệt, xác nhận,
 * hoàn tác. Sinh viên dùng guard riêng, chặt hơn.
 */
export function isCycleOpenForStaff(cycle: {
  applicationStartAt?: Date | string | null;
  status: string;
}): boolean {
  if (cycle.status !== 'IN_PROGRESS') {
    return false;
  }
  if (cycle.applicationStartAt === null || cycle.applicationStartAt === undefined) {
    return cycle.status === 'IN_PROGRESS';
  }
  const start = new Date(cycle.applicationStartAt).getTime();
  if (Number.isNaN(start)) {
    return cycle.status === 'IN_PROGRESS';
  }
  return Date.now() >= start;
}
