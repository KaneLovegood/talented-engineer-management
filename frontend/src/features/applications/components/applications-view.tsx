'use client';

import { Clock, FileUser } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { useWorkspaceDetail } from '@/features/applications/components/reviewer-workspace/hooks/use-workspace-detail';
import { useWorkspaceList } from '@/features/applications/components/reviewer-workspace/hooks/use-workspace-list';
import { useWorkspaceScoring } from '@/features/applications/components/reviewer-workspace/hooks/use-workspace-scoring';
import { WorkspaceCriteriaList } from '@/features/applications/components/reviewer-workspace/ui/workspace-criteria-list';
import { WorkspaceDocuments } from '@/features/applications/components/reviewer-workspace/ui/workspace-documents';
import { WorkspaceFilters } from '@/features/applications/components/reviewer-workspace/ui/workspace-filters';
import { WorkspaceLightbox } from '@/features/applications/components/reviewer-workspace/ui/workspace-lightbox';
import { WorkspaceOverlayHeader } from '@/features/applications/components/reviewer-workspace/ui/workspace-overlay-header';
import { WorkspaceSummary } from '@/features/applications/components/reviewer-workspace/ui/workspace-summary';
import { WorkspaceTable } from '@/features/applications/components/reviewer-workspace/ui/workspace-table';
import { WorkspaceTabs } from '@/features/applications/components/reviewer-workspace/ui/workspace-tabs';
import { StudentApplicationsView } from '@/features/applications/components/student-applications-view';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

