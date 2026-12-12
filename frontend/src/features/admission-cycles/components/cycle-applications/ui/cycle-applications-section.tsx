'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { type RefObject, useEffect, useRef, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import {
  undoReviewerApplicationTransition,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/reviewer-applications.api';
import {
  ApplicationsFilterCard,
  ApplicationsStatusTabsBar,
} from '@/features/admission-cycles/components/applications-filter-card';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { useCycleApplicationsFilters } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import { useCycleApplicationsList } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-list';
import {
  APP_TAB_BY_PARAM,
  resolveInitialApplicationsEntryState,
  useCycleApplicationsReturn,
} from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-return';
import { useCycleEvaluation } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-evaluation';
import { useCycleOutcome } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-outcome';
import {
  replaceWorkspaceUrl,
  syncWorkspaceQueryParam,
} from '@/features/workspace-tabs/lib/sync-route-query';
import { useCyclePaperIntake } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-paper-intake';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleApplicationsFilterActions } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-filter-actions';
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
  paginationHost?: HTMLDivElement | null;
  program?: {
    entryCohortCode?: string;
    facultyName?: string;
    majorName?: string;
  } | null;
  requestedAppTab?: { seq: number; tab: AppListTab } | null;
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
  paginationHost,
  program = null,
  requestedAppTab = null,
  tableScrollRef,
}: CycleApplicationsSectionProps) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get('id') ?? searchParams.get('appId');
  const tabParam = searchParams.get('tab');
  const appTabParam = searchParams.get('appTab');

  const [entryState] = useState(() =>
    resolveInitialApplicationsEntryState(cycleId, appTabParam, tabParam),
  );
  const filters = useCycleApplicationsFilters(
    requestedAppTab
      ? { ...(entryState.initialFilterState ?? {}), appListTab: requestedAppTab.tab, page: 1 }
      : entryState.initialFilterState,
  );
  const [selectedAppId, setSelectedAppId] = useState<string | null>(() => idFromUrl);

  const [activeCycleTab, setActiveCycleTab] = useState<CycleTab>(() =>
    requestedAppTab ? 'APPLICATIONS' : entryState.initialActiveCycleTab,
  );
  const [remindModalOpen, setRemindModalOpen] = useState(false);
  const [remindTargetApp, setRemindTargetApp] = useState<any | null>(null);
  const [viewMode, setViewMode] = usePersistentViewMode(
    'kstn_view_mode_cycle_applications',
    'list',
  );
  const prevAppTabParamRef = useRef<string | null>(appTabParam);
  const lastAppliedReqSeqRef = useRef<number>(requestedAppTab?.seq ?? 0);

  useEffect(() => {
    if (!requestedAppTab || requestedAppTab.seq === lastAppliedReqSeqRef.current) {
      return;
    }
    lastAppliedReqSeqRef.current = requestedAppTab.seq;
    setActiveCycleTab('APPLICATIONS');
    filters.setAppListTab(requestedAppTab.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedAppTab]);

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
    const prev = prevAppTabParamRef.current;
    prevAppTabParamRef.current = appTabParam;
    if (prev === appTabParam) {
      return;
    }
    if (appTabParam && APP_TAB_BY_PARAM[appTabParam]) {
      setActiveCycleTab('APPLICATIONS');
      filters.setAppListTab(APP_TAB_BY_PARAM[appTabParam]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appTabParam]);

  useEffect(() => {
    syncWorkspaceQueryParam(
      'tab',
      activeCycleTab === 'CRITERIA_APPRAISAL' ? 'criteria' : null,
    );
  }, [activeCycleTab]);

  useEffect(() => {
    const param =
      filters.appListTab === 'PENDING'
        ? 'pending'
        : filters.appListTab === 'DECIDED'
          ? 'decided'
          : null;
    syncWorkspaceQueryParam('appTab', param);
  }, [filters.appListTab]);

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

  const handleBeforeOpenApplication = useCycleApplicationsReturn({
    cycleId,
    activeCycleTab,
    filters,
    initialScrollRestore: entryState.initialScrollRestore,
    isPageLoading: list.isPageLoading,
    visibleAppsLength: list.visibleApps.length,
    tableScrollRef,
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
        replaceWorkspaceUrl(url.pathname + (url.search ? url.search : ''));
      }
    }
    const currentDetailStatus = evaluation?.detail?.status;
    if (
      filters.appListTab === 'PENDING' &&
      (currentDetailStatus === 'APPROVED' ||
        currentDetailStatus === 'REJECTED' ||
        currentDetailStatus === 'NEEDS_SUPPLEMENT')
    ) {
      filters.setAppListTab('DECIDED');
    }
  };

  const evaluation = useCycleEvaluation({
    applications: list.applications,
    canApprove,
    cycleId,
    isRosterCycle,
    onCloseDetail: handleCloseDetail,
    onEvaluationComplete: () => {
      if (filters.appListTab === 'PENDING') {
        filters.setAppListTab('DECIDED');
      }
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

  const handleOpenRemindModal = (app?: any) => {
    setRemindTargetApp(app ?? null);
    setRemindModalOpen(true);
  };

  const handleConfirmOutcomeFromOverlay = (app: any) => {
    handleCloseDetail();
    outcome.setOutcomeApp(app);
  };

  const statusTabsBar = (
    <ApplicationsStatusTabsBar
      activeCycleTab={activeCycleTab}
      allCount={list.allCount}
      appListTab={filters.appListTab}
      criteria={list.appraisalCriteria}
      criterionFilterCode={filters.criterionFilterCode}
      decidedCount={list.decidedCount}
      isCriteriaLoading={list.criteriaAppraisalQuery.isPending}
      isCycleEnded={isCycleEnded}
      onActiveCycleTabChange={setActiveCycleTab}
      onAppListTabChange={(tab) => {
        filters.setAppListTab(tab);
        if (tab === 'UNSUBMITTED' && filters.criterionFilterCode !== 'ALL') {
          filters.setCriterionFilterCode('ALL');
        }
      }}
      onClearCriterionSelection={() => {
        filters.setCriterionFilterCode('ALL');
        filters.selectSortDimension(null);
      }}
      pendingCount={list.pendingCount}
      unsubmittedCount={endSummaryQuery.data?.unsubmittedCount}
    />
  );

  const canManagePaper = hasApprovalPermission && !isCycleEnded;
  const canRemind = (hasUpdatePermission || hasApprovalPermission) && !isCycleEnded;
  const canShowPaperAdd = Boolean(cycle.allowPaperSubmission && canManagePaper);
  const filterActions =
    canShowPaperAdd || activeCycleTab === 'APPLICATIONS' ? (
      <CycleApplicationsFilterActions
        canShowPaperAdd={canShowPaperAdd}
        onOpenPaperDialog={() => paper.openPaperDialog()}
        onViewModeChange={setViewMode}
        showViewModeSwitch={activeCycleTab === 'APPLICATIONS'}
        viewMode={viewMode}
      />
    ) : undefined;

  return (
    <div
      id="cycle-applications-section"
      className={
        isFullViewport ? 'scroll-mt-20 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col' : 'scroll-mt-20'
      }
    >
      <section
        aria-label="Danh sách hồ sơ xét tuyển"
        className={isFullViewport ? 'flex flex-col gap-3.5 lg:min-h-0 lg:flex-1' : 'space-y-3'}
      >
        {/* Hàng công cụ 1 dòng chuẩn Google Drive: Search + Hình thức + Tiêu chí + Nút hành động */}
        <ApplicationsFilterCard
          className="shrink-0"
          actions={filterActions}
          isCycleEnded={isCycleEnded}
          activeCycleTab={activeCycleTab}
          allCount={list.allCount}
          appListTab={filters.appListTab}
          pendingCount={list.pendingCount}
          decidedCount={list.decidedCount}
          unsubmittedCount={endSummaryQuery.data?.unsubmittedCount}
          onOpenRemindAll={canRemind ? () => handleOpenRemindModal() : undefined}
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
              filters.setAppListTab('ALL');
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
            statusBar={statusTabsBar}
            appListTab={filters.appListTab}
            bulkConfirmTargets={isRosterCycle ? [] : list.bulkConfirmTargets}
            canApprove={canApprove}
            canConfirmApp={isRosterCycle ? () => false : list.canConfirmApp}
            confirmActionLabel={confirmActionLabel}
            criterionDisplayFields={list.criterionDisplayFields}
            criterionSubmissionByAppId={list.criterionSubmissionByAppId}
            cycleId={cycleId}
            hasUpdatePermission={canManagePaper}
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
            onBeforeOpenApplication={handleBeforeOpenApplication}
            onOpenLetter={(app) => void evaluation.handleOpenLetter(app)}
            onOpenPaperDialog={paper.openPaperDialog}
            onOpenPlan={(app) => void evaluation.handleOpenPlan(app)}
            onReceiptConfirm={paper.openReceiptConfirm}
            onSort={filters.handleTableSort}
            onPageChange={filters.setPage}
            page={filters.page}
            pageSize={filters.pageSize}
            paginationHost={paginationHost}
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
            viewMode={viewMode}
            visibleApps={list.visibleApps}
            isCycleEnded={isCycleEnded}
            onOpenRemindModal={canRemind ? handleOpenRemindModal : undefined}
          />
        ) : (
          <div className={isFullViewport ? 'min-h-0 flex-1 overflow-y-auto' : ''}>
            <div className="mb-3">{statusTabsBar}</div>
            <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
          </div>
        )}
      </section>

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
          onClose={handleCloseDetail}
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
        program={program}
        receiptApp={paper.confirmApp}
        viewingLetterApp={evaluation.viewingLetterApp}
        viewingPlanApp={evaluation.viewingPlanApp}
      />
    </div>
  );
}
