'use client';

import { AlertTriangle, GraduationCap, Plus } from 'lucide-react';
import Link from 'next/link';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/skeleton';

import { useProgramsView } from './programs-view/hooks/use-programs-view';
import { programTabs } from './programs-view/lib/programs-view-constants';
import { ProgramsEmptyState } from './programs-view/ui/programs-empty-state';
import { ProgramsFilterCard } from './programs-view/ui/programs-filter-card';
import { ProgramsTable } from './programs-view/ui/programs-table';

export function ProgramsView() {
  const vm = useProgramsView();
  const {
    canCreateProgram,
    error,
    hasReadPermission,
    isLoading,
    programs,
    programsQuery,
    setFilters,
    setPage,
    tab,
  } = vm;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={GraduationCap}
          title="Chương trình KSTN"
          subtitle="Quản lý danh sách và cấu hình các chương trình Kỹ sư Tài năng"
          actions={
            canCreateProgram ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/programs/new" />}
                title="Thêm chương trình"
                aria-label="Thêm chương trình"
                className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
              >
                <Plus className="size-3.5" />
                <span>Thêm chương trình</span>
              </Button>
            ) : null
          }
        />

        {/* Top Navigation Tabs by program status */}
        <div
          className="border-line-strong flex overflow-x-auto border-b"
          aria-label="Danh sách chương trình"
          role="tablist"
        >
          {programTabs.map((programTab) => {
            const Icon = programTab.icon;
            const isSelected = tab === programTab.key;
            return (
              <button
                key={programTab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setPage(1);
                  void setFilters({ tab: programTab.key });
                }}
                className={`flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium whitespace-nowrap transition ${
                  isSelected
                    ? 'border-accent text-accent font-semibold'
                    : 'text-fg-subtle hover:text-fg border-transparent'
                }`}
              >
                <Icon className="size-4" aria-hidden="true" />
                {programTab.label}
              </button>
            );
          })}
        </div>

        {/* Filter Card */}
        <ProgramsFilterCard vm={vm} />

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger-soft text-danger flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex gap-2">
              <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void programsQuery.refetch()}
              className="border-danger/40 h-9 bg-white"
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* Program Table View (Minimalist Design) */}
        {isLoading && <TableSkeleton rows={5} label="Đang tải danh sách chương trình..." />}

        {!isLoading && programs.length > 0 && <ProgramsTable vm={vm} />}

        {/* Empty State */}
        {!isLoading && programs.length === 0 && <ProgramsEmptyState vm={vm} />}
      </div>
    </main>
  );
}
