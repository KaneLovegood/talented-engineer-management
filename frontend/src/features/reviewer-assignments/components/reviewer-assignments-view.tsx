'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, ClipboardCheck, Clock, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { getReviewerApplicationStats } from '@/features/achievements/api/reviewer-applications.api';
import { useWorkspaceList } from '@/features/applications/components/reviewer-workspace/hooks/use-workspace-list';
import { WorkspaceFilters } from '@/features/applications/components/reviewer-workspace/ui/workspace-filters';
import { WorkspaceTable } from '@/features/applications/components/reviewer-workspace/ui/workspace-table';

function ReviewerStatCard({
  icon: Icon,
  label,
  toneClassName,
  value,
}: {
  icon: LucideIcon;
  label: string;
  toneClassName: string;
  value: number;
}) {
  return (
    <div className="border-line-strong/40 flex items-center gap-3.5 rounded-2xl border bg-white p-4 shadow-xs">
      <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${toneClassName}`}>
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">{value}</p>
      </div>
    </div>
  );
}

export function ReviewerAssignmentsView() {
  const router = useRouter();
  const list = useWorkspaceList();

  const statsFilter = {
    cycleId: list.cycleFilter === 'ALL' ? undefined : list.cycleFilter,
    programId: list.programFilter === 'ALL' ? undefined : list.programFilter,
  };

  const statsQuery = useQuery({
    queryKey: ['reviewer', 'applications', 'stats', statsFilter],
    queryFn: () => getReviewerApplicationStats(statsFilter),
  });

  const stats = statsQuery.data;
  const totalCount = stats?.total ?? list.workspaceTotal;
  const pendingCount = stats?.byStatus?.PENDING ?? 0;
  const supplementCount = stats?.byStatus?.NEEDS_SUPPLEMENT ?? 0;
  const evaluatedCount =
    (stats?.byStatus?.APPROVED ?? 0) +
    (stats?.byStatus?.REJECTED ?? 0) +
    (stats?.byStatus?.CLASS_ASSIGNED ?? 0) +
    (stats?.byStatus?.CONTINUED ?? 0) +
    (stats?.byStatus?.COMPLETED ?? 0);

  const handleOpenApplication = (applicationId: string) => {
    const target = list.filteredApps.find((item: { id: string }) => item.id === applicationId);
    if (target?.cycleId) {
      router.push(
        `/dashboard/admission-cycles/${encodeURIComponent(target.cycleId)}/applications/${encodeURIComponent(applicationId)}`,
      );
      return;
    }
    router.push(`/dashboard/applications?applicationId=${encodeURIComponent(applicationId)}`);
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-16 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 sm:px-6 lg:px-8">
        <PageHeader
          icon={ClipboardCheck}
          title="Thẩm định hồ sơ xét tuyển"
          subtitle="Theo dõi tiến độ chấm điểm, rà soát minh chứng và điều hướng trực tiếp đến từng hồ sơ sinh viên trong phạm vi phụ trách."
        />

        <section
          aria-label="Thống kê tiến độ thẩm định"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <ReviewerStatCard
            icon={ClipboardCheck}
            label="Tổng hồ sơ trong phạm vi"
            toneClassName="bg-blue-50 text-blue-700"
            value={totalCount}
          />
          <ReviewerStatCard
            icon={Clock}
            label="Chờ thẩm định"
            toneClassName="bg-amber-50 text-amber-700"
            value={pendingCount}
          />
          <ReviewerStatCard
            icon={AlertCircle}
            label="Cần bổ sung minh chứng"
            toneClassName="bg-orange-50 text-orange-700"
            value={supplementCount}
          />
          <ReviewerStatCard
            icon={CheckCircle2}
            label="Đã chấm & xét duyệt"
            toneClassName="bg-emerald-50 text-emerald-700"
            value={evaluatedCount}
          />
        </section>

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
          onSelectApp={handleOpenApplication}
          onSort={list.handleAppSort}
          workspaceHasNextPage={list.workspaceHasNextPage}
          workspaceRemaining={list.workspaceRemaining}
          workspaceTotal={list.workspaceTotal}
        />
      </div>
    </main>
  );
}
