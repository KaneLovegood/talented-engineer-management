'use client';

import { useQuery } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { ListSkeleton } from '@/components/ui/skeleton';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { myClassQueryOptions } from '@/features/programs/hooks/programs.queries';

import { StudentDashboardBanners } from './student-dashboard-banners';
import { StudentDashboardTable } from './student-dashboard-table';

export function StudentDashboardContent() {
  const { user, canCreate, canRead } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const canDeclareAchievement = canRead('ACHIEVEMENT') && canCreate('ACHIEVEMENT');

  const cyclesQuery = useQuery(admissionCyclesQueryOptions());
  const applicationsQuery = useQuery(myApplicationsQueryOptions());
  const myClassQuery = useQuery(myClassQueryOptions(isStudent));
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

  const isPending = cyclesQuery.isPending || applicationsQuery.isPending;
  const hasError = cyclesQuery.isError || applicationsQuery.isError;

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Error Alert */}
        {hasError && (
          <DismissibleNotice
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
                void myClassQuery.refetch();
              }}
            >
              Thử lại
            </Button>
          </DismissibleNotice>
        )}

        {/* 1. Unified Student Header, Real-time Academic Status & Shortcuts */}
        <StudentDashboardBanners
          activeCycles={cycles}
          applications={applications}
          canDeclareAchievement={canDeclareAchievement}
          myClassInfo={myClassQuery.data}
          user={user}
        />

        {/* 2. Main Data Table */}
        {isPending ? (
          <div className="border-line bg-surface rounded-2xl border p-6">
            <ListSkeleton count={4} label="Đang tải dữ liệu xét tuyển..." />
          </div>
        ) : (
          <StudentDashboardTable applications={applications} cyclesById={cyclesById} now={now} />
        )}
      </div>
    </main>
  );
}
