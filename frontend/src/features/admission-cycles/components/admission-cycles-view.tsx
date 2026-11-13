'use client';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';

import {
  AdmissionCyclesFilterCard,
  AdmissionCyclesPageHeader,
  AdmissionCyclesTable,
  useAdmissionCyclesView,
} from './admission-cycles-view/index';

export function AdmissionCyclesView() {
  const vm = useAdmissionCyclesView();

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-white pt-18 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width) dark:bg-neutral-950 dark:text-neutral-100">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        {/* Header liền mạch chuẩn Google Drive */}
        <AdmissionCyclesPageHeader
          canCreateCycle={vm.canCreatePermission}
          onViewModeChange={vm.setViewMode}
          totalCycles={vm.totalCount}
          viewMode={vm.viewMode}
        />

        {/* Thanh bộ lọc liền mạch trực tiếp trên canvas */}
        <AdmissionCyclesFilterCard vm={vm} />

        {/* Thông báo lỗi nếu có */}
        {vm.error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex items-center justify-between rounded-2xl border p-4 text-sm"
          >
            <span>{vm.error}</span>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => void vm.cyclesQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* Danh sách đợt xét tuyển chuẩn Google Drive */}
        <AdmissionCyclesTable vm={vm} />
      </div>
    </main>
  );
}
