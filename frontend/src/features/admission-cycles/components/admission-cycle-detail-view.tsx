'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { useAdmissionCycleDetail } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleDetailHeader } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-header';
import { CycleDetailInfoSection } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-info-section';
import { CycleDetailModals } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-modals';
import { CycleApplicationsSection } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-section';
import { ScrollDownHint } from '@/features/programs/components/program-detail/ui/scroll-down-hint';

interface AdmissionCycleDetailViewProps {
  initialEditMode?: boolean;
}

// Màn hình chi tiết đợt xét duyệt (gộp Thông tin đợt ở trên + Danh sách hồ sơ ở dưới, chuẩn Google Drive M3)
export function AdmissionCycleDetailView({
  initialEditMode = false,
}: AdmissionCycleDetailViewProps = {}) {
  const vm = useAdmissionCycleDetail(initialEditMode);

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (vm.cycleQuery.isLoading) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 lg:px-8">
          <DetailSkeleton label="Đang tải thông tin đợt xét duyệt..." />
        </div>
      </main>
    );
  }

  if (!vm.cycle) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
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
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <CycleDetailHeader vm={vm} />

        {/* Banner chỉ đạo điều chỉnh của BGH khi bị từ chối */}
        {vm.proposalStatus === 'REJECTED' && vm.proposalDetail?.proposal?.rectorNotes && (
          <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
              <span>&quot;{vm.proposalDetail.proposal.rectorNotes}&quot;</span>
            </div>
          </div>
        )}

        {/* Bố cục xếp dọc từ trên xuống dưới tương tự Chi tiết chương trình */}
        <div className="mt-6 flex flex-col gap-8">
          <CycleDetailInfoSection vm={vm} />

          {!vm.isEditing && (
            <CycleApplicationsSection
              cycle={vm.cycle}
              cycleId={vm.cycleId}
              hasApprovalPermission={vm.hasApprovalPermission}
              hasReadPermission={vm.hasReadPermission}
              hasUpdatePermission={vm.hasUpdatePermission}
            />
          )}
        </div>

        {!vm.isEditing && (
          <ScrollDownHint isEditing={vm.isEditing} targetId="cycle-applications-section" />
        )}

        <CycleDetailModals vm={vm} />
      </div>
    </main>
  );
}
