'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen, CircleAlert, FileDown, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { ListSkeleton } from '@/components/ui/skeleton';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { cn } from '@/lib/utils';

import {
  applicationNextAction,
  isOpenCycle,
  latestApplicationsByCycle,
} from '../lib/student-dashboard';
import { StudentDashboardBanners } from './student-dashboard-banners';
import { StudentDashboardTable } from './student-dashboard-table';

export function StudentDashboardContent() {
  const { user } = useRbac();
  const cyclesQuery = useQuery(admissionCyclesQueryOptions());
  const applicationsQuery = useQuery(myApplicationsQueryOptions());
  const [now] = useState(() => Date.now());

  const cycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const applications = useMemo(
    () => (applicationsQuery.data ?? []).filter((application) => application.id),
    [applicationsQuery.data],
  );

  const cyclesById = useMemo(
    () => new Map(cycles.map((cycle) => [cycle.id.toLowerCase(), cycle])),
    [cycles],
  );

  const latest = useMemo(() => latestApplicationsByCycle(applications), [applications]);

  const openCycles = useMemo(
    () =>
      cycles
        .filter((cycle) => isOpenCycle(cycle, now))
        .sort((a, b) => Date.parse(a.applicationEndAt) - Date.parse(b.applicationEndAt)),
    [cycles, now],
  );

  const isPending = cyclesQuery.isPending || applicationsQuery.isPending;
  const hasError = cyclesQuery.isError || applicationsQuery.isError;
  const actionsEnabled = !isPending && !hasError;

  const actionable = useMemo(() => {
    if (!actionsEnabled) {
      return [];
    }
    return [...latest.values()]
      .flatMap((application) => {
        const cycle = cyclesById.get(application.cycleId.toLowerCase());
        const action = applicationNextAction(application, cycle, true, now);
        return action && cycle ? [{ application, cycle, action }] : [];
      })
      .sort(
        (a, b) =>
          a.action.priority - b.action.priority ||
          Date.parse(a.cycle.applicationEndAt) - Date.parse(b.cycle.applicationEndAt),
      );
  }, [actionsEnabled, latest, cyclesById, now]);

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Header with Title and Quick Action Buttons */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            icon={LayoutDashboard}
            title="Kết quả & Tiến độ xét tuyển"
            subtitle={`Chào ${user?.name ?? 'bạn'}, theo dõi tình trạng học tập và hồ sơ xét tuyển KSTN.`}
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/achievements"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'h-9 gap-1.5 px-3.5 text-xs font-medium',
              )}
            >
              <BookOpen aria-hidden="true" className="size-4" />
              Khai báo minh chứng
            </Link>
            <Link
              href="/dashboard/cycles"
              className={cn(
                buttonVariants({ variant: 'navy', size: 'sm' }),
                'h-9 gap-1.5 px-4 text-xs font-semibold shadow-xs',
              )}
            >
              <FileDown aria-hidden="true" className="size-4" />
              Khám phá đợt xét tuyển
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Error Alert */}
        {hasError && (
          <div
            role="alert"
            className="border-danger/20 bg-danger-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
          >
            <p className="text-danger flex items-center gap-2 text-sm">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              Chưa thể tải đầy đủ dữ liệu tổng quan. Vui lòng thử lại.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={cyclesQuery.isFetching || applicationsQuery.isFetching}
              onClick={() => {
                void cyclesQuery.refetch();
                void applicationsQuery.refetch();
              }}
            >
              Thử lại
            </Button>
          </div>
        )}

        {/* 1. Feature Banners (KSTN program & Study plan shortcuts) moved to the top */}
        <StudentDashboardBanners />

        {/* 2. Main Data Table with Segmented Tabs */}
        {isPending ? (
          <div className="border-line bg-surface rounded-2xl border p-6">
            <ListSkeleton count={4} label="Đang tải dữ liệu xét tuyển..." />
          </div>
        ) : (
          <StudentDashboardTable
            applications={applications}
            openCycles={openCycles}
            cyclesById={cyclesById}
            latest={latest}
            actionable={actionable}
            now={now}
          />
        )}
      </div>
    </main>
  );
}
