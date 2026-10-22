/**
 * Điều kiện nộp hồ sơ dùng chung cho mọi entry point của sinh viên
 * (list/detail/create draft/save/submit/reapply).
 *
 * Quy tắc đã chốt với người dùng (2026-10-10):
 * - ADMISSION khớp đúng ngành + khóa; khoa phải nhất quán với ngành, không phải
 *   nhánh OR mở rộng quyền.
 * - Chỉ chặn mọi đợt ADMISSION khi sinh viên hiện đang có phân lớp KSTN
 *   (enrollment ACTIVE + classId hiện hành trỏ tới lớp còn tồn tại trong DB).
 *   ACTIVE với classId null không bị chặn; lastClassId/lịch sử không gây chặn.
 * - PROMOTION/COMPLETION giữ điều kiện roster.
 */

export type EligibilityBlockedReasonCode =
  | 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT'
  | 'CYCLE_NOT_ELIGIBLE'
  | 'CYCLE_NOT_IN_ROSTER'
  | 'CYCLE_CLOSED';

export interface ApplicationEligibility {
  canSubmit: boolean;
  canEdit: boolean;
  blockedReasonCode: EligibilityBlockedReasonCode | null;
}

export interface EligibilityInput {
  cycleType: string;
  /** Đợt còn đang mở nhận hồ sơ (IN_PROGRESS + trong hạn). */
  cycleOpen: boolean;
  /** Sinh viên có trong roster của đợt (PROMOTION/COMPLETION). */
  inRoster: boolean;
  /** Khớp ngành + khóa của chương trình. */
  programEligible: boolean;
  /** Khoa của user nhất quán với khoa của ngành (không phải nhánh OR). */
  facultyConsistent: boolean;
  /** Đang có phân lớp KSTN hiện hành trong database. */
  hasCurrentClassAssignment: boolean;
  /** Sinh viên còn hồ sơ ở trạng thái được sửa trong đợt. */
  hasEditableApplication: boolean;
  /** Sinh viên còn hồ sơ ở trạng thái được nộp trong đợt. */
  hasSubmittableApplication: boolean;
  /** Đã tồn tại bản ghi hồ sơ trong đợt (phân biệt "chưa từng nộp" với "hồ sơ không được sửa"). */
  hasApplication: boolean;
}

export function isAdmissionCycleType(cycleType: string): boolean {
  return cycleType === 'ADMISSION' || cycleType === 'SUPPLEMENTARY_RECRUITMENT';
}

export function resolveApplicationEligibility(input: EligibilityInput): ApplicationEligibility {
  if (isAdmissionCycleType(input.cycleType)) {
    if (input.hasCurrentClassAssignment) {
      return {
        canSubmit: false,
        canEdit: false,
        blockedReasonCode: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
      };
    }
    if (!input.programEligible || !input.facultyConsistent) {
      return { canSubmit: false, canEdit: false, blockedReasonCode: 'CYCLE_NOT_ELIGIBLE' };
    }
    if (!input.cycleOpen) {
      return { canSubmit: false, canEdit: false, blockedReasonCode: 'CYCLE_CLOSED' };
    }
    // Chưa từng nộp nhưng đủ điều kiện + đợt mở: được tạo/sửa nháp đầu tiên.
    // Không có bản ghi thì `hasEditableApplication` luôn false nên phải xét
    // riêng, nếu không form bước 1 bị khóa read-only và prefill không apply.
    if (!input.hasApplication) {
      return { canSubmit: false, canEdit: true, blockedReasonCode: null };
    }
    return {
      canSubmit: input.hasSubmittableApplication,
      canEdit: input.hasEditableApplication,
      blockedReasonCode: null,
    };
  }

  // PROMOTION/COMPLETION: chỉ hồ sơ thuộc roster và enrollment đúng SV,
  // đúng chương trình mới được nộp.
  if (!input.inRoster) {
    return { canSubmit: false, canEdit: false, blockedReasonCode: 'CYCLE_NOT_IN_ROSTER' };
  }
  if (!input.cycleOpen) {
    return { canSubmit: false, canEdit: false, blockedReasonCode: 'CYCLE_CLOSED' };
  }
  // Chưa từng nộp nhưng đủ điều kiện roster + đợt mở: được tạo/sửa nháp đầu tiên.
  if (!input.hasApplication) {
    return { canSubmit: false, canEdit: true, blockedReasonCode: null };
  }
  return {
    canSubmit: input.hasSubmittableApplication,
    canEdit: input.hasEditableApplication,
    blockedReasonCode: null,
  };
}
