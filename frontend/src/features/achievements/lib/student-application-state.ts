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
    label: 'Đã nộp hồ sơ',
  },
  AWAITING_SUBMISSION: {
    badgeClassName: 'border border-amber-200 bg-amber-50 text-amber-700',
    dotClassName: 'bg-amber-500',
    label: 'Đang soạn nháp',
  },
  CANCELLED: {
    badgeClassName: 'border border-slate-200 bg-slate-50 text-slate-600',
    dotClassName: 'bg-slate-400',
    label: 'Đã hủy',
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
    label: 'Cần bổ sung hồ sơ',
  },
  PENDING: {
    badgeClassName: 'border border-blue-200 bg-blue-50 text-blue-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã nộp hồ sơ',
  },
  REJECTED: {
    badgeClassName: 'border border-rose-200 bg-rose-50 text-rose-700',
    dotClassName: 'bg-rose-500',
    label: 'Hồ sơ không đạt',
  },
  RESUBMITTED: {
    badgeClassName: 'border border-blue-200 bg-blue-50 text-blue-700',
    dotClassName: 'bg-blue-500',
    label: 'Đã nộp lại bổ sung',
  },
  SCORED: {
    badgeClassName: 'border border-teal-200 bg-teal-50 text-teal-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã nộp hồ sơ',
  },
  SUBMITTED: {
    badgeClassName: 'border border-blue-200 bg-blue-50 text-blue-700',
    dotClassName: 'bg-emerald-500',
    label: 'Đã nộp hồ sơ',
  },
  UNDER_REVIEW: {
    badgeClassName: 'border border-indigo-200 bg-indigo-50 text-indigo-700',
    dotClassName: 'animate-pulse bg-indigo-500',
    label: 'Đang xét duyệt',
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

  const cycleClosed =
    cycle.status !== 'IN_PROGRESS' || now >= new Date(cycle.applicationEndAt).getTime();
  const cyclePaused = cycle.status === 'IN_PROGRESS' && cycle.intakePaused === true;

  return {
    canReapply:
      mode === 'REJECTED' &&
      application?.canReapply === true &&
      !cycleClosed &&
      !ROSTER_CYCLE_TYPES.has(cycle.type),
    cycleClosed,
    hasSubmittedSuccessfully,
    initialStep: resolveInitialStep(mode),
    // A paused cycle only blocks a first submission. A record already in intake
    // keeps being reviewed, scored and supplemented.
    isIntakeBlocked: cyclePaused && !hasSubmittedSuccessfully,
    mode,
    profileBlocked: !input.profileComplete,
    // Pausing intake never grants or removes edit rights by itself.
    readOnly: cycleClosed || !isModeEditable(mode, needsCriteriaResubmission),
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
    case 'AWAITING_SUBMISSION':
    case 'DRAFT': {
      return 'DRAFT';
    }
    case 'APPROVED':
    case 'PENDING':
    case 'RESUBMITTED':
    case 'SCORED':
    case 'SUBMITTED':
    case 'UNDER_REVIEW': {
      return 'SUBMITTED';
    }
    case 'CANCELLED': {
      return 'CANCELLED';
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

/** A decided or cancelled record is never edited in place. */
function isModeEditable(mode: StudentApplicationMode, needsCriteriaResubmission: boolean): boolean {
  switch (mode) {
    case 'CRITERIA_RESUBMISSION':
    case 'DRAFT':
    case 'NEW':
    case 'SUPPLEMENT': {
      return true;
    }
    case 'SUBMITTED': {
      return needsCriteriaResubmission;
    }
    default: {
      return false;
    }
  }
}

function resolveInitialStep(mode: StudentApplicationMode): 1 | 2 | 4 {
  switch (mode) {
    case 'CRITERIA_RESUBMISSION': {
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
