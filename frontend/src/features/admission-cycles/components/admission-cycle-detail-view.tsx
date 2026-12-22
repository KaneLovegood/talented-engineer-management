'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { useAdmissionCycleDetail } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import {
  type CycleDetailStage,
  useCycleDetailStage,
} from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';
import { CycleDetailHeader } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-header';
import { CycleDetailHero } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-hero';
import { CycleDetailInfoSection } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-info-section';
import { CycleDetailModals } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-modals';
import { CycleDetailTabs } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-tabs';
import { CycleStatusSelector } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-status-selector';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleApplicationsSection } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-section';
import { cn } from '@/lib/utils';

const OVERVIEW_TAB_ID = 'cycle-detail-tab-overview';
const APPLICATIONS_TAB_ID = 'cycle-detail-tab-applications';
const OVERVIEW_PANEL_ID = 'cycle-detail-panel-overview';
const APPLICATIONS_PANEL_ID = 'cycle-detail-panel-applications';

interface AdmissionCycleDetailViewProps {
  initialEditMode?: boolean;
  initialStage?: CycleDetailStage;
}

// Màn hình chi tiết đợt xét duyệt với hai tab Thông tin đợt & Hồ sơ xét tuyển
export function AdmissionCycleDetailView({
  initialEditMode = false,
  initialStage = 'overview',
}: AdmissionCycleDetailViewProps = {}) {
  const vm = useAdmissionCycleDetail(initialEditMode);
  const { effectiveStage, hasVisitedApplications, overviewScrollRef, switchStage, tableScrollRef } =
    useCycleDetailStage(vm.cycleId, vm.isEditing, initialStage);
  const [requestedAppTab, setRequestedAppTab] = useState<{ tab: AppListTab; seq: number } | null>(
    null,
  );
  const [paginationHost, setPaginationHost] = useState<HTMLDivElement | null>(null);

  const handleOpenApplications = useCallback(
    (targetTab?: AppListTab) => {
      if (targetTab) {
        setRequestedAppTab((prev) => ({ seq: (prev?.seq ?? 0) + 1, tab: targetTab }));
      }
      switchStage('applications');
    },
    [switchStage],
  );

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (vm.cycleQuery.isLoading) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải thông tin đợt xét duyệt..." />
        </div>
      </DriveSheetMain>
    );
  }

  if (!vm.cycle) {
    return (
      <DriveSheetMain>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-10 text-center sm:px-6 lg:px-8">
          <AlertCircle className="mx-auto size-10 text-rose-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-neutral-100">
            Không tìm thấy đợt xét duyệt
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
            Đợt xét duyệt không tồn tại hoặc bạn không có quyền truy cập.
          </p>
          <div className="mt-5">
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/admission-cycles" />}
              variant="drive-outline"
              shape="pill"
              size="pill"
            >
              <ArrowLeft className="mr-1.5 size-4" />
              <span>Quay lại danh sách</span>
            </Button>
          </div>
        </div>
      </DriveSheetMain>
    );
  }

  const isApplicationsStage = effectiveStage === 'applications';

  return (
    <DriveSheetMain
      footer={isApplicationsStage ? <div ref={setPaginationHost} /> : undefined}
      scrollClassName={isApplicationsStage ? 'lg:[container-type:size]' : undefined}
    >
      <div ref={overviewScrollRef}>
        {/* Thanh điều hướng & thao tác cố định toàn chiều rộng sheet (đồng bộ ProgramDetailView) */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0">
          <CycleDetailHeader vm={vm} />
        </div>

        {/* Khung nội dung căn thẳng hàng với header (đồng bộ ProgramDetailView) */}
        <div
          className={cn(
            'mx-auto w-full max-w-[1440px] px-4 pt-3 pb-10 sm:px-6 sm:pt-4 lg:px-8',
            isApplicationsStage ? 'lg:pb-0' : 'lg:pb-12',
          )}
        >
          {!vm.isEditing && (
            <div className="flex flex-col gap-3">
              {/* Mobile title (BreadcrumbBack hides its nav below sm) */}
              <h1 className="truncate text-base font-bold text-slate-900 sm:hidden dark:text-neutral-100">
                {vm.cycle.name}
              </h1>
              <CycleDetailHero vm={vm} bannerOnly />
              <CycleDetailTabs
                activeStage={effectiveStage}
                onSelectStage={switchStage}
                applicationCount={vm.reliableApplicationCount}
                overviewTabId={OVERVIEW_TAB_ID}
                applicationsTabId={APPLICATIONS_TAB_ID}
                overviewPanelId={OVERVIEW_PANEL_ID}
                applicationsPanelId={APPLICATIONS_PANEL_ID}
                rightSlot={<CycleStatusSelector vm={vm} />}
              />
            </div>
          )}

          {/* Tab 1: Thông tin chi tiết đợt */}
          <section
            id={OVERVIEW_PANEL_ID}
            role="tabpanel"
            aria-labelledby={vm.isEditing ? undefined : OVERVIEW_TAB_ID}
            hidden={isApplicationsStage}
            className={cn(isApplicationsStage ? 'hidden' : vm.isEditing ? '' : 'pt-5')}
          >
            {vm.proposalStatus === 'REJECTED' && vm.proposalDetail?.proposal?.rectorNotes && (
              <DismissibleNotice
                role="alert"
                dismissKey={vm.proposalDetail.cycle.id}
                className="mb-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <div>
                  <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
                  <span>&quot;{vm.proposalDetail.proposal.rectorNotes}&quot;</span>
                </div>
              </DismissibleNotice>
            )}

            <CycleDetailInfoSection
              vm={vm}
              hideHeroHeader={!vm.isEditing}
              onOpenApplications={handleOpenApplications}
            />
          </section>

          {/* Tab 2: Bảng danh sách hồ sơ xét tuyển */}
          {!vm.isEditing && hasVisitedApplications && (
            <section
              id={APPLICATIONS_PANEL_ID}
              role="tabpanel"
              aria-labelledby={APPLICATIONS_TAB_ID}
              hidden={!isApplicationsStage}
              className={cn(!isApplicationsStage ? 'hidden' : 'pt-5')}
            >
              <CycleApplicationsSection
                key={vm.cycleId}
                cycle={vm.cycle}
                cycleId={vm.cycleId}
                hasApprovalPermission={vm.hasApprovalPermission}
                hasReadPermission={vm.hasReadPermission}
                hasUpdatePermission={vm.hasUpdatePermission}
                isFullViewport={false}
                paginationHost={paginationHost}
                program={vm.program}
                requestedAppTab={requestedAppTab}
                tableScrollRef={tableScrollRef}
              />
            </section>
          )}
        </div>

        <CycleDetailModals vm={vm} />
      </div>
    </DriveSheetMain>
  );
}
