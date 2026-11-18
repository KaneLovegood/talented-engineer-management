import type {
  ActiveCycle,
  ApplicationStatus,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

export type StudentApplicationMode =
  | 'NEW'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'SUPPLEMENT'
  | 'CRITERIA_RESUBMISSION'
  | 'REJECTED'
  | 'CANCELLED'
  | 'UNKNOWN';

export interface StatusPresentation {
  badgeClassName: string;
  dotClassName: string;
  label: string;
}

export interface StudentApplicationViewState {
  /** The cycle's single re-application is still available. */
  canReapply: boolean;
  /** Quyền sửa do backend tính (tách khỏi suy luận client). */
  canEdit: boolean;
  /** Quyền nộp do backend tính. */
  canSubmit: boolean;
  /** Lý do bị chặn do backend trả (null khi đủ điều kiện). */
  blockedReasonCode: string | null;
  /** The cycle ended or passed its deadline. Distinct from a paused intake. */
  cycleClosed: boolean;
  /** The record reached intake at least once. Comes from the backend, never guessed. */
  hasSubmittedSuccessfully: boolean;
  initialStep: 1 | 2 | 4;
  /** A paused cycle blocks only a first submission. */
  isIntakeBlocked: boolean;
  mode: StudentApplicationMode;
  /** The cycle is closed, or this status no longer allows editing. */
  readOnly: boolean;
  /** Personal profile data is still missing. */
  profileBlocked: boolean;
  statusPresentation: StatusPresentation;
}

/** Roster cycles keep one application per student and are not re-appliable. */
const ROSTER_CYCLE_TYPES = new Set<ActiveCycle['type']>(['PROMOTION', 'COMPLETION']);

/**
 * Presentation keeps the exact per-status wording and colours the screen used
 * before, while `mode` stays the coarse policy union below.
 */
type PresentedStatus = ApplicationStatus | 'ENDED';

const PRESENTED_STATUS_PRESENTATION: Record<PresentedStatus, StatusPresentation> = {
  APPROVED: {
    badgeClassName: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã duyệt',
  },
  CLASS_ASSIGNED: {
    badgeClassName: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã duyệt',
  },
  COMPLETED: {
    badgeClassName: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã duyệt',
  },
  CONTINUED: {
    badgeClassName: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã duyệt',
  },
  DRAFT: {
    badgeClassName: 'border border-amber-200 bg-amber-50 text-amber-700',
    dotClassName: 'bg-amber-500',
    label: 'Đang soạn nháp',
  },
  ENDED: {
    badgeClassName: 'border border-rose-200 bg-rose-50 text-rose-700',
    dotClassName: 'bg-rose-500',
    label: 'Đã kết thúc',
  },
  NEEDS_SUPPLEMENT: {
    badgeClassName: 'border border-orange-300 bg-orange-50 text-orange-700',
    dotClassName: 'animate-pulse bg-orange-500',
    label: 'Cần bổ sung',
  },
  PENDING: {
    badgeClassName: 'border border-blue-200 bg-blue-50 text-blue-700',
    dotClassName: 'bg-blue-500',
    label: 'Chờ duyệt',
  },
  REJECTED: {
    badgeClassName: 'border border-rose-200 bg-rose-50 text-rose-700',
    dotClassName: 'bg-rose-500',
    label: 'Bị từ chối',
  },
};

const NEW_PRESENTATION: StatusPresentation = {
  badgeClassName: 'border border-blue-200 bg-blue-50 text-blue-700',
  dotClassName: 'bg-blue-500',
  label: 'Đang nhận hồ sơ',
};

const CRITERIA_RESUBMISSION_PRESENTATION: StatusPresentation = {
  badgeClassName: 'border border-orange-300 bg-orange-50 text-orange-700',
  dotClassName: 'animate-pulse bg-orange-500',
  label: 'Cần nộp lại tiêu chí',
};

const UNKNOWN_PRESENTATION: StatusPresentation = {
  badgeClassName: 'border border-slate-200 bg-slate-50 text-slate-600',
  dotClassName: 'bg-slate-400',
  label: 'Chưa rõ trạng thái',
};

/**
 * The one place that decides what the application screen shows. The header,
 * banner, footer, reducer and submit handler all read this, so the policy cannot
 * drift between them.
 *
 * `now` is a parameter rather than a clock read so the result is a pure function
 * of its input and renders identically on every evaluation.
 *
 * Opening a past attempt read-only is the caller's concern; combine its flag with
 * `readOnly` rather than teaching this module about history.
 */
export function deriveStudentApplicationState(input: {
  application: StudentApplication | null;
  cycle: ActiveCycle;
  now: number;
  profileComplete: boolean;
}): StudentApplicationViewState {
  const { application, cycle, now } = input;
  const hasSubmittedSuccessfully = application?.hasSubmittedSuccessfully === true;
  const needsCriteriaResubmission = application?.requiresCriteriaResubmission === true;
  const mode = resolveMode({ application, hasSubmittedSuccessfully, needsCriteriaResubmission });

  const cycleStatusInProgress = cycle.status === 'IN_PROGRESS';
  const deadlinePassed = now >= new Date(cycle.applicationEndAt).getTime();
  // Hồ sơ được yêu cầu bổ sung (NEEDS_SUPPLEMENT / nộp lại tiêu chí) vẫn sửa
  // và nộp bổ sung sau hạn đăng ký ban đầu miễn là đợt còn IN_PROGRESS.
  const inSupplementAfterDeadline =
    cycleStatusInProgress &&
    deadlinePassed &&
    (mode === 'SUPPLEMENT' || mode === 'CRITERIA_RESUBMISSION');
  const cycleClosed = !cycleStatusInProgress || (deadlinePassed && !inSupplementAfterDeadline);
  const cyclePaused = cycle.status === 'IN_PROGRESS' && cycle.intakePaused === true;
  // Quyền sửa/nộp dùng capability backend khi có; client cũ thiếu revision thì
  // rơi về suy luận mode. Bỏ nhánh dựa riêng mode khiến trạng thái sau xếp
  // lớp cũng hiện nút sửa: CLASS_ASSIGNED/CONTINUED/COMPLETED không bao giờ
  // có canEdit từ backend.
  const hasCapability =
    application !== null &&
    typeof application.canEdit === 'boolean' &&
    typeof application.canSubmit === 'boolean';
  const canEdit = hasCapability
    ? Boolean(application?.canEdit) && !cycleClosed
    : !cycleClosed && isModeEditable(mode, needsCriteriaResubmission, application);
  const canSubmit = hasCapability ? Boolean(application?.canSubmit) && !cycleClosed : canEdit;
  const blockedReasonCode = application?.blockedReasonCode ?? null;

  return {
    canReapply:
      mode === 'REJECTED' &&
      application?.canReapply === true &&
      !cycleClosed &&
      !ROSTER_CYCLE_TYPES.has(cycle.type),
    canEdit,
    canSubmit,
    blockedReasonCode,
    cycleClosed,
    hasSubmittedSuccessfully,
    initialStep: resolveInitialStep(mode),
    // A paused cycle only blocks a first submission. A record already in intake
    // keeps being reviewed, scored and supplemented.
    isIntakeBlocked: cyclePaused && !hasSubmittedSuccessfully,
    mode,
    profileBlocked: !input.profileComplete,
    // Pausing intake never grants or removes edit rights by itself.
    readOnly: !canEdit,
    statusPresentation: resolvePresentation({
      application,
      cycleClosed,
      mode,
      needsCriteriaResubmission,
    }),
  };
}

function resolvePresentation(input: {
  application: StudentApplication | null;
  cycleClosed: boolean;
  mode: StudentApplicationMode;
  needsCriteriaResubmission: boolean;
}): StatusPresentation {
  if (input.cycleClosed) {
    return PRESENTED_STATUS_PRESENTATION.ENDED;
  }
  if (input.mode === 'NEW') {
    return NEW_PRESENTATION;
  }
  if (input.mode === 'CRITERIA_RESUBMISSION') {
    return CRITERIA_RESUBMISSION_PRESENTATION;
  }
  const status = input.application?.status;
  if (!status || !(status in PRESENTED_STATUS_PRESENTATION)) {
    return UNKNOWN_PRESENTATION;
  }
  return PRESENTED_STATUS_PRESENTATION[status as PresentedStatus];
}

function resolveMode(input: {
  application: StudentApplication | null;
  hasSubmittedSuccessfully: boolean;
  needsCriteriaResubmission: boolean;
}): StudentApplicationMode {
  const { application, hasSubmittedSuccessfully, needsCriteriaResubmission } = input;
  // The API returns a draft-shaped object with `id: null` for a cycle with no
  // record, so the id is what separates "new" from "already saved".
  if (!application || application.id === null) {
    return 'NEW';
  }
  // A criteria change never applies to a record that never reached intake.
  if (needsCriteriaResubmission && hasSubmittedSuccessfully) {
    return 'CRITERIA_RESUBMISSION';
  }
  switch (application.status) {
    case 'DRAFT': {
      return 'DRAFT';
    }
    case 'PENDING': {
      return 'SUBMITTED';
    }
    case 'APPROVED':
    case 'CLASS_ASSIGNED':
    case 'CONTINUED':
    case 'COMPLETED': {
      return 'SUBMITTED';
    }
    case 'NEEDS_SUPPLEMENT': {
      return 'SUPPLEMENT';
    }
    case 'REJECTED': {
      return 'REJECTED';
    }
    default: {
      return 'UNKNOWN';
    }
  }
}

/** Hồ sơ đạt/cần bổ sung/không đạt được sửa/nộp lại khi backend cho phép. */
function isModeEditable(
  mode: StudentApplicationMode,
  needsCriteriaResubmission: boolean,
  application?: StudentApplication | null,
): boolean {
  if (
    application !== null &&
    application !== undefined &&
    typeof application.canEdit === 'boolean'
  ) {
    return application.canEdit;
  }
  switch (mode) {
    case 'CRITERIA_RESUBMISSION':
    case 'DRAFT':
    case 'NEW':
    case 'SUPPLEMENT': {
      return true;
    }
    case 'REJECTED': {
      return true;
    }
    case 'SUBMITTED': {
      return needsCriteriaResubmission || application?.status === 'PENDING';
    }
    default: {
      return false;
    }
  }
}

function resolveInitialStep(mode: StudentApplicationMode): 1 | 2 | 4 {
  switch (mode) {
    case 'CRITERIA_RESUBMISSION':
    case 'SUPPLEMENT': {
      return 2;
    }
    case 'DRAFT':
    case 'NEW': {
      return 1;
    }
    default: {
      return 4;
    }
  }
}

/** Copy hiển thị cho từng lý do bị chặn nộp do backend trả. */
export function blockedReasonMessage(code: string | null | undefined): string | null {
  switch (code) {
    case 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT': {
      return 'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.';
    }
    case 'CYCLE_NOT_ELIGIBLE': {
      return 'Bạn không thuộc ngành/khóa của đợt xét tuyển này.';
    }
    case 'CYCLE_NOT_IN_ROSTER': {
      return 'Bạn không thuộc danh sách xét duyệt của đợt này.';
    }
    case 'CYCLE_CLOSED': {
      return 'Đợt xét tuyển đã hết hạn nộp hồ sơ.';
    }
    default: {
      return null;
    }
  }
}

/** Nhãn "Nộp lại" cho hồ sơ đã nộp lại thành công (hiển thị cùng Chờ duyệt). */
export function resubmissionBadge(application: StudentApplication | null): string | null {
  if (!application || application.id === null) {
    return null;
  }
  if (application.status === 'PENDING' && (application.resubmitCount ?? 0) > 0) {
    return 'Nộp lại';
  }
  return null;
}

/** Thành tích mới chỉ Chờ duyệt; dòng nộp lại có thêm nhãn Nộp lại. */
export function achievementResubmitBadge(item: {
  isResubmitted?: boolean;
  reviewStatus?: string;
}): string | null {
  if (item.isResubmitted === true && item.reviewStatus === 'PENDING') {
    return 'Nộp lại';
  }
  return null;
}
