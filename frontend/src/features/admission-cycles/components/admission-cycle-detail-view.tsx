'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { useAdmissionCycleDetail } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { useCycleDetailStage } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';
import { CycleDetailHeader } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-header';
import { CycleDetailInfoSection } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-info-section';
import { CycleDetailModals } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-modals';
import { CycleStagePageDots } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-stage-bars';
import { CycleApplicationsSection } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-section';
import { cn } from '@/lib/utils';

interface AdmissionCycleDetailViewProps {
  initialEditMode?: boolean;
}

// Màn hình chi tiết đợt xét duyệt dạng 2 trang trượt dọc (lấy cảm hứng Control Center iOS)
export function AdmissionCycleDetailView({
  initialEditMode = false,
}: AdmissionCycleDetailViewProps = {}) {
  const vm = useAdmissionCycleDetail(initialEditMode);
  const { effectiveStage, overviewScrollRef, stageRootRef, switchStage, tableScrollRef } =
    useCycleDetailStage(vm.cycleId, vm.isEditing);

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
    <DriveSheetMain scrollClassName="lg:flex lg:flex-col lg:overflow-hidden! lg:p-0!">
      <div
        ref={stageRootRef}
        className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:flex lg:h-full lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden lg:px-0"
      >
        <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-hidden">
          {/* Trang 1: Thông tin chi tiết đợt (vừa khít khung nhìn chính) */}
          <section
            ref={overviewScrollRef}
            aria-label="Thông tin chi tiết đợt xét duyệt"
            aria-hidden={isApplicationsStage}
            inert={isApplicationsStage ? true : undefined}
            className={cn(
              'transition-[top,opacity] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              'lg:no-scrollbar lg:absolute lg:inset-x-0 lg:h-full lg:overflow-y-auto lg:px-8 lg:pt-5 lg:pb-6',
              isApplicationsStage
                ? 'pointer-events-none hidden opacity-0 lg:-top-full lg:block'
                : 'pointer-events-auto block opacity-100 lg:top-0',
            )}
          >
            <div className="lg:flex lg:min-h-full lg:flex-col">
              <CycleDetailHeader vm={vm} />

              {vm.proposalStatus === 'REJECTED' && vm.proposalDetail?.proposal?.rectorNotes && (
                <div className="mt-3 flex shrink-0 items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <div>
                    <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
                    <span>&quot;{vm.proposalDetail.proposal.rectorNotes}&quot;</span>
                  </div>
                </div>
              )}

              <div className="mt-3 lg:flex lg:flex-1 lg:flex-col">
                <CycleDetailInfoSection vm={vm} />
              </div>
            </div>
          </section>

          {/* Trang 2: Bảng danh sách hồ sơ xét tuyển toàn khung nhìn */}
          {!vm.isEditing && (
            <section
              aria-label="Danh sách hồ sơ xét tuyển"
              aria-hidden={!isApplicationsStage}
              inert={!isApplicationsStage ? true : undefined}
              className={cn(
                'transition-[top,opacity] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
                'lg:absolute lg:inset-x-0 lg:flex lg:h-full lg:flex-col lg:px-8 lg:pt-5 lg:pb-6',
                isApplicationsStage
                  ? 'pointer-events-auto flex flex-col opacity-100 lg:top-0'
                  : 'pointer-events-none hidden opacity-0 lg:top-full lg:flex',
              )}
            >
              <CycleDetailHeader
                vm={vm}
                stage="applications"
                onBackToOverview={() => switchStage('overview')}
              />

              <div className="mt-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
                <CycleApplicationsSection
                  cycle={vm.cycle}
                  cycleId={vm.cycleId}
                  hasApprovalPermission={vm.hasApprovalPermission}
                  hasReadPermission={vm.hasReadPermission}
                  hasUpdatePermission={vm.hasUpdatePermission}
                  isFullViewport
                  tableScrollRef={tableScrollRef}
                />
              </div>
            </section>
          )}
        </div>

        {!vm.isEditing && (
          <CycleStagePageDots activeStage={effectiveStage} onSelectStage={switchStage} />
        )}

        <CycleDetailModals vm={vm} />
      </div>
    </DriveSheetMain>
  );
}
