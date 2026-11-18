'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { type RefObject, useEffect, useState } from 'react';

import { DriveAddButton } from '@/components/ui/drive-add-button';
import { DriveSurface } from '@/components/ui/drive-surface';
import {
  undoReviewerApplicationTransition,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/reviewer-applications.api';
import { ApplicationsFilterCard } from '@/features/admission-cycles/components/applications-filter-card';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { useCycleApplicationsFilters } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import { useCycleApplicationsList } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-list';
import { useCycleEvaluation } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-evaluation';
import { useCycleOutcome } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-outcome';
import { useCyclePaperIntake } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-paper-intake';
import type { CycleTab } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-header';
import { CycleApplicationsModals } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-modals';
import { CycleApplicationsTable } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-table';
import { CycleEvaluationOverlay } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-evaluation-overlay';
import { RemindUnsubmittedModal } from '@/features/admission-cycles/components/remind-unsubmitted-modal';
import {
  admissionCycleQueryKeys,
  cycleEndSummaryQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycle,
  isRosterCycleType,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface CycleApplicationsSectionProps {
  cycle: AdmissionCycle;
  cycleId: string;
  hasApprovalPermission: boolean;
  hasReadPermission: boolean;
  hasUpdatePermission: boolean;
  isFullViewport?: boolean;
  tableScrollRef?: RefObject<HTMLDivElement | null>;
}

// Khối Danh sách hồ sơ xét tuyển nằm bên dưới thông tin đợt (chuẩn Google Drive M3)
export function CycleApplicationsSection({
  cycle,
  cycleId,
  hasApprovalPermission,
  hasReadPermission,
  hasUpdatePermission,
  isFullViewport = false,
  tableScrollRef,
}: CycleApplicationsSectionProps) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const filters = useCycleApplicationsFilters();

  const idFromUrl = searchParams.get('id') ?? searchParams.get('appId');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(() => idFromUrl);
  const tabParam = searchParams.get('tab');
  const appTabParam = searchParams.get('appTab');

  const [activeCycleTab, setActiveCycleTab] = useState<CycleTab>(() =>
    tabParam === 'criteria' ? 'CRITERIA_APPRAISAL' : 'APPLICATIONS',
  );
  const [remindModalOpen, setRemindModalOpen] = useState(false);
  const [remindTargetApp, setRemindTargetApp] = useState<any | null>(null);

  useEffect(() => {
    const id = searchParams.get('id') ?? searchParams.get('appId');
    if (id) {
      setActiveCycleTab('APPLICATIONS');
      setSelectedAppId(id);
    }
  }, [searchParams]);

  useEffect(() => {
    if (tabParam === 'criteria') {
      setActiveCycleTab('CRITERIA_APPRAISAL');
    }
  }, [tabParam]);

  useEffect(() => {
    const tabByParam: Record<string, 'PENDING' | 'DECIDED' | 'UNSUBMITTED'> = {
      approved: 'DECIDED',
      confirmed: 'DECIDED',
      decided: 'DECIDED',
      enrolled: 'DECIDED',
      pending: 'PENDING',
      rejected: 'DECIDED',
      supplement: 'DECIDED',
      unsubmitted: 'UNSUBMITTED',
      valid: 'DECIDED',
    };
    if (appTabParam && tabByParam[appTabParam]) {
      setActiveCycleTab('APPLICATIONS');
      filters.setAppListTab(tabByParam[appTabParam]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appTabParam]);

  const endSummaryQuery = useQuery(
    cycleEndSummaryQueryOptions(cycleId, Boolean(cycleId) && hasReadPermission),
  );

  const isCycleEnded = cycle.status === 'ENDED';
  const canApprove = hasApprovalPermission && cycle.status === 'IN_PROGRESS';
  const isRosterCycle = isRosterCycleType(cycle.type);

  const list = useCycleApplicationsList({
    appListTab: filters.appListTab,
    isCycleEnded,
    canApprove,
    criterionFilterCode: filters.criterionFilterCode,
    cycleId,
    hasReadPermission,
    methodFilter: filters.methodFilter,
    onAutoSelectCriterion: filters.setCriterionFilterCode,
    page: filters.page,
    pageSize: filters.pageSize,
    searchQuery: filters.searchQuery,
    sortAttrKey: filters.sortAttrKey,
    sortDimension: filters.sortDimension,
    sortDirection: filters.sortDirection,
  });

  const outcome = useCycleOutcome(cycleId);
  const paper = useCyclePaperIntake(cycleId);

  const handleCloseDetail = () => {
    setSelectedAppId(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('id') || url.searchParams.has('appId')) {
        url.searchParams.delete('id');
        url.searchParams.delete('appId');
        window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
      }
    }
    const currentDetailStatus = evaluation?.detail?.status;
    if (
      currentDetailStatus === 'APPROVED' ||
      currentDetailStatus === 'REJECTED' ||
      currentDetailStatus === 'NEEDS_SUPPLEMENT'
    ) {
      filters.setAppListTab(currentDetailStatus === 'NEEDS_SUPPLEMENT' ? 'PENDING' : 'DECIDED');
    }
  };

  const evaluation = useCycleEvaluation({
    applications: list.applications,
    canApprove,
    cycleId,
    isRosterCycle,
    onCloseDetail: handleCloseDetail,
    onEvaluationComplete: () => {
      filters.setAppListTab('DECIDED');
    },
    selectedAppId,
  });

  const quickFinishMutation = useMutation({
    mutationFn: (appId: string) => updateReviewerApplicationStatus(appId, 'APPROVED'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.endSummary(cycleId) });
      notification.success('Đã hoàn tất duyệt hồ sơ.');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể duyệt hồ sơ.' }));
    },
  });

  const quickReopenMutation = useMutation({
    mutationFn: (appId: string) => undoReviewerApplicationTransition(appId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.endSummary(cycleId) });
      notification.success('Đã mở lại hồ sơ để chấm lại.');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể mở lại hồ sơ.' }));
    },
  });

  const confirmActionLabel =
    cycle.type === 'PROMOTION'
      ? 'Xác nhận tiếp tục học'
      : cycle.type === 'COMPLETION'
        ? 'Xác nhận hoàn thành'
        : 'Cho vào lớp';

  const totalApplications = (list.pendingCount ?? 0) + (list.decidedCount ?? 0);

  const handleOpenRemindModal = (app?: any) => {
    setRemindTargetApp(app ?? null);
    setRemindModalOpen(true);
  };

  const handleConfirmOutcomeFromOverlay = (app: any) => {
    handleCloseDetail();
    outcome.setOutcomeApp(app);
  };

  return (
    <div
      id="cycle-applications-section"
      className={
        isFullViewport ? 'scroll-mt-20 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col' : 'scroll-mt-20'
      }
    >
      <DriveSurface
        as="section"
        className={
          isFullViewport
            ? 'flex flex-col gap-4 shadow-2xs sm:p-6 lg:min-h-0 lg:flex-1'
            : 'space-y-4 shadow-2xs sm:p-6'
        }
      >
        {/* Header khu vực hồ sơ chuẩn Google Drive M3 */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5 dark:border-neutral-800">
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-slate-800 uppercase dark:text-neutral-100">
            <span>Danh sách hồ sơ xét tuyển</span>
            <span
              title={`${totalApplications} hồ sơ`}
              className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
            >
              {totalApplications}
            </span>
          </h2>

          {cycle.allowPaperSubmission && hasUpdatePermission && !isCycleEnded && (
            <DriveAddButton
              label="Tiếp nhận hồ sơ giấy"
              tooltip="Ghi nhận hồ sơ nộp giấy tại Khoa"
              onClick={() => paper.openPaperDialog()}
            />
          )}
        </div>

        {/* Bộ lọc liền mạch */}
        <ApplicationsFilterCard
          className="shrink-0"
          isCycleEnded={isCycleEnded}
          activeCycleTab={activeCycleTab}
          appListTab={filters.appListTab}
          pendingCount={list.pendingCount}
          decidedCount={list.decidedCount}
          unsubmittedCount={endSummaryQuery.data?.unsubmittedCount}
          onOpenRemindAll={isCycleEnded ? undefined : () => handleOpenRemindModal()}
          onActiveCycleTabChange={setActiveCycleTab}
          onAppListTabChange={(tab) => {
            filters.setAppListTab(tab);
            if (tab === 'UNSUBMITTED' && filters.criterionFilterCode !== 'ALL') {
              filters.setCriterionFilterCode('ALL');
            }
          }}
          searchQuery={filters.searchQuery}
          onSearchChange={filters.setSearchQuery}
          methodFilter={filters.methodFilter}
          onMethodChange={filters.setMethodFilter}
          sortDimension={filters.sortDimension}
          onSelectSortDimension={filters.selectSortDimension}
          criteria={list.appraisalCriteria}
          isCriteriaLoading={list.criteriaAppraisalQuery.isPending}
          criterionFilterCode={filters.criterionFilterCode}
          onCriterionFilterCodeChange={(code) => {
            filters.setCriterionFilterCode(code);
            if (filters.appListTab === 'UNSUBMITTED') {
              filters.setAppListTab('PENDING');
            }
          }}
          onClearCriterionSelection={() => filters.setCriterionFilterCode('ALL')}
          isFilterActive={filters.isFilterActive}
          onResetFilters={filters.handleResetFilters}
          activeFilterCount={filters.activeFilterCount}
        />

        {/* Bảng hồ sơ / Bảng thẩm định tiêu chí */}
        {activeCycleTab === 'APPLICATIONS' ? (
          <CycleApplicationsTable
            appListTab={filters.appListTab}
            bulkConfirmTargets={isRosterCycle ? [] : list.bulkConfirmTargets}
            canApprove={canApprove}
            canConfirmApp={isRosterCycle ? () => false : list.canConfirmApp}
            confirmActionLabel={confirmActionLabel}
            criterionDisplayFields={list.criterionDisplayFields}
            criterionSubmissionByAppId={list.criterionSubmissionByAppId}
            criterionSummaryByAppId={list.criterionSummaryByAppId}
            cycleId={cycleId}
            hasUpdatePermission={hasUpdatePermission}
            isFullViewport={isFullViewport}
            readyForClassIds={list.readyForClassIds}
            onQuickFinish={(appId) => quickFinishMutation.mutate(appId)}
            onQuickReopen={(appId) => quickReopenMutation.mutate(appId)}
            quickFinishAppId={
              quickFinishMutation.isPending ? (quickFinishMutation.variables as string) : null
            }
            quickReopenAppId={
              quickReopenMutation.isPending ? (quickReopenMutation.variables as string) : null
            }
            isCriteriaLoading={
              list.criteriaAppraisalQuery.isPending ||
              list.criteriaAppraisalQuery.isPlaceholderData ||
              list.reviewerAppsQuery.isPlaceholderData
            }
            isCriteriaError={list.criteriaAppraisalQuery.isError}
            onRetryCriteria={() => void list.criteriaAppraisalQuery.refetch()}
            isCriterionMode={list.isCriterionMode}
            loadingDocId={evaluation.loadingDocId}
            onBulkConfirmOpen={() => outcome.setIsBulkConfirmOpen(true)}
            onConfirmOutcome={outcome.setOutcomeApp}
            onOpenLetter={(app) => void evaluation.handleOpenLetter(app)}
            onOpenPaperDialog={paper.openPaperDialog}
            onOpenPlan={(app) => void evaluation.handleOpenPlan(app)}
            onReceiptConfirm={paper.openReceiptConfirm}
            onSort={filters.handleTableSort}
            onPageChange={filters.setPage}
            page={filters.page}
            pageSize={filters.pageSize}
            onPageSizeChange={filters.setPageSize}
            isPageLoading={list.isPageLoading}
            reviewerAppsIsPending={list.reviewerAppsQuery.isPending}
            reviewerAppsIsFetching={list.reviewerAppsQuery.isFetching}
            selectedCriterion={list.selectedCriterion}
            sortAttrKey={filters.sortAttrKey}
            sortDimension={filters.sortDimension}
            sortDirection={filters.sortDirection}
            tableColumnOf={filters.tableColumnOf}
            tabTotal={list.tabTotal}
            tableScrollRef={tableScrollRef}
            visibleApps={list.visibleApps}
            isCycleEnded={isCycleEnded}
            onOpenRemindModal={isCycleEnded ? undefined : handleOpenRemindModal}
          />
        ) : (
          <div className={isFullViewport ? 'min-h-0 flex-1 overflow-y-auto' : ''}>
            <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
          </div>
        )}
      </DriveSurface>

      {/* FULL EVALUATION & SCORING WORKSPACE OVERLAY */}
      {selectedAppId && (
        <CycleEvaluationOverlay
          appStatus={evaluation.appStatus}
          canApprove={canApprove}
          confirmActionLabel={confirmActionLabel}
          decisionReason={evaluation.decisionReason}
          detail={evaluation.detail}
          detailError={evaluation.detailError}
          handleSaveEvaluation={evaluation.handleSaveEvaluation}
          hasFailedMandatory={evaluation.hasFailedMandatory}
          hasUnreviewedMandatory={evaluation.hasUnreviewedMandatory}
          isErrorDetail={evaluation.isErrorDetail}
          isPendingDetail={evaluation.isPendingDetail}
          isReadOnly={isCycleEnded || evaluation.isReadOnly}
          isSaving={evaluation.updateAppStatusMutation.isPending}
          localReviewStatuses={evaluation.localReviewStatuses}
          mandatoryCriteria={evaluation.mandatoryCriteria}
          onAdjust={() => evaluation.setIsAdjusting(true)}
          onAppStatusChange={evaluation.setAppStatus}
          onClose={() => setSelectedAppId(null)}
          onConfirmOutcome={handleConfirmOutcomeFromOverlay}
          onDecisionReasonChange={evaluation.setDecisionReason}
          onRetry={() => void evaluation.refetchDetail()}
          scoringDetails={evaluation.scoringDetails}
          selectedAppSummary={evaluation.selectedAppSummary}
          visibleReviewCriteria={evaluation.visibleReviewCriteria}
        />
      )}

      <RemindUnsubmittedModal
        cycle={cycle}
        isOpen={remindModalOpen}
        onClose={() => {
          setRemindModalOpen(false);
          setRemindTargetApp(null);
        }}
        targetApp={remindTargetApp}
        unsubmittedCount={endSummaryQuery.data?.unsubmittedCount ?? 0}
      />

      <CycleApplicationsModals
        bulkCount={list.bulkConfirmTargets.length}
        confirmActionLabel={confirmActionLabel}
        confirmNote={paper.confirmNote}
        cycle={cycle}
        cycleId={cycleId}
        detailCriteria={evaluation.detail?.criteria ?? []}
        isBulkConfirmOpen={outcome.isBulkConfirmOpen}
        isBulkConfirming={outcome.bulkConfirmMutation.isPending}
        isConfirmingOutcome={outcome.confirmMutation.isPending}
        isConfirmingReceipt={paper.confirmMutation.isPending}
        isPaperDialogOpen={paper.isPaperDialogOpen}
        isUploadingScan={paper.isUploadingScan}
        onBulkConfirm={() => outcome.bulkConfirmMutation.mutate(list.bulkConfirmTargets)}
        onCloseBulk={() => outcome.setIsBulkConfirmOpen(false)}
        onCloseLetter={() => evaluation.setViewingLetterApp(null)}
        onCloseOutcome={() => outcome.setOutcomeApp(null)}
        onClosePaper={() => {
          paper.setIsPaperDialogOpen(false);
          paper.setPaperStudentCode('');
        }}
        onClosePlan={() => evaluation.setViewingPlanApp(null)}
        onCloseReceipt={() => paper.setConfirmApp(null)}
        onConfirmNoteChange={paper.setConfirmNote}
        onConfirmOutcome={() =>
          outcome.outcomeApp && outcome.confirmMutation.mutate(outcome.outcomeApp)
        }
        onConfirmReceipt={() => paper.confirmMutation.mutate()}
        onScanUpload={paper.handleConfirmScanUpload}
        outcomeApp={outcome.outcomeApp}
        paperStudentCode={paper.paperStudentCode}
        receiptApp={paper.confirmApp}
        viewingLetterApp={evaluation.viewingLetterApp}
        viewingPlanApp={evaluation.viewingPlanApp}
      />
    </div>
  );
}
