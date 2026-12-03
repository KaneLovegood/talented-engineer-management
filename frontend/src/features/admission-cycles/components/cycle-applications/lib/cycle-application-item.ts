import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  getCriterionScoreValueFor,
  getCriterionSubmissionFor,
  resolveCriterionAttributeText,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { formatDateTime } from '@/lib/utils';

export interface CycleApplicationItemProps {
  app: any;
  canApprove?: boolean;
  canConfirmApp: (app: any) => boolean;
  canReviewCriterion: boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  criterionSubmissionByAppId: Map<string, any>;
  cycleId: string;
  hasUpdatePermission: boolean;
  isCriterionMode: boolean;
  isCycleEnded?: boolean;
  isFinishing?: boolean;
  isReadyForClass?: boolean;
  isReopening?: boolean;
  loadingDocId: string | null;
  onBeforeOpenApplication?: () => void;
  onConfirmOutcome: (app: any) => void;
  onOpenLetter: (app: any) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenPlan: (app: any) => void;
  onOpenRemindModal?: (app: any) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  onReceiptConfirm: (app: any) => void;
  selectedCriterion: any;
  showStatusColumn?: boolean;
}

export interface CriterionDisplayEntry {
  key: string;
  label: string;
  text: string;
}

export interface DerivedCycleApplicationState {
  canOpenDetail: boolean;
  criterionReviewStatusClass: string;
  criterionReviewStatusText: string;
  criterionSubmission: any;
  detailHref: string;
  displayStatus: string;
  dotClass: string;
  dotLabel: string;
  formattedSubmittedAt: string;
  hasActionMenu: boolean;
  isClassAssigned: boolean;
  isCustomCriterionScore: boolean;
  isPaper: boolean;
  isPaperReceived: boolean;
  isUnsubmitted: boolean;
  scoreValue: string | null;
  statusBadgeClass: string;
  statusLabel: string;
  studentIdentifier: string;
  submittedDate: string;
  submittedTime: string;
}

const DECIDED_DOT_STATUSES = new Set([
  'APPROVED',
  'CLASS_ASSIGNED',
  'COMPLETED',
  'CONTINUED',
  'NEEDS_SUPPLEMENT',
  'REJECTED',
]);

const PASSED_DOT_STATUSES = new Set(['APPROVED', 'CLASS_ASSIGNED', 'COMPLETED', 'CONTINUED']);

function getApplicationDotPresentation(
  displayStatus: string,
  statusLabel: string,
  isCycleEnded: boolean,
): { dotClass: string; dotLabel: string } {
  if (displayStatus === 'DRAFT') {
    return { dotClass: 'bg-slate-400', dotLabel: 'Chưa nộp' };
  }
  if (isCycleEnded) {
    if (PASSED_DOT_STATUSES.has(displayStatus)) {
      return { dotClass: 'bg-emerald-500', dotLabel: statusLabel };
    }
    if (displayStatus === 'REJECTED') {
      return { dotClass: 'bg-rose-500', dotLabel: statusLabel };
    }
    return { dotClass: 'bg-amber-500', dotLabel: statusLabel };
  }
  if (DECIDED_DOT_STATUSES.has(displayStatus)) {
    return { dotClass: 'bg-emerald-500', dotLabel: `Đã duyệt (${statusLabel})` };
  }
  return { dotClass: 'bg-amber-500', dotLabel: 'Chờ duyệt' };
}

function getCriterionBadgeClass(status: string): string {
  if (status === 'APPROVED') {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300';
  }
  if (status === 'REJECTED') {
    return 'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300';
  }
  return 'border border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300';
}

function cleanCriterionFieldLabel(field: any): string {
  return String(field?.label || field?.code || field?.key || '')
    .replace(/\s*\(\s*\*\s*\)\s*/g, '')
    .replace(/\s*\*\s*/g, '')
    .trim();
}

/** Extracts normalized key/label/value pairs for criterion columns & mobile cards. */
export function resolveCriterionDisplayEntries(
  criterionDisplayFields: any[],
  criterionSubmission: any,
): CriterionDisplayEntry[] {
  return criterionDisplayFields.map((field: any) => {
    const fCode = String(field?.code || field?.key || '');
    const raw = criterionSubmission?.attributes?.[fCode] ?? null;
    let text = resolveCriterionAttributeText(raw);

    if (text === '—' && criterionSubmission?.attributes) {
      const lower = fCode.trim().toLowerCase();
      for (const [k, v] of Object.entries(criterionSubmission.attributes)) {
        if (k && k.toLowerCase() === lower) {
          text = resolveCriterionAttributeText(v);
          break;
        }
      }
    }

    if (
      text === '—' &&
      criterionSubmission?.numericValue !== null &&
      criterionSubmission?.numericValue !== undefined
    ) {
      const num = criterionSubmission.numericValue;
      text = Number.isInteger(num) ? String(num) : Number(num).toFixed(2);
    }

    const matchedOption = (field?.options ?? []).find(
      (opt: any) => String(opt?.value ?? '').toLowerCase() === String(raw ?? '').toLowerCase(),
    );
    if (matchedOption?.label) {
      text = matchedOption.label;
    }

    return {
      key: fCode,
      label: cleanCriterionFieldLabel(field) || 'Nội dung nộp',
      text,
    };
  });
}

