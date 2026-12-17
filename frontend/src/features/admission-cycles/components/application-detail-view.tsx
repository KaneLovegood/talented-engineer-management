'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { useDetailQueries } from '@/features/admission-cycles/components/application-detail/hooks/use-detail-queries';
import { useReviewActions } from '@/features/admission-cycles/components/application-detail/hooks/use-review-actions';
import { useReviewDerived } from '@/features/admission-cycles/components/application-detail/hooks/use-review-derived';
import { useSelectedCriterion } from '@/features/admission-cycles/components/application-detail/hooks/use-selected-criterion';
import { findNextPendingCriterionCode } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriteriaList } from '@/features/admission-cycles/components/application-detail/ui/criteria-list';
import { CriterionDetail } from '@/features/admission-cycles/components/application-detail/ui/criterion-detail';
import { DecisionPanel } from '@/features/admission-cycles/components/application-detail/ui/decision-panel';
import {
  DetailHeader,
  StaleRevisionBanner,
} from '@/features/admission-cycles/components/application-detail/ui/detail-header';
import { DetailHero } from '@/features/admission-cycles/components/application-detail/ui/detail-hero';
import { DetailModals } from '@/features/admission-cycles/components/application-detail/ui/detail-modals';
import { getApiErrorMessage } from '@/lib/api-error';
import { formatDateTime } from '@/lib/utils';

