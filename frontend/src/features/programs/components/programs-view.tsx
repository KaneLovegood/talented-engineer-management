'use client';

import { useEffect } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';

import {
  ProgramsFilterCard,
  ProgramsPageHeader,
  ProgramsTable,
  useProgramsView,
} from './programs-view/index';

export function ProgramsView() {
  const vm = useProgramsView();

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
    <main className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-white pt-18 pb-4 text-slate-900 transition-[padding-left] duration-200 sm:pt-20 sm:pb-6 lg:pb-6 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="shrink-0 space-y-4">
          {/* Header liền mạch chuẩn Google Drive */}
          <ProgramsPageHeader
            canCreateProgram={vm.canCreateProgram}
            onViewModeChange={vm.setViewMode}
            viewMode={vm.viewMode}
          />

          {/* Thanh bộ lọc liền mạch trực tiếp trên canvas */}
          <ProgramsFilterCard vm={vm} />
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
              onClick={() => void vm.programsQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* Danh sách chương trình liền mạch */}
        <ProgramsTable vm={vm} />
      </div>
    </main>
  );
}