/** Derives shared status, score, timestamp, and action flags for an application row/card. */
export function deriveCycleApplicationState({
  app,
  criterionCode,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  isCriterionMode,
  isCycleEnded = false,
  onOpenRemindModal,
}: {
  app: any;
  criterionCode?: string | null;
  criterionSubmissionByAppId: Map<string, any>;
  cycleId: string;
  hasUpdatePermission: boolean;
  isCriterionMode: boolean;
  isCycleEnded?: boolean;
  onOpenRemindModal?: (app: any) => void;
}): DerivedCycleApplicationState {
  const isPaper = app.submissionMethod === 'PAPER';
  const isPaperReceived = Boolean(app.paperReceivedAt);
  const criterionSubmission = isCriterionMode
    ? getCriterionSubmissionFor(criterionSubmissionByAppId, app)
    : null;
  const criterionScoreValue = isCriterionMode
    ? getCriterionScoreValueFor(criterionSubmissionByAppId, app)
    : null;
  const totalScoreValue =
    ((app as any).score !== undefined &&
      (app as any).score !== null &&
      !isNaN(Number((app as any).score))) ||
    ((app as any).totalScore !== undefined &&
      (app as any).totalScore !== null &&
      !isNaN(Number((app as any).totalScore)))
      ? Number((app as any).score ?? (app as any).totalScore).toFixed(2)
      : null;
  let scoreValue = totalScoreValue;
  if (isCriterionMode) {
    scoreValue =
      criterionScoreValue !== null && criterionScoreValue !== undefined
        ? Number(criterionScoreValue).toFixed(2)
        : null;
  }

  const isUnsubmitted =
    app.status === 'DRAFT' || !app.submittedAt || (app.status === 'REJECTED' && !app.submittedAt);
  const canOpenDetail = app.status !== 'DRAFT';
  const isClassAssigned = app.outcomeStatus === 'CLASS_ASSIGNED' || app.status === 'CLASS_ASSIGNED';
  let displayStatus = String(app.status ?? '');
  if (isClassAssigned) {
    displayStatus = 'CLASS_ASSIGNED';
  } else if (isUnsubmitted) {
    displayStatus = 'DRAFT';
  } else if (app.outcomeStatus && statusDisplayNames[app.outcomeStatus]) {
    displayStatus = app.outcomeStatus;
  }

  const formattedSubmittedAt = formatDateTime(app.submittedAt);
  const [submittedTime, submittedDate] = formattedSubmittedAt.includes(' ')
    ? formattedSubmittedAt.split(' ')
    : ['', formattedSubmittedAt];

  const criterionReviewRaw =
    criterionSubmission?.reviewStatus ?? (app as any).criterionStatus ?? 'PENDING';

  const baseDetailHref = `/dashboard/admission-cycles/${cycleId}/applications/${app.id}`;
  const detailHref =
    isCriterionMode && criterionCode
      ? `${baseDetailHref}?criterion=${encodeURIComponent(criterionCode)}&from=filter`
      : baseDetailHref;

  const statusLabel = statusDisplayNames[displayStatus] || displayStatus;
  const dot = getApplicationDotPresentation(displayStatus, statusLabel, isCycleEnded);

  return {
    canOpenDetail,
    criterionReviewStatusClass: getCriterionBadgeClass(criterionReviewRaw),
    criterionReviewStatusText: criterionReviewStatusLabel(criterionReviewRaw),
    criterionSubmission,
    detailHref,
    displayStatus,
    dotClass: dot.dotClass,
    dotLabel: dot.dotLabel,
    formattedSubmittedAt,
    hasActionMenu: Boolean(
      canOpenDetail ||
      !isUnsubmitted ||
      (onOpenRemindModal && !isCycleEnded && isUnsubmitted) ||
      (isPaper && !isPaperReceived && hasUpdatePermission) ||
      (app.requiresCriteriaResubmission && hasUpdatePermission),
    ),
    isClassAssigned,
    isCustomCriterionScore: Boolean(
      isCriterionMode && (criterionSubmission as any)?.isAutoScored === false,
    ),
    isPaper,
    isPaperReceived,
    isUnsubmitted,
    scoreValue,
    statusBadgeClass:
      statusClassNames[displayStatus] || 'border border-slate-200 bg-slate-100 text-slate-600',
    statusLabel,
    studentIdentifier:
      app.studentCode && app.studentCode !== '—'
        ? `MSSV: ${app.studentCode}`
        : String(app.studentId ?? ''),
    submittedDate,
    submittedTime,
  };
}
