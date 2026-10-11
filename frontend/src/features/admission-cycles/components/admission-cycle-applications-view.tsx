'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { ApplicationsFilterCard } from '@/features/admission-cycles/components/applications-filter-card';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { useApplicationEvaluation } from '@/features/admission-cycles/hooks/use-application-evaluation';
import { useApplicationsActions } from '@/features/admission-cycles/hooks/use-applications-actions';
import { useApplicationsFilters } from '@/features/admission-cycles/hooks/use-applications-filters';
import { useApplicationsList } from '@/features/admission-cycles/hooks/use-applications-list';
import {
  confirmActionLabelForCycleType,
  type TableSortColumn,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { ApplicationEvaluationOverlay } from '@/features/admission-cycles/ui/application-evaluation-overlay';
import { ApplicationsDialogs } from '@/features/admission-cycles/ui/applications-dialogs';
import { ApplicationsPageHeader } from '@/features/admission-cycles/ui/applications-page-header';
import { ApplicationsTable } from '@/features/admission-cycles/ui/applications-table';

export function AdmissionCycleApplicationsView() {
  const router = useRouter();
  const params = useParams();
  const cycleId = (params?.cycleId as string) || '';

  const filters = useApplicationsFilters();
  const actions = useApplicationsActions({ cycleId });
  const list = useApplicationsList({
    canApprove: actions.canApprove,
    cycleId,
    filters,
    hasReadPermission: actions.hasReadPermission,
  });
  const evaluation = useApplicationEvaluation({
    applications: list.applications,
    canApprove: actions.canApprove,
    cycle: list.cycle,
    cycleId,
  });

  const {
    activeCycleTab,
    appListTab,
    setActiveCycleTab,
    setAppListTab,
  } = filters;
  const { canApprove, hasReadPermission, hasUpdatePermission } = actions;
  const { cycle, cycleQuery } = list;

  // Nhãn thao tác xác nhận sau APPROVED theo loại đợt.
  const confirmActionLabel = confirmActionLabelForCycleType((cycle as any)?.type);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải danh sách hồ sơ ứng tuyển..." />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy đợt xét duyệt</h2>
            <p className="mt-1 text-xs text-slate-500">
              Đợt xét duyệt không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/admission-cycles">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const openDetailPage = (app: any) => {
    router.push(`/dashboard/admission-cycles/${cycleId}/applications/${app.id}`);
  };

  const handleTableSort = (column: TableSortColumn) => {
    filters.handleTableSort(column);
  };

  const handleUpdatePaperApp = (app: any) => {
    actions.setPaperStudentCode(
      app.studentCode && app.studentCode !== '—' ? app.studentCode : '',
    );
    actions.setIsPaperDialogOpen(true);
  };

  const handleConfirmPaperReceipt = (app: any) => {
    actions.setConfirmApp(app);
    actions.setConfirmScanFile(null);
    actions.setConfirmAttachmentId(null);
    actions.setConfirmNote('');
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <ApplicationsPageHeader
          activeCycleTab={activeCycleTab}
          appListTab={appListTab}
          canApprove={canApprove}
          cycle={cycle}
          decidedCount={list.decidedCount}
          hasUpdatePermission={hasUpdatePermission}
          isPublishPending={actions.publishProposalMutation.isPending}
          onOpenCycleDetail={() => router.push(`/dashboard/admission-cycles/${cycleId}`)}
          onOpenPaperDialog={() => {
            actions.setPaperStudentCode('');
            actions.setIsPaperDialogOpen(true);
          }}
          onPublish={() => actions.publishProposalMutation.mutate()}
          onSelectAppTab={(tab) => {
            setActiveCycleTab('APPLICATIONS');
            setAppListTab(tab);
          }}
          onSelectCriteriaTab={() => setActiveCycleTab('CRITERIA_APPRAISAL')}
          pendingCount={list.pendingCount}
          proposalDetail={actions.proposalDetail}
          proposalStatus={actions.proposalStatus}
        />

        {activeCycleTab === 'APPLICATIONS' ? (
          <div className="space-y-6">
            {/* Filter Card */}
            <ApplicationsFilterCard
              searchQuery={filters.searchQuery}
              onSearchChange={filters.setSearchQuery}
              methodFilter={filters.methodFilter}
              onMethodChange={filters.setMethodFilter}
              sortDimension={filters.sortDimension}
              onSelectSortDimension={filters.selectSortDimension}
              sortDirection={filters.sortDirection}
              onSortDirectionChange={filters.setSortDirection}
              criteria={list.appraisalCriteria}
              isCriteriaLoading={list.criteriaAppraisalQuery.isPending}
              criterionFilterCode={filters.criterionFilterCode}
              onCriterionFilterCodeChange={filters.setCriterionFilterCode}
              onClearCriterionSelection={filters.clearCriterionSelection}
              isFilterActive={filters.isFilterActive}
              onResetFilters={filters.handleResetFilters}
              activeFilterCount={filters.activeFilterCount}
            />

            <ApplicationsTable
              appListTab={appListTab}
              bulkConfirmTargets={list.bulkConfirmTargets}
              canApprove={canApprove}
              canConfirmApp={list.canConfirmApp}
              confirmActionLabel={confirmActionLabel}
              criterionDisplayFields={list.criterionDisplayFields}
              getCriterionScoreValue={list.getCriterionScoreValue}
              getCriterionSubmission={list.getCriterionSubmission}
              hasNextPage={list.hasNextPage}
              hasUpdatePermission={hasUpdatePermission}
              isCriterionMode={list.isCriterionMode}
              isFetchingNextPage={list.reviewerAppsQuery.isFetchingNextPage}
              isPending={list.reviewerAppsQuery.isPending}
              loadingDocId={actions.loadingDocId}
              onConfirmOutcome={(app) => actions.setOutcomeApp(app)}
              onConfirmPaperReceipt={handleConfirmPaperReceipt}
              onFetchNextPage={() => void list.reviewerAppsQuery.fetchNextPage()}
              onOpenBulkConfirm={() => actions.setIsBulkConfirmOpen(true)}
              onOpenDetail={openDetailPage}
              onOpenLetter={(app) => void actions.handleOpenLetter(app)}
              onOpenPlan={(app) => void actions.handleOpenPlan(app)}
              onTableSort={handleTableSort}
              onUpdatePaperApp={handleUpdatePaperApp}
              remainingCount={list.remainingCount}
              selectedCriterion={list.selectedCriterion}
              sortDimension={filters.sortDimension}
              sortDirection={filters.sortDirection}
              tabTotal={list.tabTotal}
              visibleApps={list.visibleApps}
            />
          </div>
        ) : (
          <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
        )}

        {/* FULL EVALUATION & SCORING WORKSPACE OVERLAY */}
        {evaluation.selectedAppId && (
          <ApplicationEvaluationOverlay
            appStatus={evaluation.appStatus}
            canApprove={canApprove}
            confirmActionLabel={confirmActionLabel}
            decisionReason={evaluation.decisionReason}
            detail={evaluation.detail}
            detailError={evaluation.detailError}
            hasFailedMandatory={evaluation.hasFailedMandatory}
            hasUnreviewedMandatory={evaluation.hasUnreviewedMandatory}
            isErrorDetail={evaluation.isErrorDetail}
            isPendingDetail={evaluation.isPendingDetail}
            isReadOnly={evaluation.isReadOnly}
            isSavePending={evaluation.updateAppStatusMutation.isPending}
            localReviewStatuses={evaluation.localReviewStatuses}
            mandatoryCriteria={evaluation.mandatoryCriteria}
            onAppStatusChange={evaluation.setAppStatus}
            onClose={() => evaluation.setSelectedAppId(null)}
            onDecisionReasonChange={evaluation.setDecisionReason}
            onRequestConfirm={(app) => {
              evaluation.setSelectedAppId(null);
              actions.setOutcomeApp(app);
            }}
            onRetry={() => void evaluation.refetchDetail()}
            onSave={evaluation.handleSaveEvaluation}
            onStartAdjusting={() => evaluation.setIsAdjusting(true)}
            scoringDetails={evaluation.scoringDetails}
            selectedAppSummary={evaluation.selectedAppSummary}
            visibleReviewCriteria={evaluation.visibleReviewCriteria}
          />
        )}

        <ApplicationsDialogs
          bulkConfirmCount={list.bulkConfirmTargets.length}
          confirmActionLabel={confirmActionLabel}
          confirmApp={actions.confirmApp}
          confirmNote={actions.confirmNote}
          cycle={cycle}
          cycleId={cycleId}
          detail={evaluation.detail}
          isBulkConfirmOpen={actions.isBulkConfirmOpen}
          isBulkConfirming={actions.bulkConfirmMutation.isPending}
          isConfirmingOutcome={actions.confirmMutation.isPending}
          isConfirmingPaper={actions.confirmPaperMutation.isPending}
          isPaperDialogOpen={actions.isPaperDialogOpen}
          isUploadingScan={actions.isUploadingScan}
          onCloseBulkConfirm={() => actions.setIsBulkConfirmOpen(false)}
          onCloseConfirmApp={() => actions.setConfirmApp(null)}
          onCloseLetter={() => actions.setViewingLetterApp(null)}
          onCloseOutcome={() => actions.setOutcomeApp(null)}
          onClosePaperDialog={() => {
            actions.setIsPaperDialogOpen(false);
            actions.setPaperStudentCode('');
          }}
          onClosePlan={() => actions.setViewingPlanApp(null)}
          onConfirmBulk={() => actions.bulkConfirmMutation.mutate(list.bulkConfirmTargets)}
          onConfirmOutcome={() =>
            actions.outcomeApp && actions.confirmMutation.mutate(actions.outcomeApp)
          }
          onConfirmPaper={() => actions.confirmPaperMutation.mutate()}
          onConfirmScanUpload={actions.handleConfirmScanUpload}
          onConfirmNoteChange={actions.setConfirmNote}
          outcomeApp={actions.outcomeApp}
          paperStudentCode={actions.paperStudentCode}
          viewingLetterApp={actions.viewingLetterApp}
          viewingPlanApp={actions.viewingPlanApp}
        />
      </div>
    </main>
  );
}
