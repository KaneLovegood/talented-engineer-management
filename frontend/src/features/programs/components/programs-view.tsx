'use client';

import { useEffect } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { cn } from '@/lib/utils';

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

  const showPagination =
    !(vm.isLoading && vm.programs.length === 0) && vm.programs.length > 0 && vm.totalCount > 0;

  return (
    <main
      className={cn(
        'bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="shrink-0">
          {/* Thanh bộ lọc & nút thao tác cùng hàng để tổng thể trang gọn và nhích lên trên */}
          <ProgramsFilterCard
            vm={vm}
            actions={
              <ProgramsPageHeader
                canCreateProgram={vm.canCreateProgram}
                onViewModeChange={vm.setViewMode}
                viewMode={vm.viewMode}
              />
            }
          />
        </div>

        {/* Thông báo lỗi nếu có */}
        {vm.error && (
          <DismissibleNotice
            role="alert"
            className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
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
          </DismissibleNotice>
        )}

        {/* Danh sách chương trình liền mạch */}
        <ProgramsTable vm={vm} />
      </div>

      {showPagination && (
        <PinnedPaginationFooter
          page={vm.page}
          totalPages={vm.totalPages}
          totalItems={vm.totalCount}
          onPageChange={vm.setPage}
          pageSize={vm.visiblePageSize}
          pageSizeOptions={vm.totalCount > 5 ? [5, 10] : [5]}
          onPageSizeChange={vm.handlePageSizeChange}
          disabled={vm.isFetching}
          itemLabel="chương trình"
        />
      )}
    </main>
  );
}
