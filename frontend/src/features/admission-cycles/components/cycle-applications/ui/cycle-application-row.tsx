'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  type CycleApplicationItemProps,
  deriveCycleApplicationState,
  resolveCriterionDisplayEntries,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-application-item';
import { markCycleApplicationsReturn } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { CycleApplicationQuickActions } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-quick-actions';
import { CycleApplicationRowMenu } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row-menu';
import { CycleCriterionEvidence } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-evidence';
import { CycleCriterionReview } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-criterion-review';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

// Một dòng hồ sơ trong bảng danh sách phong cách Google Drive.
export function CycleApplicationRow({
  app,
  canApprove = false,
  canReviewCriterion,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  isCriterionMode,
  isCycleEnded = false,
  isReadyForClass = false,
  loadingDocId,
  onConfirmOutcome,
  onBeforeOpenApplication,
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
}: CycleApplicationItemProps) {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSuppressed, setIsSuppressed] = useState(false);
  const isActionsVisible = (isHovered || isMenuOpen) && !isSuppressed;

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

  return (
    <tr
      tabIndex={state.canOpenDetail ? 0 : undefined}
      onMouseEnter={() => {
        setIsHovered(true);
        if (isSuppressed) {
          setIsSuppressed(false);
        }
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsSuppressed(false);
      }}
      onClick={(e) => {
        if (!state.canOpenDetail || shouldIgnoreCardActivation(e)) {
          return;
        }
        navigateToDetail();
      }}
      onKeyDown={(e) => handleInteractiveCardKeyDown(e, navigateToDetail, !state.canOpenDetail)}
      className={`group min-h-14 border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70 ${
        state.canOpenDetail ? 'cursor-pointer' : 'cursor-default'
      }`}
    >
      {/* Sinh viên kèm chấm trạng thái */}
      <td className="overflow-hidden px-4 py-2.5 text-left">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="pt-1.5">
            <SimpleTooltip content={state.dotLabel}>
              <span
                className={`block size-2 shrink-0 rounded-full ${state.dotClass}`}
                aria-label={state.dotLabel}
              />
            </SimpleTooltip>
          </div>
          <div className="min-w-0 flex-1">
            <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
              {app.studentName || 'Sinh viên'}
            </div>
            <div className="truncate font-mono text-xs text-slate-500 dark:text-neutral-400">
              {state.studentIdentifier}
            </div>
          </div>
        </div>
      </td>

      {/* Hình thức nộp */}
      <td className="overflow-hidden px-4 py-2.5 text-left whitespace-nowrap">
        {state.isPaper ? (
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-amber-700 sm:text-sm dark:text-amber-400">
              Nộp giấy
            </div>
            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
              {state.isPaperReceived ? 'Đã nhận' : 'Chờ nộp'}
            </div>
          </div>
        ) : (
          <span className="block truncate text-xs font-medium text-slate-700 sm:text-sm dark:text-neutral-300">
            Trực tuyến
          </span>
        )}
      </td>

      {/* Thời điểm nộp */}
      <td className="overflow-hidden px-4 py-2.5 text-left whitespace-nowrap">
        <div className="max-w-full min-w-0">
          <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
            {state.submittedDate || state.formattedSubmittedAt}
          </div>
          {state.submittedDate && (
            <div className="truncate text-xs text-slate-500 tabular-nums dark:text-neutral-400">
              {state.submittedTime}
            </div>
          )}
        </div>
      </td>

      {/* Các trường đã nộp của tiêu chí đang lọc */}
      {isCriterionMode && (
        <td className="overflow-hidden px-4 py-2.5 text-left" onClick={(e) => e.stopPropagation()}>
          <div className="w-full min-w-0">
            <CycleCriterionEvidence
              key={selectedCriterion?.code}
              submission={state.criterionSubmission}
            />
          </div>
        </td>
      )}
      {isCriterionMode &&
        (criterionEntries.length > 0 ? (
          criterionEntries.map((entry) => (
            <td
              key={entry.key}
              className="overflow-hidden px-4 py-2.5 text-left text-xs font-medium text-slate-800 sm:text-sm dark:text-neutral-200"
              title={entry.text}
            >
              <span className="block truncate">{entry.text}</span>
            </td>
          ))
        ) : (
          <td className="overflow-hidden px-4 py-2.5 text-left text-xs text-slate-700 sm:text-sm dark:text-neutral-300">
            <span
              className="block truncate font-medium"
              title={state.criterionSubmission?.title || 'Đã nộp'}
            >
              {state.criterionSubmission?.title ||
                ((app as any).criterionAttributes &&
                Object.values((app as any).criterionAttributes)[0]
                  ? String(Object.values((app as any).criterionAttributes)[0])
                  : 'Đã nộp')}
            </span>
            {(app as any).criterionFileCount > 0 ||
            (state.criterionSubmission?.files?.length ?? 0) > 0 ? (
              <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-neutral-400">
                {`${
                  (app as any).criterionFileCount ?? state.criterionSubmission?.files?.length ?? 0
                } tệp minh chứng`}
              </span>
            ) : null}
          </td>
        ))}

      {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
      <td className="overflow-hidden px-4 py-2.5 text-left whitespace-nowrap">
        {state.scoreValue !== null ? (
          <div className="inline-flex max-w-full flex-wrap items-center gap-1.5">
            <span className="bg-accent-soft text-accent inline-flex items-center rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums sm:text-sm">
              {state.scoreValue}
            </span>
            {state.isCustomCriterionScore && (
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
        <td className="overflow-hidden px-4 py-2.5 text-left whitespace-nowrap">
          {isCriterionMode ? (
            <span
              title={state.criterionSubmission?.reviewerComment || state.criterionReviewStatusText}
              className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-xs font-semibold ${state.criterionReviewStatusClass}`}
            >
              {state.criterionReviewStatusText}
            </span>
          ) : (
            <div className="inline-flex max-w-full flex-col items-start gap-1">
              <span
                title={state.statusLabel}
                className={`inline-block max-w-full truncate rounded-full px-2.5 py-0.5 text-xs font-semibold ${state.statusBadgeClass}`}
              >
                {state.statusLabel}
              </span>
              {app.requiresCriteriaResubmission && (
                <span className="max-w-full truncate rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                  Cần nộp lại tiêu chí
                </span>
              )}
            </div>
          )}
        </td>
      )}

      {/* Thao tác: Các nút nhanh hiện khi trỏ vào dòng, nút 3 chấm luôn hiện */}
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
              submission={state.criterionSubmission}
            />
          )}

          <CycleApplicationQuickActions
            app={app}
            canApprove={canApprove}
            canConfirmApp={canConfirmApp}
            canOpenDetail={state.canOpenDetail}
            confirmActionLabel={confirmActionLabel}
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
            visible={isActionsVisible}
          />

          {state.hasActionMenu && (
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
              isOpen={isMenuOpen}
              isPaper={state.isPaper}
              isPaperReceived={state.isPaperReceived}
              isReadyForClass={isReadyForClass}
              isReopening={isReopening}
              isUnsubmitted={state.isUnsubmitted}
              loadingDocId={loadingDocId}
              onConfirmOutcome={onConfirmOutcome}
              onOpenChange={(open) => {
                if (open) {
                  setIsMenuOpen(true);
                  setIsSuppressed(false);
                } else {
                  setIsMenuOpen(false);
                  setIsSuppressed(true);
                }
              }}
              onOpenDetail={navigateToDetail}
              onOpenLetter={onOpenLetter}
              onOpenPaperDialog={onOpenPaperDialog}
              onOpenPlan={onOpenPlan}
              onOpenRemindModal={onOpenRemindModal}
              onQuickFinish={onQuickFinish}
              onQuickReopen={onQuickReopen}
              onReceiptConfirm={onReceiptConfirm}
            />
          )}
        </div>
      </td>
    </tr>
  );
}