/** Điều phối luồng chấm hồ sơ: Tổng quan tiêu chí (Danh sách/Thẻ) <-> Biểu mẫu Google Form toàn màn. */
export function ApplicationDetailView() {
  const searchParams = useSearchParams();
  const requestedCriterion = searchParams.get('criterion');
  const fromCriterionFilter = searchParams.get('from') === 'filter';

  const {
    applicationId,
    canApprove,
    cycle,
    cycleId,
    cycleQuery,
    detail,
    detailQuery,
    hasReadPermission,
    isStaleRevision,
    revisionOnline,
    revisionQuery,
    setViewedSubmissionRevision,
    viewedSubmissionRevision,
  } = useDetailQueries();

  const [showLetter, setShowLetter] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [viewStage, setViewStage] = useState<'overview' | 'form'>('overview');
  const [pendingManualDraft, setPendingManualDraft] = useState<{
    criterionCode: string;
    score: number;
  } | null>(null);
  const initializedEntryRef = useRef<string | null>(null);
  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const overviewScrollTopRef = useRef<number | null>(null);

  const derived = useReviewDerived({ detail });
  const selected = useSelectedCriterion({
    orderedCriteria: derived.submittedCriteria,
    selectedCode,
  });

  const { selectedCriterion, selectedItem } = selected;
  const isFormView =
    viewStage === 'form' && Boolean(selectedItem?.hasSubmission && selectedCriterion);
  const selectedComputed = selectedCriterion
    ? derived.computedMap.get(selectedCriterion.code)
    : null;
  const autoScore = Number(selectedComputed?.score ?? selectedItem?.score ?? 0);
  const maxScore = Number(selectedCriterion?.maxScore ?? 10);
  const selectedBreakdown = Array.isArray(detail?.scoreBreakdown)
    ? detail.scoreBreakdown.find((b: any) => b.criterionCode === selectedCriterion?.code)
    : null;
  const isAutoScored = selectedBreakdown?.isAutoScored ?? true;
  const activeScore = Number(selectedBreakdown?.score ?? autoScore);

  const actions = useReviewActions({
    activeScore,
    applicationId,
    autoScore,
    cycleId,
    detail,
    isStaleRevision,
    maxScore,
    onClearPendingManualDraft: () => setPendingManualDraft(null),
    pendingManualDraft,
    rejectedOptionalList: derived.rejectedOptionalList,
    reviewOutcome: derived.reviewOutcome,
    revisionQuery,
    selectedAch: selected.selectedAch,
    selectedCode,
    selectedCriterion,
    selectedMatchedAch: selected.selectedAch,
    setViewedSubmissionRevision,
    viewedSubmissionRevision,
  });

  useEffect(() => {
    if (derived.submittedCriteria.length === 0) {
      return;
    }
    const initKey = `${applicationId}::${requestedCriterion ?? ''}`;
    if (initializedEntryRef.current === initKey) {
      return;
    }
    initializedEntryRef.current = initKey;

    if (requestedCriterion) {
      const matched = derived.submittedCriteria.find(
        (c: any) => c.criterion.code === requestedCriterion,
      );
      if (matched) {
        setSelectedCode(matched.criterion.code);
        setViewStage('form');
        return;
      }
    }

    setSelectedCode(derived.submittedCriteria[0].criterion.code);
    setViewStage('overview');
  }, [applicationId, derived.submittedCriteria, requestedCriterion]);

  useEffect(() => {
    setPendingManualDraft(null);
  }, [selectedCode]);

  useLayoutEffect(() => {
    const content = topAnchorRef.current?.closest<HTMLElement>('.drive-sheet-scroll');
    if (isFormView) {
      content?.scrollTo({ top: 0, behavior: 'instant' });
      content?.previousElementSibling
        ?.querySelector<HTMLElement>('button, a[href]')
        ?.focus({ preventScroll: true });
      return;
    }

    const top = overviewScrollTopRef.current;
    overviewScrollTopRef.current = null;
    if (content && top !== null) {
      const scrollTarget = getComputedStyle(content).overflowY === 'auto' ? content : window;
      scrollTarget.scrollTo({ top, behavior: 'instant' });
    }
  }, [isFormView]);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (detailQuery.isPending || cycleQuery.isPending) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải chi tiết hồ sơ..." />
        </div>
      </DriveSheetMain>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-10 text-center sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900">
            <AlertCircle className="mx-auto size-10 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-neutral-100">
              Không thể tải chi tiết hồ sơ
            </h2>
            <p role="alert" className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
              {getApiErrorMessage(detailQuery.error, {
                fallback: 'Hồ sơ không tồn tại hoặc bạn không có quyền truy cập.',
              })}
            </p>
            <div className="mt-5 flex justify-center">
              <Button
                nativeButton={false}
                render={<Link href={`/dashboard/admission-cycles/${cycleId}/applications`} />}
                variant="drive-outline"
                shape="pill"
                size="pill"
              >
                <ArrowLeft className="mr-1.5 size-4" />
                <span>Quay lại danh sách hồ sơ</span>
              </Button>
            </div>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  const form = detail.applicationForm ?? {};
  const fullName = form.fullName || detail.studentName || 'Sinh viên';
  const cycleName = cycle?.name || detail.cycleName || '';
  const isClassAssigned =
    detail.outcomeStatus === 'CLASS_ASSIGNED' || detail.status === 'CLASS_ASSIGNED';
  const isDecisionDisabled =
    !canApprove || actions.decisionBusy !== null || detail.status !== 'PENDING' || isStaleRevision;

  const activeIndex = Math.max(
    0,
    derived.submittedCriteria.findIndex((item: any) => item.criterion.code === selectedCode),
  );
  const hasNextCriterion = activeIndex < derived.submittedCriteria.length - 1;
  const allCriteriaReviewed = derived.canFinishReview;
  const isLastPendingCriterion =
    derived.pendingCriteria.length === 1 && selectedItem?.reviewStatus === 'PENDING';
  const nextPendingCriterionCode = findNextPendingCriterionCode(
    derived.submittedCriteria,
    selectedCode,
  );

  const scrollToTop = () => {
    const scrollContainer = topAnchorRef.current?.closest('.drive-sheet-scroll');
    if (scrollContainer && typeof scrollContainer.scrollTo === 'function') {
      scrollContainer.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openCriterionForm = (code: string) => {
    const content = topAnchorRef.current?.closest<HTMLElement>('.drive-sheet-scroll');
    overviewScrollTopRef.current =
      content && getComputedStyle(content).overflowY === 'auto'
        ? content.scrollTop
        : window.scrollY;
    setSelectedCode(code);
    setViewStage('form');
  };

  const handlePrevCriterion = () => {
    if (activeIndex > 0) {
      setSelectedCode(derived.submittedCriteria[activeIndex - 1].criterion.code);
      scrollToTop();
    }
  };

  const handleNextCriterion = () => {
    if (hasNextCriterion) {
      setSelectedCode(derived.submittedCriteria[activeIndex + 1].criterion.code);
      scrollToTop();
    }
  };

  const handleAdvanceToNextPending = () => {
    if (nextPendingCriterionCode) {
      setSelectedCode(nextPendingCriterionCode);
      scrollToTop();
    }
  };

  const advanceAfterSave = (saveAndNext?: boolean) => {
    if (saveAndNext && nextPendingCriterionCode) {
      setSelectedCode(nextPendingCriterionCode);
      scrollToTop();
    }
  };

  const handleCompleteAllCriteria = () => {
    actions.handleFinishClick(true);
  };

  const decisionPanelKey = selectedCriterion
    ? `${selectedCriterion.code}::${selectedItem?.reviewStatus ?? 'PENDING'}::${isAutoScored ? 'auto' : 'manual'}::${activeScore}`
    : 'none';

  return (
    <DriveSheetMain
      data-companion-full-view={isFormView ? '' : undefined}
      data-review-focus={isFormView ? '' : undefined}
      scrollClassName={isFormView ? 'bg-drive-bg' : '!pt-0'}
      header={
        <div className="border-line bg-drive-surface border-b">
          <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-3">
            <DetailHeader
              activeIndex={activeIndex}
              canFinishReview={derived.canFinishReview}
              criterionTitle={selectedCriterion?.name || 'Biểu mẫu tiêu chí'}
              cycleId={cycleId}
              detail={detail}
              finishPending={actions.finishPending}
              fromCriterionFilter={fromCriterionFilter}
              isStaleRevision={isStaleRevision}
              onBackToOverview={() => {
                setViewStage('overview');
              }}
              onFinishClick={actions.handleFinishClick}
              onNextCriterion={handleNextCriterion}
              onPrevCriterion={handlePrevCriterion}
              onRejectEarly={
                canApprove && derived.reviewOutcome.canRejectEarly
                  ? actions.handleRejectEarlyClick
                  : undefined
              }
              onReopenReview={() => actions.reopenReviewMutation.mutate()}
              onShowLetter={() => setShowLetter(true)}
              onShowPlan={() => setShowPlan(true)}
              pendingCriterionNames={derived.pendingCriteria.map(
                (item: any) => item.criterion.name as string,
              )}
              reopenPending={actions.reopenReviewMutation.isPending}
              studentCode={detail.studentCode}
              totalCriteriaCount={derived.submittedCount}
              viewStage={isFormView ? 'form' : 'overview'}
            />
          </div>
        </div>
      }
    >
      <div ref={topAnchorRef} aria-hidden="true" />
      {isFormView ? (
        <div className="px-4 sm:px-6">
          <div className="mx-auto w-full max-w-[740px] space-y-4">
            {revisionOnline && isStaleRevision && (
              <StaleRevisionBanner onReload={() => void actions.reloadNewRevision()} />
            )}

            <CriterionDetail
              key={selectedCriterion.code}
              activeScore={activeScore}
              autoScore={autoScore}
              canEditScore={
                !isClassAssigned && canApprove && detail.status === 'PENDING' && !isStaleRevision
              }
              evidenceFiles={selected.evidenceFiles}
              formAttributes={selected.formAttributes}
              isAutoScored={isAutoScored}
              isLoadingFileId={actions.isLoadingFileId}
              isResubmitted={selected.selectedAch?.isResubmitted === true}
              isSavingScore={actions.isUpdatingScore}
              maxScore={maxScore}
              onDownloadFile={(file) => void actions.handleDownloadFile(file)}
              onDraftScoreChange={(score) => {
                setPendingManualDraft(
                  score === null || !selectedCriterion
                    ? null
                    : { criterionCode: selectedCriterion.code, score },
                );
              }}
              onPreviewFile={(file) => void actions.handlePreviewFile(file)}
              onRestoreAutoScore={actions.handleRestoreAutoScore}
              onSaveManualScore={actions.handleSaveManualScore}
              reviewStatus={selectedItem?.reviewStatus}
              selectedCriterion={selectedCriterion}
              selectedSnap={selected.selectedSnap}
            />

            {!isClassAssigned && selectedCriterion && (
              <DecisionPanel
                key={decisionPanelKey}
                allCriteriaReviewed={allCriteriaReviewed}
                comment={actions.comment}
                currentReviewStatus={
                  selectedItem?.reviewStatus ?? selected.selectedAch?.reviewStatus ?? null
                }
                decisionBusy={actions.decisionBusy}
                hasNextCriterion={nextPendingCriterionCode !== null}
                isDecisionDisabled={isDecisionDisabled}
                isLastPendingCriterion={isLastPendingCriterion}
                onAdvanceToNext={handleAdvanceToNextPending}
                onCommentChange={actions.setComment}
                onCompleteAllCriteria={handleCompleteAllCriteria}
                onConfirmAccept={async (saveAndNext) => {
                  const ok = await actions.handleConfirmAccept();
                  if (ok) {
                    advanceAfterSave(saveAndNext);
                  }
                  return ok;
                }}
                onConfirmNotPass={async (requireResubmit, saveAndNext) => {
                  const ok = await actions.handleConfirmNotPass(requireResubmit);
                  if (ok) {
                    advanceAfterSave(saveAndNext);
                  }
                  return ok;
                }}
                savedComment={selected.selectedAch?.reviewerComment ?? ''}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pb-16">
          <DetailHero
            canFinishReview={derived.canFinishReview}
            className={form.className}
            cohortCode={form.cohortCode}
            cycleId={cycleId}
            cycleName={cycleName}
            detail={detail}
            doneCount={derived.doneCount}
            fullName={fullName}
            previewTotalScore={derived.previewTotalScore}
            progressPill={derived.progressPill}
            studentCode={detail.studentCode}
            submittedCount={derived.submittedCount}
            validTotalScore={derived.validTotalScore}
          />

          {revisionOnline && isStaleRevision && (
            <StaleRevisionBanner onReload={() => void actions.reloadNewRevision()} />
          )}

          <CriteriaList
            onSelectCriterion={openCriterionForm}
            selectedCode={null}
            submittedCount={derived.submittedCount}
            submittedCriteria={derived.submittedCriteria}
          />

          {detail.submittedAt && (
            <p className="text-fg-muted text-xs leading-5">
              Nộp lúc{' '}
              <time className="tabular-nums" dateTime={detail.submittedAt}>
                {formatDateTime(detail.submittedAt)}
              </time>
            </p>
          )}
        </div>
      )}

      <DetailModals
        cycle={cycle}
        detail={detail}
        earlyRejectPendingCount={
          actions.isEarlyRejection ? derived.pendingCriteria.length : undefined
        }
        finishBlocked={!actions.canConfirmFinish}
        finishPending={actions.finishPending}
        fullName={fullName}
        letterAchievements={derived.letterAchievements}
        onCloseFinish={actions.handleCloseFinish}
        onCloseLetter={() => setShowLetter(false)}
        onClosePlan={() => setShowPlan(false)}
        onClosePreview={() => actions.setPreviewFile(null)}
        onConfirmFinish={actions.handleConfirmFinish}
        onSendEmailChange={actions.setSendEmail}
        previewFile={actions.previewFile}
        rejectedMandatoryList={derived.rejectedMandatoryList}
        rejectedOptionalList={derived.rejectedOptionalList}
        reviewDecision={derived.reviewOutcome.decision}
        reviewOutcomeReason={derived.reviewOutcome.reason}
        reviewedCriteriaCount={derived.doneCount}
        selections={derived.selections}
        sendEmail={actions.sendEmail}
        showFinishModal={actions.showFinishModal}
        showLetter={showLetter}
        showPlan={showPlan}
        supplementList={derived.supplementList}
        validTotalScore={derived.validTotalScore}
      />
    </DriveSheetMain>
  );
}
