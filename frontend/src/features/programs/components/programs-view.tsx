'use client';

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

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-white pt-18 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-20 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        {/* Header liền mạch chuẩn Google Drive */}
        <ProgramsPageHeader
          canCreateProgram={vm.canCreateProgram}
          onViewModeChange={vm.setViewMode}
          totalPrograms={vm.programs.length}
          viewMode={vm.viewMode}
        />

        {/* Thanh bộ lọc liền mạch trực tiếp trên canvas */}
        <ProgramsFilterCard vm={vm} />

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
