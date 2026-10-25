'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Clock,
  FileCheck2,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Plus,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getReviewerApplicationStats } from '@/features/achievements/api/achievements.api';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getPrograms } from '@/features/programs/api/programs.api';
import type { ProgramSummary } from '@/features/programs/types/programs.types';

import { cardClassName, DonutChart, type Metric, MetricCard } from './staff-dashboard-metrics';

export function StaffDashboardContent() {
  const { canCreate } = useRbac();
  const canCreateCycle = canCreate('PROGRAM_CYCLE');

  // Real data queries
  const { data: programs = [], isLoading: isLoadingPrograms } = useQuery({
    queryKey: ['staff-dashboard-programs'],
    queryFn: getPrograms,
  });

  const { data: cycles = [], isLoading: isLoadingCycles } = useQuery({
    queryKey: ['staff-dashboard-cycles'],
    queryFn: () => listAdmissionCycles(),
  });

  // Thống kê nhẹ ở server (chỉ count/group trên DB, không tải full danh sách).
  const { data: appStats, isLoading: isLoadingApps } = useQuery({
    queryKey: ['staff-dashboard-application-stats'],
    queryFn: () => getReviewerApplicationStats(),
  });

  const isLoading = isLoadingPrograms || isLoadingCycles || isLoadingApps;

  // Calculate Real Metrics
  const activePrograms = programs.filter((p) => p.status === 'ACTIVE');
  const activeProgramsCount = activePrograms.length;
  const totalProgramsCount = programs.length;

  const openCycles = cycles.filter((c) => c.status === 'IN_PROGRESS');
  const openCyclesCount = openCycles.length;
  const totalCyclesCount = cycles.length;

  const byStatus = appStats?.byStatus ?? {};
  const totalApplicationsCount = appStats?.total ?? 0;

  const approvedCount = byStatus.APPROVED ?? 0;
  const confirmedCount =
    (byStatus.CLASS_ASSIGNED ?? 0) + (byStatus.CONTINUED ?? 0) + (byStatus.COMPLETED ?? 0);
  const unprocessedCount = byStatus.PENDING ?? 0;
  const needsSupplementCount = byStatus.NEEDS_SUPPLEMENT ?? 0;
  const rejectedCount = byStatus.REJECTED ?? 0;

  const pendingReviewCount = unprocessedCount + needsSupplementCount;

  interface ProgramProgressItem {
    id: string;
    name: string;
    code: string;
    facultyName: string;
    status: string;
    appCount: number;
    targetQuota: number;
    percent: number;
  }

  // Program progress mapping: gom số hồ sơ theo đợt (server đếm) rồi map
  // đợt -> chương trình qua danh sách cycles đã tải (không tải full hồ sơ).
  const programProgress = useMemo<ProgramProgressItem[]>(() => {
    const countByCycle = new Map<string, number>(
      (appStats?.byCycle ?? []).map((entry) => [entry.cycleId, entry.count]),
    );
    const programIdByCycle = new Map<string, string>(
      (cycles as Array<{ id: string; programId?: string }>).map((c) => [c.id, c.programId ?? '']),
    );
    const countByProgram = new Map<string, number>();
    for (const [cycleId, count] of countByCycle) {
      const programId = programIdByCycle.get(cycleId);
      if (!programId) {
        continue;
      }
      countByProgram.set(programId, (countByProgram.get(programId) ?? 0) + count);
    }
    return (programs as ProgramSummary[]).map((p) => {
      const appCount = countByProgram.get(p.id) ?? 0;
      const targetQuota = p.totalClassCapacity ?? 0;
      const percent =
        targetQuota > 0 ? Math.min(100, Math.round((appCount / targetQuota) * 100)) : 0;
      return {
        id: p.id,
        name: p.name,
        code: p.code,
        facultyName: p.facultyName,
        status: p.status,
        appCount,
        targetQuota,
        percent,
      };
    });
  }, [programs, cycles, appStats]);

  const metrics: Metric[] = [
    {
      label: 'Chương trình đang hoạt động',
      value: String(activeProgramsCount),
      subtitle: `${totalProgramsCount} chương trình tổng số`,
      icon: GraduationCap,
      iconClassName: 'bg-blue-100 text-accent',
      valueClassName: 'text-accent',
    },
    {
      label: 'Đợt tuyển sinh đang mở',
      value: String(openCyclesCount),
      subtitle: `${totalCyclesCount} đợt tuyển sinh đã tạo`,
      icon: Megaphone,
      iconClassName: 'bg-emerald-100 text-emerald-800',
      valueClassName: 'text-emerald-800',
    },
    {
      label: 'Tổng hồ sơ đã nhận',
      value: String(totalApplicationsCount),
      subtitle: `${approvedCount} hồ sơ đạt yêu cầu`,
      icon: UsersRound,
      iconClassName: 'bg-purple-100 text-purple-800',
      valueClassName: 'text-purple-800',
    },
    {
      label: 'Hồ sơ chờ thẩm định',
      value: String(pendingReviewCount),
      subtitle: pendingReviewCount > 0 ? 'Cần thẩm định & phê duyệt' : 'Đã hoàn tất thẩm định',
      icon: Clock,
      iconClassName: 'bg-amber-100 text-amber-800',
      valueClassName: 'text-amber-800',
    },
  ];

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="dashboard-title" className="space-y-8">
          {/* Top Title & Actions Bar */}
          <PageHeader
            icon={LayoutDashboard}
            title="Tổng quan hệ thống"
            subtitle="Theo dõi dữ liệu thực tế chương trình KSTN, đợt xét tuyển và tiến độ hồ sơ sinh viên"
            actions={
              <>
                <Link href="/dashboard/applications">
                  <Button className="bg-accent hover:bg-accent-strong h-8 gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs">
                    <FileCheck2 className="size-3.5" />
                    <span>Thẩm định hồ sơ</span>
                    {pendingReviewCount > 0 && (
                      <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">
                        {pendingReviewCount}
                      </span>
                    )}
                  </Button>
                </Link>
                {canCreateCycle && (
                  <Link href="/dashboard/cycles">
                    <Button
                      variant="outline"
                      className="h-8 gap-1.5 rounded-lg border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                    >
                      <Plus className="size-3.5" />
                      <span>Đợt xét tuyển</span>
                    </Button>
                  </Link>
                )}
              </>
            }
          />

          {/* Metric Cards Grid */}
          <section
            aria-label="Chỉ số tổng quan"
            className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            {isLoading
              ? Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className={`${cardClassName} p-5`}>
                    <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                    <div className="mt-3 h-8 w-16 animate-pulse rounded bg-slate-300" />
                    <div className="mt-2 h-3 w-36 animate-pulse rounded bg-slate-200" />
                  </div>
                ))
              : metrics.map((metric) => <MetricCard key={metric.label} metric={metric} />)}
          </section>

          {/* Details Section: Donut Chart & Program Progress */}
          <section aria-label="Báo cáo chi tiết" className="grid gap-6 xl:grid-cols-12">
            {/* Left: Progress Donut Chart */}
            <div className="space-y-6 xl:col-span-5">
              <article className={`${cardClassName} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg leading-6 font-semibold text-slate-900">
                      Tiến độ xét duyệt
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tỷ lệ xử lý trên tổng số hồ sơ đã nộp
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {totalApplicationsCount} hồ sơ
                  </span>
                </div>

                <div className="mt-6 flex justify-center">
                  <DonutChart
                    approved={approvedCount}
                    confirmed={confirmedCount}
                    unprocessed={unprocessedCount}
                    needsSupplement={needsSupplementCount}
                    rejected={rejectedCount}
                    total={totalApplicationsCount}
                  />
                </div>

                <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="bg-ok size-2.5 rounded-full" />
                      Đã duyệt đạt
                    </span>
                    <span className="font-semibold text-slate-900">{approvedCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="text-accent size-2.5 rounded-full" />
                      Đã xác nhận
                    </span>
                    <span className="font-semibold text-slate-900">{confirmedCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="bg-warn size-2.5 rounded-full" />
                      Cần bổ sung minh chứng
                    </span>
                    <span className="font-semibold text-slate-900">
                      {needsSupplementCount} hồ sơ
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="bg-fg-subtle size-2.5 rounded-full" />
                      Chờ tiếp nhận xử lý
                    </span>
                    <span className="font-semibold text-slate-900">{unprocessedCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="bg-danger size-2.5 rounded-full" />
                      Không đạt
                    </span>
                    <span className="font-semibold text-slate-900">{rejectedCount} hồ sơ</span>
                  </div>
                </div>
              </article>
            </div>

            {/* Right: Progress by Program */}
            <div className="space-y-6 xl:col-span-7">
              <article className={`${cardClassName} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg leading-6 font-semibold text-slate-900">
                      Tiến độ theo chương trình đào tạo
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Số lượng hồ sơ tiếp nhận theo chỉ tiêu từng chương trình KSTN
                    </p>
                  </div>
                  <BarChart3 className="size-5 text-slate-400" aria-hidden="true" />
                </div>

                <div className="mt-6 space-y-4">
                  {isLoadingPrograms ? (
                    <div className="space-y-3">
                      <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
                      <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
                      <div className="h-10 animate-pulse rounded-xl bg-slate-100" />
                    </div>
                  ) : programProgress.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                      <GraduationCap className="mx-auto mb-2 size-8 text-slate-400" />
                      <p className="text-sm font-semibold text-slate-700">
                        Chưa có chương trình đào tạo nào
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Hãy thiết lập chương trình KSTN để bắt đầu theo dõi tiến độ tuyển sinh.
                      </p>
                    </div>
                  ) : (
                    programProgress.map((program: ProgramProgressItem) => (
                      <div
                        key={program.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition-colors hover:bg-slate-50"
                      >
                        <div className="flex items-start justify-between gap-3 text-sm">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900">{program.name}</span>
                              <span className="py-0.2 rounded bg-blue-100 px-1.5 text-[10px] font-bold text-blue-800 uppercase">
                                {program.code}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500">{program.facultyName}</span>
                          </div>
                          <span className="text-right text-xs font-semibold text-slate-700">
                            {program.appCount}/{program.targetQuota} hồ sơ
                            <span className="ml-1 text-[11px] font-normal text-slate-400">
                              ({program.percent}%)
                            </span>
                          </span>
                        </div>
                        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="bg-accent h-full rounded-full transition-all duration-500"
                            style={{ width: `${program.percent}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </article>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}
