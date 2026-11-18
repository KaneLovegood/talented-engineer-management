'use client';

import { Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  type ApplicationCriteriaSummary,
  getCriterionScoreValueFor,
  getCriterionSubmissionFor,
  markCycleApplicationsReturn,
  resolveCriterionAttributeText,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { CycleApplicationCriteriaProgress } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-criteria-progress';
import { CycleApplicationRowMenu } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row-menu';
import { CycleCriterionEvidence } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-evidence';
import { CycleCriterionReview } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-review';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { formatDateTime } from '@/lib/utils';

interface CycleApplicationRowProps {
  app: any;
  canApprove?: boolean;
  canReviewCriterion: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  criterionSubmissionByAppId: Map<string, any>;
  criteriaSummary?: ApplicationCriteriaSummary | null;
  cycleId: string;
  hasUpdatePermission: boolean;
  isCriterionMode: boolean;
  isCycleEnded?: boolean;
  isReadyForClass?: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onOpenLetter: (app: any) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenPlan: (app: any) => void;
  onReceiptConfirm: (app: any) => void;
  onOpenRemindModal?: (app: any) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  isFinishing?: boolean;
  isReopening?: boolean;
  selectedCriterion: any;
  showStatusColumn?: boolean;
}

function getApplicationDotClass(status: string): string {
  switch (status) {
    case 'APPROVED':
    case 'CLASS_ASSIGNED':
    case 'COMPLETED':
    case 'CONTINUED':
      return 'bg-emerald-500';
    case 'PENDING':
    case 'NEEDS_SUPPLEMENT':
      return 'bg-amber-500';
    case 'REJECTED':
      return 'bg-rose-500';
    case 'DRAFT':
    default:
      return 'bg-slate-400';
  }
}

// Một dòng hồ sơ trong bảng danh sách phong cách Google Drive.
export function CycleApplicationRow({
  app,
  canApprove = false,
  canReviewCriterion,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  criterionSubmissionByAppId,
  criteriaSummary,
  cycleId,
  hasUpdatePermission,
  isCriterionMode,
  isCycleEnded = false,
  isReadyForClass = false,
  loadingDocId,
  onConfirmOutcome,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onReceiptConfirm,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  isFinishing = false,
  isReopening = false,
  selectedCriterion,
  showStatusColumn = true,
}: CycleApplicationRowProps) {
  const router = useRouter();
  const detailHref = `/dashboard/admission-cycles/${cycleId}/applications/${app.id}`;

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
  const scoreValue = isCriterionMode
    ? criterionScoreValue !== null && criterionScoreValue !== undefined
      ? Number(criterionScoreValue).toFixed(2)
      : null
    : totalScoreValue;

  const isUnsubmitted =
    app.status === 'DRAFT' || !app.submittedAt || (app.status === 'REJECTED' && !app.submittedAt);
  const canOpenDetail = app.status !== 'DRAFT';
  const isClassAssigned = app.outcomeStatus === 'CLASS_ASSIGNED' || app.status === 'CLASS_ASSIGNED';
  const displayStatus = isClassAssigned
    ? 'CLASS_ASSIGNED'
    : isUnsubmitted
      ? 'DRAFT'
      : app.outcomeStatus && statusDisplayNames[app.outcomeStatus]
        ? app.outcomeStatus
        : app.status;
  const statusLabel = statusDisplayNames[displayStatus] || displayStatus;
  const dotClass = getApplicationDotClass(displayStatus);

  const formattedSubmittedAt = formatDateTime(app.submittedAt);
  const submittedParts = formattedSubmittedAt.includes(' ')
    ? formattedSubmittedAt.split(' ')
    : ['', formattedSubmittedAt];
  const submittedTime = submittedParts[0];
  const submittedDate = submittedParts[1];

  const navigateToDetail = () => {
    markCycleApplicationsReturn(cycleId);
    router.push(detailHref);
  };

  const handleRowActivate = (target: HTMLElement) => {
    if (!canOpenDetail) {
      return;
    }
    if (
      target.closest(
        'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
      )
    ) {
      return;
    }
    navigateToDetail();
  };

  return (
    <tr
      tabIndex={canOpenDetail ? 0 : undefined}
      onClick={(e) => handleRowActivate(e.target as HTMLElement)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && canOpenDetail) {
          handleRowActivate(e.target as HTMLElement);
        }
      }}
      className={`group min-h-14 border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70 ${
        canOpenDetail ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      {/* Sinh viên kèm chấm trạng thái */}
      <td className="max-w-[280px] px-4 py-2.5 text-left">
        <div className="flex items-start gap-2.5">
          <div className="pt-1.5">
            <SimpleTooltip content={statusLabel}>
              <span
                className={`block size-2 shrink-0 rounded-full ${dotClass}`}
                aria-label={statusLabel}
              />
            </SimpleTooltip>
          </div>
          <div className="min-w-0 flex-1">
            <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
              {app.studentName || 'Sinh viên'}
            </div>
            <div className="truncate font-mono text-xs text-slate-500 dark:text-neutral-400">
              {app.studentCode && app.studentCode !== '—'
                ? `MSSV: ${app.studentCode}`
                : app.studentId}
            </div>
          </div>
        </div>
      </td>

      {/* Hình thức nộp */}
      <td className="px-4 py-2.5 text-left whitespace-nowrap">
        {isPaper ? (
          <div>
            <div className="text-xs font-medium text-amber-700 sm:text-sm dark:text-amber-400">
              Nộp giấy
            </div>
            <div className="text-xs text-slate-500 dark:text-neutral-400">
              {isPaperReceived ? 'Đã nhận' : 'Chờ nộp'}
            </div>
          </div>
        ) : (
          <span className="text-xs font-medium text-slate-700 sm:text-sm dark:text-neutral-300">
            Trực tuyến
          </span>
        )}
      </td>

      {/* Thời điểm nộp */}
      <td className="px-4 py-2.5 text-left whitespace-nowrap">
        <div className="max-w-full">
          <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
            {submittedDate || formattedSubmittedAt}
          </div>
          {submittedDate && (
            <div className="truncate text-xs text-slate-500 tabular-nums dark:text-neutral-400">
              {submittedTime}
            </div>
          )}
        </div>
      </td>

      {/* Tiến độ tiêu chí (chế độ xem tất cả) */}
      {!isCriterionMode && (
        <td className="max-w-[240px] min-w-[180px] px-4 py-2.5 text-left">
          <CycleApplicationCriteriaProgress
            summary={criteriaSummary}
            isReadyForClass={isReadyForClass}
          />
        </td>
      )}

      {/* Các trường đã nộp của tiêu chí đang lọc */}
      {isCriterionMode && (
        <td className="px-4 py-2.5 text-left" onClick={(e) => e.stopPropagation()}>
          <CycleCriterionEvidence key={selectedCriterion?.code} submission={criterionSubmission} />
        </td>
      )}
      {isCriterionMode &&
        (criterionDisplayFields.length > 0 ? (
          criterionDisplayFields.map((field: any) => {
            const fCode = field?.code || field?.key || '';
            const raw = criterionSubmission?.attributes?.[fCode] ?? null;
            let text = resolveCriterionAttributeText(raw);
            if (text === '—' && criterionSubmission?.attributes) {
              const lower = String(fCode).trim().toLowerCase();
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
              (opt: any) =>
                String(opt?.value ?? '').toLowerCase() === String(raw ?? '').toLowerCase(),
            );
            if (matchedOption?.label) {
              text = matchedOption.label;
            }
            return (
              <td
                key={fCode}
                className="max-w-[220px] min-w-[140px] px-4 py-2.5 text-left text-xs font-medium text-slate-800 sm:text-sm dark:text-neutral-200"
                title={text}
              >
                <span className="block truncate">{text}</span>
              </td>
            );
          })
        ) : (
          <td className="max-w-[220px] min-w-[140px] px-4 py-2.5 text-left text-xs text-slate-700 sm:text-sm dark:text-neutral-300">
            <span
              className="block truncate font-medium"
              title={criterionSubmission?.title || 'Đã nộp'}
            >
              {criterionSubmission?.title ||
                ((app as any).criterionAttributes &&
                Object.values((app as any).criterionAttributes)[0]
                  ? String(Object.values((app as any).criterionAttributes)[0])
                  : 'Đã nộp')}
            </span>
            {(app as any).criterionFileCount > 0 ||
            (criterionSubmission?.files?.length ?? 0) > 0 ? (
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-neutral-400">
                {`${
                  (app as any).criterionFileCount ?? criterionSubmission?.files?.length ?? 0
                } tệp minh chứng`}
              </span>
            ) : null}
          </td>
        ))}

      {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
      <td className="px-4 py-2.5 text-left whitespace-nowrap">
        {scoreValue !== null ? (
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <span className="bg-accent-soft text-accent inline-flex items-center rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm">
              {scoreValue}
            </span>
            {isCriterionMode && (criterionSubmission as any)?.isAutoScored === false && (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                Tự chấm
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>

      {/* Trạng thái: chỉ hiển thị khi không phải tab Chưa duyệt */}
      {showStatusColumn && (
        <td className="px-4 py-2.5 text-left whitespace-nowrap">
          {isCriterionMode ? (
            <span
              title={criterionSubmission?.reviewerComment || undefined}
              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${(() => {
                const st =
                  criterionSubmission?.reviewStatus ?? (app as any).criterionStatus ?? 'PENDING';
                if (st === 'APPROVED') {
                  return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
                }
                if (st === 'NEEDS_SUPPLEMENT') {
                  return 'border border-amber-200 bg-amber-50 text-amber-700';
                }
                if (st === 'REJECTED') {
                  return 'border border-rose-200 bg-rose-50 text-rose-700';
                }
                return 'border border-blue-200 bg-blue-50 text-blue-700';
              })()}`}
            >
              {criterionReviewStatusLabel(
                criterionSubmission?.reviewStatus ?? (app as any).criterionStatus ?? 'PENDING',
              )}
            </span>
          ) : (
            <div className="inline-flex flex-col items-start gap-1">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  statusClassNames[displayStatus] ||
                  'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {statusDisplayNames[displayStatus] || displayStatus}
              </span>
              {app.requiresCriteriaResubmission && (
                <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                  Cần nộp lại tiêu chí
                </span>
              )}
            </div>
          )}
        </td>
      )}

      {/* Thao tác: Eye hiện khi hover, nút 3 chấm luôn hiện */}
      <td className="px-4 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-0.5">
          {isCriterionMode && (
            <CycleCriterionReview
              key={selectedCriterion?.code}
              applicationId={app.id}
              canReview={canReviewCriterion && app.status === 'PENDING'}
              criterionCode={selectedCriterion?.code}
              criterionName={selectedCriterion?.name || 'Tiêu chí'}
              cycleId={cycleId}
              expectedReviewRevision={app.reviewRevision}
              expectedSubmissionRevision={app.submissionRevision}
              maxScore={selectedCriterion?.maxScore}
              studentName={app.studentName || 'Sinh viên'}
              submission={criterionSubmission}
            />
          )}

