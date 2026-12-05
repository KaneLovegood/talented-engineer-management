'use client';

import { ChevronRight, Clock, FileCheck2, Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';

import {
  type CycleApplicationItemProps,
  deriveCycleApplicationState,
  resolveCriterionDisplayEntries,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-application-item';
import { markCycleApplicationsReturn } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { CycleApplicationRowMenu } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row-menu';
import { CycleCriterionEvidence } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-evidence';
import { CycleCriterionReview } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-review';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

/** Thẻ hồ sơ xét tuyển ưu tiên hiển thị trên màn hình mobile (phong cách Google Drive M3). */
export function CycleApplicationCard({
  app,
  canApprove = false,
  canConfirmApp,
  canReviewCriterion,
  confirmActionLabel,
  criterionDisplayFields,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  isCriterionMode,
  isCycleEnded = false,
  isFinishing = false,
  isReadyForClass = false,
  isReopening = false,
  loadingDocId,
  onBeforeOpenApplication,
  onConfirmOutcome,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  onReceiptConfirm,
  selectedCriterion,
  showStatusColumn = true,
}: CycleApplicationItemProps) {
  const router = useRouter();
  const state = deriveCycleApplicationState({
    app,
    criterionCode: selectedCriterion?.code,
    criterionSubmissionByAppId,
    cycleId,
    hasUpdatePermission,
    isCriterionMode,
    isCycleEnded,
    onOpenRemindModal,
  });

  const navigateToDetail = () => {
    if (onBeforeOpenApplication) {
      onBeforeOpenApplication();
    } else {
      markCycleApplicationsReturn(cycleId);
    }
    router.push(state.detailHref);
  };

  const criterionEntries = isCriterionMode
    ? resolveCriterionDisplayEntries(criterionDisplayFields, state.criterionSubmission)
    : [];
  const fallbackCriterionTitle =
    state.criterionSubmission?.title ||
    ((app as any).criterionAttributes && Object.values((app as any).criterionAttributes)[0]
      ? String(Object.values((app as any).criterionAttributes)[0])
      : 'Đã nộp');
  const fallbackFileCount =
    (app as any).criterionFileCount ?? state.criterionSubmission?.files?.length ?? 0;

  return (
    <article
      role={state.canOpenDetail ? 'link' : undefined}
      tabIndex={state.canOpenDetail ? 0 : undefined}
      onClick={(e) => {
        if (!state.canOpenDetail || shouldIgnoreCardActivation(e)) {
          return;
        }
        navigateToDetail();
      }}
      onKeyDown={(e) => handleInteractiveCardKeyDown(e, navigateToDetail, !state.canOpenDetail)}
      className={`group bg-drive-card focus-visible:ring-accent/40 flex flex-col gap-3 rounded-2xl p-4 transition-all duration-150 outline-none select-none focus-visible:ring-2 dark:bg-neutral-800/70 ${
        state.canOpenDetail
          ? 'hover:bg-drive-card-hover active:bg-drive-card-hover cursor-pointer dark:hover:bg-neutral-800 dark:active:bg-neutral-800'
          : 'cursor-default'
      }`}
    >
      {/* Header: Sinh viên + MSSV | Điểm + Menu 3 chấm */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`block size-2 shrink-0 rounded-full ${state.dotClass}`}
              aria-label={state.dotLabel}
            />
            <h3 className="group-hover:text-accent truncate text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100">
              {app.studentName || 'Sinh viên'}
            </h3>
          </div>
          <p className="mt-0.5 truncate pl-4 font-mono text-xs text-slate-500 tabular-nums dark:text-neutral-400">
            {state.studentIdentifier}
          </p>
        </div>

        <div className="-mt-0.5 -mr-1 flex shrink-0 items-center gap-1.5">
          {state.scoreValue !== null && (
            <div className="flex flex-col items-end gap-0.5">
              <span className="bg-accent-soft text-accent inline-flex items-center rounded-lg px-2 py-0.5 font-mono text-xs font-bold tabular-nums">
                {state.scoreValue}
              </span>
              {state.isCustomCriterionScore && (
                <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  Tự chấm
                </span>
              )}
            </div>
          )}

          {state.hasActionMenu && (
            <div onClick={(e) => e.stopPropagation()}>
              <CycleApplicationRowMenu
                app={app}
                canApprove={canApprove}
                canConfirmApp={canConfirmApp}
                confirmActionLabel={confirmActionLabel}
                detailHref={state.detailHref}
                hasUpdatePermission={hasUpdatePermission}
                isClassAssigned={state.isClassAssigned}
                isCycleEnded={isCycleEnded}
                isFinishing={isFinishing}
                isPaper={state.isPaper}
                isPaperReceived={state.isPaperReceived}
                isReadyForClass={isReadyForClass}
                isReopening={isReopening}
                isUnsubmitted={state.isUnsubmitted}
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
            </div>
          )}
        </div>
      </div>

      {/* Nội dung & minh chứng tiêu chí khi đang lọc theo 1 tiêu chí */}
      {isCriterionMode && (
        <div className="space-y-2 border-t border-slate-200/70 pt-2.5 text-xs dark:border-neutral-700/70">
          {criterionEntries.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {criterionEntries.map((entry) => (
                <div key={entry.key} className="min-w-0">
                  <div className="truncate text-[11px] text-slate-500 dark:text-neutral-400">
                    {entry.label}
                  </div>
                  <div
                    className="truncate font-medium text-slate-800 dark:text-neutral-200"
                    title={entry.text}
                  >
                    {entry.text}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700 dark:text-neutral-300">
              <span className="truncate font-medium" title={fallbackCriterionTitle}>
                {fallbackCriterionTitle}
              </span>
              {fallbackFileCount > 0 && (
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  {fallbackFileCount} tệp minh chứng
                </span>
              )}
            </div>
          )}

          <div className="min-w-0" onClick={(e) => e.stopPropagation()}>
            <CycleCriterionEvidence
              key={selectedCriterion?.code}
              submission={state.criterionSubmission}
            />
          </div>
        </div>
      )}

      {/* Footer: Hình thức + Thời điểm nộp | Trạng thái & Thao tác duyệt tiêu chí */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-xs dark:border-neutral-700/70">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-500 dark:text-neutral-400">
          {state.isPaper ? (
            <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
              <FileCheck2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Nộp giấy • {state.isPaperReceived ? 'Đã nhận' : 'Chờ nộp'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-neutral-300">
              <Globe className="size-3.5 shrink-0 opacity-75" aria-hidden="true" />
              <span>Trực tuyến</span>
            </span>
          )}

          {state.formattedSubmittedAt && state.formattedSubmittedAt !== '—' && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="size-3 shrink-0 opacity-70" aria-hidden="true" />
              <span>
                {state.submittedDate
                  ? `${state.submittedTime} ${state.submittedDate}`
                  : state.formattedSubmittedAt}
              </span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {showStatusColumn &&
            (isCriterionMode ? (
              <span
                title={state.criterionSubmission?.reviewerComment || undefined}
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${state.criterionReviewStatusClass}`}
              >
                {state.criterionReviewStatusText}
              </span>
            ) : (
              <>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${state.statusBadgeClass}`}
                >
                  {state.statusLabel}
                </span>
                {app.requiresCriteriaResubmission && (
                  <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                    Cần nộp lại tiêu chí
                  </span>
                )}
              </>
            ))}

          {!showStatusColumn && app.requiresCriteriaResubmission && (
            <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
              Cần nộp lại tiêu chí
            </span>
          )}

          {isCriterionMode && (
            <div onClick={(e) => e.stopPropagation()}>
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
                submission={state.criterionSubmission}
              />
            </div>
          )}

          {state.canOpenDetail && !isCriterionMode && !showStatusColumn && (
            <span className="text-accent inline-flex items-center gap-0.5 font-semibold">
              <span>Chi tiết</span>
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