// Workspace duyệt hồ sơ của cán bộ (đã tách logic ra hooks/lib/ui trong
// ./reviewer-workspace). Component này chỉ điều phối + render khung.
function ApplicationsContent() {
  const { canApprove: canApproveRbac } = useRbac();
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');

  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get('id') ?? searchParams.get('appId');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(() => idFromUrl);

  useEffect(() => {
    const id = searchParams.get('id') ?? searchParams.get('appId');
    if (id) {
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
  };

  const list = useWorkspaceList();
  const detail = useWorkspaceDetail(selectedAppId);
  const scoring = useWorkspaceScoring({
    canApprove,
    detail: detail.detail,
    onCloseDetail: handleCloseDetail,
    selectedAppId,
  });

  useEffect(() => {
    scoring.setIsAdjusting(false);
    detail.setReviewerWorkspaceTab('CRITERIA');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAppId]);

  const handleCriterionStatusChange = (matchedAch: any, status: string) => {
    scoring.setLocalReviewStatuses((prev) => ({
      ...prev,
      [matchedAch.sourceAchievementId]: status,
    }));
    if (status !== 'NEEDS_SUPPLEMENT' && detail.detail) {
      scoring.reviewAchievementMutation.mutate({
        appId: detail.detail.id,
        achId: matchedAch.sourceAchievementId,
        status,
        comment: scoring.localComments[matchedAch.sourceAchievementId],
      });
    }
  };

  const handleSaveSupplement = (matchedAch: any) => {
    if (!detail.detail) {
      return;
    }
    scoring.reviewAchievementMutation.mutate({
      appId: detail.detail.id,
      achId: matchedAch.sourceAchievementId,
      status: 'NEEDS_SUPPLEMENT',
      comment: scoring.localComments[matchedAch.sourceAchievementId],
    });
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <PageHeader
            icon={FileUser}
            title={<span id="applications-title">Danh sách hồ sơ ứng tuyển</span>}
            subtitle="Thẩm định, đối soát và đánh giá hồ sơ sinh viên đăng ký chương trình KSTN"
          />

          <WorkspaceFilters
            cycleFilter={list.cycleFilter}
            filteredCycles={list.filteredCycles}
            onCycleChange={list.setCycleFilter}
            onProgramChange={list.handleProgramFilterChange}
            onSearchChange={list.setSearchQuery}
            onStatusChange={list.setStatusFilter}
            programFilter={list.programFilter}
            programs={list.programs}
            searchQuery={list.searchQuery}
            statusFilter={list.statusFilter}
          />

          <WorkspaceTable
            appSortColumn={list.appSortColumn}
            appSortDirection={list.appSortDirection}
            filteredApps={list.filteredApps}
            isFetchingNextPage={list.workspaceAppsQuery.isFetchingNextPage}
            isPending={list.isPending}
            onFetchNextPage={() => void list.workspaceAppsQuery.fetchNextPage()}
            onSelectApp={setSelectedAppId}
            onSort={list.handleAppSort}
            workspaceHasNextPage={list.workspaceHasNextPage}
            workspaceRemaining={list.workspaceRemaining}
            workspaceTotal={list.workspaceTotal}
          />
        </section>
      </div>

      {/* FULL-SCREEN EVALUATION & SCORING WORKSPACE */}
      {selectedAppId && (
        <div className="animate-in fade-in bg-bg fixed inset-0 z-50 flex flex-col text-slate-900 duration-150 select-none">
          <WorkspaceOverlayHeader
            canApprove={canApprove}
            detail={detail.detail}
            isAdjusting={scoring.isAdjusting}
            isEvaluated={scoring.isEvaluated}
            isReadOnly={scoring.isReadOnly}
            isSaving={scoring.updateAppStatusMutation.isPending}
            onAdjust={() => scoring.setIsAdjusting(true)}
            onCancelAdjust={() => scoring.setIsAdjusting(false)}
            onClose={handleCloseDetail}
            onSave={scoring.handleSaveEvaluation}
            totalScore={scoring.scoringDetails.totalScore}
          />

          {/* Workspace Body */}
          {detail.isPendingDetail ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Clock className="text-accent size-10 animate-spin" />
                <span className="text-sm font-semibold text-slate-600">
                  Đang tải hồ sơ và minh chứng sinh viên...
                </span>
              </div>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_380px]">
              {/* LEFT COLUMN: Criteria and Achievements OR Application & Study Plan */}
              <div className="flex scrollbar-thin flex-col overflow-y-auto">
                <WorkspaceTabs
                  criteriaCount={scoring.scoringDetails.items.length}
                  detail={detail.detail}
                  isExportingPdf={detail.isExportingPdf}
                  onExportPdf={() => void detail.handleExportReviewerPdf()}
                  onPreviewSavedPdf={(fileId, originalName) =>
                    void detail.handlePreviewSavedPdf(fileId, originalName)
                  }
                  onTabChange={detail.setReviewerWorkspaceTab}
                  tab={detail.reviewerWorkspaceTab}
                />

                {detail.reviewerWorkspaceTab === 'CRITERIA' ? (
                  <WorkspaceCriteriaList
                    achievementTypes={list.achievementTypes}
                    collapsedCards={scoring.collapsedCards}
                    detail={detail.detail}
                    isReadOnly={scoring.isReadOnly}
                    isSavingSupplement={scoring.reviewAchievementMutation.isPending}
                    items={scoring.scoringDetails.items}
                    localComments={scoring.localComments}
                    localReviewStatuses={scoring.localReviewStatuses}
                    manualScores={scoring.manualScores}
                    onAutoToggle={(criterionCode, checked) =>
                      scoring.setAutoScoring((prev) => ({ ...prev, [criterionCode]: checked }))
                    }
                    onCommentChange={(sourceAchievementId, value) =>
                      scoring.setLocalComments((prev) => ({
                        ...prev,
                        [sourceAchievementId]: value,
                      }))
                    }
                    onManualScore={(criterionCode, value) =>
                      scoring.setManualScores((prev) => ({ ...prev, [criterionCode]: value }))
                    }
                    onPreviewFile={(file) =>
                      detail.setPreviewFile({
                        fileId: file.fileId,
                        originalName: file.originalName,
                        url: `/api/achievements/files/${file.fileId}`,
                      })
                    }
                    onSaveSupplement={handleSaveSupplement}
                    onStatusChange={handleCriterionStatusChange}
                    onToggleCollapse={scoring.toggleCardCollapse}
                  />
                ) : (
                  <WorkspaceDocuments
                    cycleForReviewerPreview={detail.cycleForReviewerPreview}
                    detail={detail.detail}
                    mappedAchievements={detail.mappedAchievementsForReviewer}
                    selections={detail.selectionsForReviewer}
                  />
                )}
              </div>

              {/* RIGHT COLUMN: Application Summary */}
              <WorkspaceSummary
                appStatus={scoring.appStatus}
                canApprove={canApprove}
                detail={detail.detail}
                evaluationAnalysis={scoring.evaluationAnalysis}
                isAdjusting={scoring.isAdjusting}
                isEvaluated={scoring.isEvaluated}
                isReadOnly={scoring.isReadOnly}
                isSaving={scoring.updateAppStatusMutation.isPending}
                items={scoring.scoringDetails.items}
                onAdjust={() => scoring.setIsAdjusting(true)}
                onAppStatusChange={scoring.setAppStatus}
                onCancelAdjust={() => scoring.setIsAdjusting(false)}
                onSave={scoring.handleSaveEvaluation}
                totalScore={scoring.scoringDetails.totalScore}
              />
            </div>
          )}

          <WorkspaceLightbox
            cycleForReviewerPreview={detail.cycleForReviewerPreview}
            detail={detail.detail}
            mappedAchievements={detail.mappedAchievementsForReviewer}
            onClosePreview={() => detail.setPreviewFile(null)}
            previewFile={detail.previewFile}
            selections={detail.selectionsForReviewer}
          />
        </div>
      )}
    </main>
  );
}

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentApplicationsView /> : <ApplicationsContent />)}
    </DashboardSession>
  );
}