<<<<<<< HEAD
          {canOpenDetail && (
            <SimpleTooltip content="Xem chi tiết hồ sơ">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(detailHref);
                }}
                title="Xem chi tiết hồ sơ"
                aria-label={`Xem chi tiết hồ sơ ${app.studentName || ''}`}
                className="pointer-events-none flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 opacity-0 transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <Eye className="size-4" />
              </button>
            </SimpleTooltip>
          )}

          {(canOpenDetail ||
            !isUnsubmitted ||
            (onOpenRemindModal && !isCycleEnded && isUnsubmitted) ||
            (isPaper && !isPaperReceived && hasUpdatePermission) ||
            (app.requiresCriteriaResubmission && hasUpdatePermission)) && (
            <CycleApplicationRowMenu
              app={app}
              canApprove={canApprove}
              canConfirmApp={canConfirmApp}
              confirmActionLabel={confirmActionLabel}
              detailHref={detailHref}
              hasUpdatePermission={hasUpdatePermission}
              isClassAssigned={isClassAssigned}
              isCycleEnded={isCycleEnded}
              isFinishing={isFinishing}
              isPaper={isPaper}
              isPaperReceived={isPaperReceived}
              isReadyForClass={isReadyForClass}
              isReopening={isReopening}
              isUnsubmitted={isUnsubmitted}
              loadingDocId={loadingDocId}
              onConfirmOutcome={onConfirmOutcome}
              onOpenLetter={onOpenLetter}
              onOpenPaperDialog={onOpenPaperDialog}
              onOpenPlan={onOpenPlan}
              onOpenRemindModal={onOpenRemindModal}
              onQuickFinish={onQuickFinish}
              onQuickReopen={onQuickReopen}
              onReceiptConfirm={onReceiptConfirm}
            />
          )}
