'use client';

import { AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useDetailQueries } from '@/features/admission-cycles/components/application-detail/hooks/use-detail-queries';
import { useReviewActions } from '@/features/admission-cycles/components/application-detail/hooks/use-review-actions';
import { useReviewDerived } from '@/features/admission-cycles/components/application-detail/hooks/use-review-derived';
import {
  useDraftStore,
  useThreadDrafts,
} from '@/features/admission-cycles/components/application-detail/hooks/use-thread-drafts';
import { isActionableItem } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriteriaList } from '@/features/admission-cycles/components/application-detail/ui/criteria-list';
import { CriterionDetail } from '@/features/admission-cycles/components/application-detail/ui/criterion-detail';
import { DecisionPanel } from '@/features/admission-cycles/components/application-detail/ui/decision-panel';
import {
  DetailHeader,
  StaleRevisionBanner,
} from '@/features/admission-cycles/components/application-detail/ui/detail-header';
import { DetailModals } from '@/features/admission-cycles/components/application-detail/ui/detail-modals';
import { getApiErrorMessage } from '@/lib/api-error';

// Facade điều phối màn hình chi tiết hồ sơ duyệt (logic nằm ở hooks/*, UI ở ui/*).
export function ApplicationDetailView() {
  const {
    applicationId,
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

  // Tiêu chí đang mở; tự chọn tiêu chí chờ thẩm định đầu tiên khi tải xong.
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [collapsedByUser, setCollapsedByUser] = useState(false);
  // Gắn cùng một form xét duyệt ngay dưới thẻ đang chọn, không nhân bản form theo từng tiêu chí.
  const [detailHost, setDetailHost] = useState<HTMLDivElement | null>(null);
  const [decisionHost, setDecisionHost] = useState<HTMLDivElement | null>(null);

  const { fieldThreads, setFieldThreads } = useDraftStore(applicationId);
  const derived = useReviewDerived({ detail, fieldThreads });
  const drafts = useThreadDrafts({
    fieldThreads,
    orderedCriteria: derived.orderedCriteria,
    selectedCode,
    setFieldThreads,
  });

  const { selectedCriterion, selectedItem } = drafts;
  const selectedComputed = selectedCriterion
    ? derived.computedMap.get(selectedCriterion.code)
    : null;
  const autoScore = Number(selectedComputed?.score ?? selectedItem?.score ?? 0);
  const maxScore = Number(selectedCriterion?.maxScore ?? 10);

  const actions = useReviewActions({
    applicationId,
    autoScore,
    clearCurrentThreads: drafts.clearCurrentThreads,
    currentThreads: drafts.currentThreads,
    cycleId,
    detail,
    draftCodes: derived.draftCodes,
    fieldThreads,
    isStaleRevision,
    maxScore,
    needsSupplementFinish: derived.needsSupplementFinish,
    onFinishSuccess: () => setFieldThreads({}),
    rejectedOptionalList: derived.rejectedOptionalList,
    reviewOutcome: derived.reviewOutcome,
    revisionQuery,
    selectedAch: drafts.selectedAch,
    selectedCode,
    selectedCriterion,
    selectedMatchedAch: drafts.selectedAch,
    setViewedSubmissionRevision,
    submittedCriteria: derived.submittedCriteria,
    viewedSubmissionRevision,
  });

  // Chỉ tự mở lần đầu; sau khi người dùng thu gọn thì giữ nguyên danh sách.
  useEffect(() => {
    if (selectedCode || collapsedByUser || derived.orderedCriteria.length === 0) {
      return;
    }
    const submitted = derived.orderedCriteria.filter((c: any) => c.hasSubmission);
    if (submitted.length === 0) {
      return;
    }
    const firstPending = submitted.find((c: any) => isActionableItem(c)) ?? submitted[0];
    if (firstPending) {
      setSelectedCode(firstPending.criterion.code);
    }
  }, [selectedCode, collapsedByUser, derived.orderedCriteria]);

  /** Bấm thẻ đang mở để thu gọn; bấm thẻ khác để chuyển biểu mẫu. */
  const handleOpenCriterion = (code: string) => {
    if (selectedCode === code) {
      setCollapsedByUser(true);
      setSelectedCode(null);
    } else {
      setSelectedCode(code);
      setCollapsedByUser(false);
    }
  };

  /** Lưu bình luận ghim rồi dọn composer (giữ nguyên guard của bản gốc). */
  const handleSaveThread = () => {
    if (!selectedCriterion || !actions.activeAnnotateField || !actions.composerText.trim()) {
      return;
    }
    drafts.handleSaveThread(actions.activeAnnotateField, actions.composerText);
    actions.setActiveAnnotateField(null);
    actions.setComposerText('');
  };

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (detailQuery.isPending || cycleQuery.isPending) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải chi tiết hồ sơ..." />
        </div>
      </main>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không thể tải chi tiết hồ sơ</h2>
            <p role="alert" className="mt-1 text-xs text-slate-500">
              {getApiErrorMessage(detailQuery.error, {
                fallback: 'Hồ sơ không tồn tại hoặc bạn không có quyền truy cập.',
              })}
            </p>
            <div className="mt-4 flex justify-center">
              <BackButton
                fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
                title="Quay lại danh sách hồ sơ"
              />
            </div>
          </div>
        </div>
      </main>
    );
  }

  const form = detail.applicationForm ?? {};
  const fullName = form.fullName || detail.studentName || 'Sinh viên';
  const cycleName = cycle?.name || detail.cycleName || '';
  const studentMetaParts = [
    detail.studentCode ? `MSSV: ${detail.studentCode}` : null,
    form.className ? `Lớp: ${form.className}` : null,
    form.cohortCode ? `Khóa: ${form.cohortCode}` : null,
  ].filter(Boolean) as string[];

  return (
    <main className="bg-bg text-fg min-h-dvh transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-20 pb-8 sm:px-6 lg:px-8">
        <DetailHeader
          canFinishReview={derived.canFinishReview}
          currentThreadsTotal={derived.currentThreadsTotal}
          cycleId={cycleId}
          cycleName={cycleName}
          deductedPoints={derived.deductedPoints}
          detail={detail}
          finishPending={actions.finishReviewMutation.isPending}
          fullName={fullName}
          hasCommentDrafts={derived.hasCommentDrafts}
          isStaleRevision={isStaleRevision}
          onFinishClick={actions.handleFinishClick}
          onShowLetter={() => setShowLetter(true)}
          onShowPlan={() => setShowPlan(true)}
          previewTotalScore={derived.previewTotalScore}
          progressPill={derived.progressPill}
          studentMetaParts={studentMetaParts}
          validTotalScore={derived.validTotalScore}
        />

        {/* Body: danh sách thẻ tiêu chí, bấm Duyệt để mở form xét bên dưới. */}
        {revisionOnline && isStaleRevision && (
          <StaleRevisionBanner onReload={() => void actions.reloadNewRevision()} />
        )}
        <div className="mt-4">
          <div>
            {/* Viewer tiêu chí */}
            <CriteriaList
              detailSubmittedAt={detail.submittedAt}
              doneCount={derived.doneCount}
              fieldThreads={fieldThreads}
              onOpenCriterion={handleOpenCriterion}
              onSetDetailHost={setDetailHost}
              selectedCode={selectedCode}
              submittedCount={derived.submittedCount}
              submittedCriteria={derived.submittedCriteria}
            />
            {selectedItem?.hasSubmission &&
              detailHost &&
              createPortal(
                <CriterionDetail
                  activeAnnotateField={actions.activeAnnotateField}
                  annotateCounts={drafts.annotateCounts}
                  commentMode={actions.commentMode}
                  composerText={actions.composerText}
                  currentThreads={drafts.currentThreads}
                  evidenceFiles={drafts.evidenceFiles}
                  formAttributes={drafts.formAttributes}
                  isLoadingFileId={actions.isLoadingFileId}
                  onAnnotateField={actions.handleAnnotateField}
                  onComposerCancel={actions.handleCancelComposer}
                  onComposerSave={handleSaveThread}
                  onComposerTextChange={actions.setComposerText}
                  onDeleteFieldThread={drafts.handleDeleteFieldThread}
                  onDownloadFile={(file) => void actions.handleDownloadFile(file)}
                  onPreviewFile={(file) => void actions.handlePreviewFile(file)}
                  onSetDecisionHost={setDecisionHost}
                  selectedCriterion={drafts.selectedCriterion}
                  selectedSnap={drafts.selectedSnap}
                  threadsByField={drafts.threadsByField}
                />,
                detailHost,
              )}
          </div>
        </div>
      </div>

      {/* Các quyết định được gắn trực tiếp ở cuối biểu mẫu tiêu chí đang chọn. */}
      {selectedItem?.hasSubmission &&
        selectedCriterion &&
        decisionHost &&
        createPortal(
          <DecisionPanel
            acceptScore={actions.acceptScore}
            autoScore={autoScore}
            comment={actions.comment}
            commentMode={actions.commentMode}
            currentThreads={drafts.currentThreads}
            decisionBusy={actions.decisionBusy}
            isDecisionDisabled={
              actions.decisionBusy !== null || drafts.selectedAch?.reviewStatus === 'APPROVED'
            }
            maxScore={maxScore}
            onAcceptScoreChange={(value) =>
              actions.setAcceptScore(Math.min(maxScore, Math.max(0, Number(value) || 0)))
            }
            onCommentChange={actions.setComment}
            onCommentView={() => actions.setCommentMode(true)}
            onConfirmAccept={() => void actions.handleConfirmAccept()}
            onConfirmReject={() => void actions.handleConfirmReject()}
            onConfirmSupplement={() => void actions.handleConfirmSupplement()}
            onDeleteThread={drafts.handleDeleteThread}
            onMenuDecision={actions.handleMenuDecision}
            onPanelBack={actions.handlePanelBack}
            onPanelMenu={() => actions.setPanelView('menu')}
            onProceedPendingDecision={actions.handleProceedPendingDecision}
            onRejectView={() => actions.handleMenuDecision('REJECTED')}
            onSaveCommentDraft={() => {
              // Chỉ lưu nháp trên form (không gửi ngay); chốt ở nút Xong.
              actions.setCommentMode(false);
              actions.setActiveAnnotateField(null);
              actions.setComposerText('');
            }}
            onSupplementView={() => {
              actions.setComment('');
              actions.setPanelView('supplement');
            }}
            onCancelPendingDecision={() => actions.setPendingDecision(null)}
            panelView={actions.panelView}
            pendingDecision={actions.pendingDecision}
            previousReviewerComment={drafts.selectedAch?.reviewerComment ?? null}
          />,
          decisionHost,
        )}

      <DetailModals
        cycle={cycle}
        detail={detail}
        finishPending={actions.finishReviewMutation.isPending}
        finishReason={actions.finishReason}
        fullName={fullName}
        letterAchievements={derived.letterAchievements}
        onCloseFinish={() => {
          if (!actions.finishReviewMutation.isPending) {
            actions.setShowFinishModal(false);
          }
        }}
        onCloseLetter={() => setShowLetter(false)}
        onClosePlan={() => setShowPlan(false)}
        onClosePreview={() => actions.setPreviewFile(null)}
        onConfirmFinish={() => actions.finishReviewMutation.mutate()}
        onFinishReasonChange={actions.setFinishReason}
        previewFile={actions.previewFile}
        rejectedMandatoryList={derived.rejectedMandatoryList}
        rejectedOptionalList={derived.rejectedOptionalList}
        reviewDecision={derived.reviewOutcome.decision}
        reviewOutcomeReason={derived.reviewOutcome.reason}
        selections={derived.selections}
        showFinishModal={actions.showFinishModal}
        showLetter={showLetter}
        showPlan={showPlan}
        supplementList={derived.supplementList}
      />
    </main>
  );
}
