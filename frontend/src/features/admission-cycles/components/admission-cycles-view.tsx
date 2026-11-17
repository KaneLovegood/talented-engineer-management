'use client';

import { useEffect } from 'react';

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

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 pb-4 transition-[padding-left] duration-200 sm:pt-20 sm:pb-6 lg:pb-6 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="shrink-0">
          {/* Thanh bộ lọc & nút thao tác cùng hàng để tổng thể trang gọn và nhích lên trên */}
          <AdmissionCyclesFilterCard
            vm={vm}
            actions={
              <AdmissionCyclesPageHeader
                canCreateCycle={vm.canCreatePermission}
                onViewModeChange={vm.setViewMode}
                viewMode={vm.viewMode}
              />
            }
          />
        </div>

        {/* Thông báo lỗi nếu có */}
        {vm.error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between rounded-2xl border p-4 text-sm"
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