=======
          <SimpleTooltip content="Xem chi tiết hồ sơ">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigateToDetail();
              }}
              title="Xem chi tiết hồ sơ"
              aria-label={`Xem chi tiết hồ sơ ${app.studentName || ''}`}
              className="pointer-events-none flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 opacity-0 transition-all duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
            >
              <Eye className="size-4" />
            </button>
          </SimpleTooltip>

          <CycleApplicationRowMenu
            app={app}
            canApprove={canApprove}
            canConfirmApp={canConfirmApp}
            confirmActionLabel={confirmActionLabel}
            detailHref={detailHref}
            hasUpdatePermission={hasUpdatePermission}
            isClassAssigned={isClassAssigned}
            isCycleEnded={isCycleEnded}
            isFinishing={isFinishing}
            isPaper={isPaper}
            isPaperReceived={isPaperReceived}
            isReadyForClass={isReadyForClass}
            isReopening={isReopening}
            isUnsubmitted={isUnsubmitted}
            loadingDocId={loadingDocId}
            onConfirmOutcome={onConfirmOutcome}
            onOpenDetail={navigateToDetail}
            onOpenLetter={onOpenLetter}
            onOpenPaperDialog={onOpenPaperDialog}
            onOpenPlan={onOpenPlan}
            onOpenRemindModal={onOpenRemindModal}
            onQuickFinish={onQuickFinish}
            onQuickReopen={onQuickReopen}
            onReceiptConfirm={onReceiptConfirm}
          />
>>>>>>> feat/remake-ui
        </div>
      </td>
    </tr>
  );
}
