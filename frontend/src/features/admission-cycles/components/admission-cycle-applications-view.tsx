'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { CycleApplicationsSkeleton } from '@/components/ui/skeleton';
import {
  undoReviewerApplicationTransition,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/reviewer-applications.api';
import {
  admissionCycleErrorMessage,
  getCycleProposal,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { ApplicationsFilterCard } from '@/features/admission-cycles/components/applications-filter-card';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { useCycleApplicationsFilters } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import { useCycleApplicationsList } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-list';
import { useCycleEvaluation } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-evaluation';
import { useCycleOutcome } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-outcome';
import { useCyclePaperIntake } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-paper-intake';
import {
  CycleApplicationsHeader,
  type CycleTab,
} from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-header';
import { CycleApplicationsModals } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-modals';
import { CycleApplicationsTable } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-table';
import { CycleEvaluationOverlay } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-evaluation-overlay';
import { CycleResultsSummary } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-results-summary';
import { RemindUnsubmittedModal } from '@/features/admission-cycles/components/remind-unsubmitted-modal';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleEndSummaryQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { cycleCloseDescription } from '@/features/admission-cycles/lib/cycle-close-description';
import { isRosterCycleType } from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programClassesQueryOptions } from '@/features/programs/hooks/programs.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

// Màn hình hồ sơ xét tuyển của đợt (đã tách logic ra hooks/lib/ui trong
// ./cycle-applications). Component này chỉ điều phối + render khung trang.
export function AdmissionCycleApplicationsView() {
  const params = useParams();
  const cycleId = (params?.cycleId as string) || '';
  const queryClient = useQueryClient();
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);

  const { canRead, canUpdate, canApprove: canApproveRbac } = useRbac();
  const hasApprovalPermission = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  const filters = useCycleApplicationsFilters();
  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get('id') ?? searchParams.get('appId');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(() => idFromUrl);

  const tabParam = searchParams.get('tab');
  const [activeCycleTab, setActiveCycleTab] = useState<CycleTab>(() =>
    tabParam === 'criteria' ? 'CRITERIA_APPRAISAL' : 'APPLICATIONS',
  );
  const [remindModalOpen, setRemindModalOpen] = useState(false);
  const [remindTargetApp, setRemindTargetApp] = useState<any | null>(null);

  const handleOpenRemindModal = (app?: any) => {
    setRemindTargetApp(app ?? null);
    setRemindModalOpen(true);
  };

  useEffect(() => {
    const id = searchParams.get('id') ?? searchParams.get('appId');
    if (id) {
      setActiveCycleTab('APPLICATIONS');
      setSelectedAppId(id);
    }
  }, [searchParams]);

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

  useEffect(() => {
    if (tabParam === 'criteria') {
      setActiveCycleTab('CRITERIA_APPRAISAL');
    }
  }, [tabParam]);

  // Queries. Nguồn danh sách duy nhất là API phân trang cursor server-side.
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const endSummaryQuery = useQuery(
    cycleEndSummaryQueryOptions(cycleId, Boolean(cycleId) && hasReadPermission),
  );

  const canApprove = hasApprovalPermission && cycleQuery.data?.status === 'IN_PROGRESS';
  const list = useCycleApplicationsList({
    appListTab: filters.appListTab,
    isCycleEnded: cycleQuery.data?.status === 'ENDED',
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

  const cycle = cycleQuery.data;
  const classesQuery = useQuery(
    programClassesQueryOptions(cycle?.programId ?? '', Boolean(cycle?.programId)),
  );
  const primaryClass = classesQuery.data?.[0];

  const program = list.programsQuery.data?.find((p) => p.id === cycle?.programId);
  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;
  // Nhãn thao tác xác nhận sau APPROVED theo loại đợt.
  const confirmActionLabel =
    cycle?.type === 'PROMOTION'
      ? 'Xác nhận tiếp tục học'
      : cycle?.type === 'COMPLETION'
        ? 'Xác nhận hoàn thành'
        : 'Cho vào lớp';

  const isCycleEnded = cycle?.status === 'ENDED';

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

  // Quy trình phê duyệt & công bố danh sách trúng tuyển theo quy chế
  const proposalQuery = useQuery({
    enabled: Boolean(cycleId),
    queryKey: ['program-cycles', cycleId, 'proposal'],
    queryFn: () => getCycleProposal(cycleId),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const appTabParam = searchParams.get('appTab');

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

  const endCycleMutation = useMutation({
    mutationFn: () => updateAdmissionCycleStatus(cycleId, 'ENDED'),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      notification.success('Đã kết thúc đợt xét tuyển thành công.');
      setIsEndModalOpen(false);
    },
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

  const handleConfirmOutcomeFromOverlay = (app: any) => {
    handleCloseDetail();
    outcome.setOutcomeApp(app);
  };

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return <CycleApplicationsSkeleton label="Đang tải danh sách hồ sơ ứng tuyển..." />;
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

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <CycleApplicationsHeader
          cycle={cycle}
          cycleId={cycleId}
          hasUpdatePermission={hasUpdatePermission}
          onOpenPaperDialog={paper.openPaperDialog}
          primaryClass={primaryClass}
          program={program}
          proposalDetail={proposalDetail}
          proposalStatus={proposalStatus}
          onEndCycle={() => setIsEndModalOpen(true)}
        />

        <CycleResultsSummary
          summary={endSummaryQuery.data}
          isEnded={isCycleEnded}
          isLoading={endSummaryQuery.isPending}
          isError={endSummaryQuery.isError}
          onRetry={() => void endSummaryQuery.refetch()}
        />

        <ApplicationsFilterCard
          isCycleEnded={isCycleEnded}
          activeCycleTab={activeCycleTab}
          appListTab={filters.appListTab}
          pendingCount={list.pendingCount}
          decidedCount={list.decidedCount}
          unsubmittedCount={
            filters.criterionFilterCode !== 'ALL' ||
            filters.searchQuery.trim() ||
            filters.methodFilter !== 'ALL'
              ? 0
              : endSummaryQuery.data?.unsubmittedCount
          }
          onOpenRemindAll={isCycleEnded ? undefined : () => handleOpenRemindModal()}
          onActiveCycleTabChange={setActiveCycleTab}
          onAppListTabChange={filters.setAppListTab}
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

        {activeCycleTab === 'APPLICATIONS' ? (
          <CycleApplicationsTable
            appListTab={filters.appListTab}
            bulkConfirmTargets={isRosterCycle ? [] : list.bulkConfirmTargets}
            canApprove={canApprove}
            canConfirmApp={isRosterCycle ? () => false : list.canConfirmApp}
            confirmActionLabel={confirmActionLabel}
            criterionDisplayFields={list.criterionDisplayFields}
            criterionSubmissionByAppId={list.criterionSubmissionByAppId}
            cycleId={cycleId}
            hasUpdatePermission={hasUpdatePermission}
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
            visibleApps={list.visibleApps}
            isCycleEnded={isCycleEnded}
            onOpenRemindModal={isCycleEnded ? undefined : handleOpenRemindModal}
          />
        ) : (
          <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
        )}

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

        <ConfirmationModal
          isOpen={isEndModalOpen}
          title="Kết thúc đợt xét tuyển"
          description={cycleCloseDescription(endSummaryQuery.data)}
          confirmDisabled={
            !endSummaryQuery.data || endSummaryQuery.isFetching || endSummaryQuery.isError
          }
          confirmText={endCycleMutation.isPending ? 'Đang kết thúc...' : 'Kết thúc đợt'}
          cancelText="Hủy"
          variant="destructive"
          isLoading={endCycleMutation.isPending}
          onConfirm={() => endCycleMutation.mutate()}
          onClose={() => setIsEndModalOpen(false)}
        />
      </div>
    </main>
  );
}
