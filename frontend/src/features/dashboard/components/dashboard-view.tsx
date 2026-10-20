'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import {
  getAdmissionCycles,
  getMyApplications,
  getReviewerApplicationStats,
} from '@/features/achievements/api/achievements.api';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getPrograms } from '@/features/programs/api/programs.api';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { formatDate } from '@/lib/utils';

interface Metric {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: string;
  valueClassName: string;
  subtitle?: string;
}

const cardClassName =
  'rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all hover:shadow-sm';

const studentStatusDisplay: Record<string, { label: string; className: string }> = {
  PENDING: {
    label: 'Chờ duyệt',
    className: 'bg-accent-soft text-accent border border-accent-line',
  },
  NEEDS_SUPPLEMENT: {
    label: 'Cần bổ sung',
    className: 'bg-warn-soft text-warn border bg-warn-soft',
  },
  APPROVED: {
    label: 'Đã duyệt',
    className: 'bg-ok-soft text-ok border bg-ok-soft',
  },
  REJECTED: {
    label: 'Bị từ chối',
    className: 'bg-danger-soft text-red-600 border bg-danger-soft',
  },
  CLASS_ASSIGNED: {
    label: 'Đã duyệt',
    className: 'bg-ok-soft text-ok border bg-ok-soft',
  },
  CONTINUED: {
    label: 'Đã duyệt',
    className: 'bg-ok-soft text-ok border bg-ok-soft',
  },
  COMPLETED: {
    label: 'Đã duyệt',
    className: 'bg-ok-soft text-ok border bg-ok-soft',
  },
  DRAFT: {
    label: 'Bản nháp',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

const STUDENT_STATUS_FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Bị từ chối' },
  { value: 'NEEDS_SUPPLEMENT', label: 'Cần bổ sung' },
];

interface DonutChartProps {
  approved: number;
  confirmed: number;
  unprocessed: number;
  needsSupplement: number;
  rejected: number;
  total: number;
}

function DonutChart({
  approved,
  confirmed,
  unprocessed,
  needsSupplement,
  rejected,
  total,
}: DonutChartProps) {
  const CIRCUMFERENCE = 389.56;
  const processedCount = approved + confirmed + rejected;
  const percent = total > 0 ? Math.round((processedCount / total) * 100) : 0;

  // Segment lengths
  const lenApproved = total > 0 ? (approved / total) * CIRCUMFERENCE : 0;
  const lenConfirmed = total > 0 ? (confirmed / total) * CIRCUMFERENCE : 0;
  const lenNeedsSupplement = total > 0 ? (needsSupplement / total) * CIRCUMFERENCE : 0;
  const lenRejected = total > 0 ? (rejected / total) * CIRCUMFERENCE : 0;
  const lenUnprocessed = total > 0 ? (unprocessed / total) * CIRCUMFERENCE : 0;

  // Offsets
  const offsetApproved = 0;
  const offsetConfirmed = -lenApproved;
  const offsetNeedsSupplement = -(lenApproved + lenConfirmed);
  const offsetRejected = -(lenApproved + lenConfirmed + lenNeedsSupplement);
  const offsetUnprocessed = -(lenApproved + lenConfirmed + lenNeedsSupplement + lenRejected);

  return (
    <div className="relative size-44">
      <svg className="size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        {/* Background track */}
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="var(--color-surface-2)"
          strokeWidth="18"
        />

        {total > 0 && (
          <>
            {/* Approved - Emerald */}
            {lenApproved > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-ok)"
                strokeWidth="18"
                strokeDasharray={`${lenApproved} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetApproved}
              />
            )}
            {/* Confirmed - Teal */}
            {lenConfirmed > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="18"
                strokeDasharray={`${lenConfirmed} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetConfirmed}
              />
            )}
            {/* Needs Supplement - Amber */}
            {lenNeedsSupplement > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-warn)"
                strokeWidth="18"
                strokeDasharray={`${lenNeedsSupplement} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetNeedsSupplement}
              />
            )}
            {/* Rejected - Red */}
            {lenRejected > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-danger)"
                strokeWidth="18"
                strokeDasharray={`${lenRejected} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetRejected}
              />
            )}
            {/* Unprocessed - Slate */}
            {lenUnprocessed > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="var(--color-fg-subtle)"
                strokeWidth="18"
                strokeDasharray={`${lenUnprocessed} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetUnprocessed}
              />
            )}
          </>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-accent font-[family-name:var(--font-hanken)] text-3xl font-bold">
          {total > 0 ? `${percent}%` : '0%'}
        </span>
        <span className="text-fg-muted text-xs font-medium">
          {total > 0 ? 'Đã xử lý' : 'Chưa có hồ sơ'}
        </span>
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.icon;

  return (
    <article className={`${cardClassName} flex min-h-[116px] items-center justify-between p-5`}>
      <div className="min-w-0 flex-1 pr-2">
        <p className="text-fg-muted text-[12px] leading-4 font-semibold tracking-[0.05em] uppercase">
          {metric.label}
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${metric.valueClassName}`}
        >
          {metric.value}
        </p>
        {metric.subtitle && (
          <p className="mt-1 line-clamp-1 text-xs text-slate-500">{metric.subtitle}</p>
        )}
      </div>
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-2xl ${metric.iconClassName}`}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.2} />
      </span>
    </article>
  );
}

function StudentDashboardContent() {
  // Queries for student cycles and applications
  const { data: cycles = [] } = useQuery({
    queryKey: ['student-admission-cycles'],
    queryFn: getAdmissionCycles,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['student-applications'],
    queryFn: getMyApplications,
  });

  const now = Date.now();
  const openCycles = cycles.filter((cycle) => {
    const isExpired = cycle.isExpired || now > new Date(cycle.applicationEndAt).getTime();
    return !isExpired;
  });

  const openCycleIds = useMemo(
    () => new Set(openCycles.map((c) => c.id.toLowerCase())),
    [openCycles],
  );

  const currentApplications = useMemo(
    () =>
      applications.filter((app) =>
        app.cycleId ? openCycleIds.has(app.cycleId.toLowerCase()) : false,
      ),
    [applications, openCycleIds],
  );

  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [appStatusFilter, setAppStatusFilter] = useState('ALL');

  const filteredApplications = useMemo(() => {
    const q = appSearchQuery.trim().toLowerCase();
    return currentApplications.filter((app) => {
      const matchingCycle = cycles.find((c) => c.id === app.cycleId);
      const cycleName = (app.cycleName || matchingCycle?.name || '').toLowerCase();
      const programName = (app.programName || matchingCycle?.programName || '').toLowerCase();
      const facultyName = (app.facultyName || matchingCycle?.facultyName || '').toLowerCase();

      const matchesSearch =
        !q || cycleName.includes(q) || programName.includes(q) || facultyName.includes(q);

      const matchesStatus =
        appStatusFilter === 'ALL' ||
        (appStatusFilter === 'APPROVED'
          ? ['APPROVED', 'CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'].includes(app.status)
          : app.status === appStatusFilter);

      return matchesSearch && matchesStatus;
    });
  }, [currentApplications, cycles, appSearchQuery, appStatusFilter]);

  const hasAppFilters = Boolean(appSearchQuery.trim()) || appStatusFilter !== 'ALL';

  const handleResetAppFilters = () => {
    setAppSearchQuery('');
    setAppStatusFilter('ALL');
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <PageHeader
          icon={LayoutDashboard}
          title="Tổng quan xét tuyển"
          subtitle="Theo dõi thông tin các đợt tuyển sinh KSTN đang mở và tiến độ hồ sơ của bạn"
        />

        {/* SECTION 1: Active Admission Cycles for Student */}
        <section aria-labelledby="cycles-section-title" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2
              id="cycles-section-title"
              className="text-accent flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold"
            >
              <CalendarRange className="text-accent size-5" />
              Các đợt xét tuyển đang mở
            </h2>
            <Link href="/dashboard/cycles">
              <Button
                variant="outline"
                size="sm"
                className="border-accent/30 text-accent hover:bg-accent text-xs font-semibold hover:text-white"
              >
                Xem tất cả đợt <ArrowRight className="ml-1 size-3.5" />
              </Button>
            </Link>
          </div>

          {openCycles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <CalendarDays className="mx-auto mb-2 size-10 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                Hiện tại chưa có đợt xét tuyển nào đang mở nhận hồ sơ.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Vui lòng theo dõi thông báo từ Khoa hoặc kiểm tra danh sách hồ sơ đã nộp bên dưới.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {openCycles.map((cycle) => (
                <article
                  key={cycle.id}
                  className="rounded-xl border border-[#EAEAEA] bg-white p-5 transition-all hover:border-slate-300 hover:bg-[#FBFBFA]/60 sm:p-6"
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Icon, Title & Meta */}
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <div className="text-accent hidden size-10 shrink-0 place-items-center rounded-lg border border-slate-200/80 bg-[#F7F6F3] sm:grid">
                        <GraduationCap className="size-5" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-accent text-base font-semibold tracking-tight">
                          {cycle.name}
                        </h3>

                        <p className="text-xs font-normal text-slate-500">
                          {cycle.programName || 'Chương trình Kỹ sư Tài năng'}
                          {cycle.facultyName ? ` • ${cycle.facultyName}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Right: Key Info + Action Button */}
                    <div className="flex shrink-0 flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:gap-6 lg:border-t-0 lg:border-l lg:border-slate-100 lg:pt-0 lg:pl-6">
                      <div className="space-y-0.5">
                        <span className="block text-[11px] font-medium text-slate-400">
                          Thời gian nhận hồ sơ
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-xs text-slate-700">
                          <Clock className="size-3.5 text-slate-400" />
                          {formatDate(cycle.applicationStartAt)} –{' '}
                          {formatDate(cycle.applicationEndAt)}
                        </span>
                      </div>
                      {(() => {
                        const matchingApp = applications.find(
                          (a) => a.cycleId.toLowerCase() === cycle.id.toLowerCase(),
                        );
                        const isAppSubmitted =
                          matchingApp &&
                          matchingApp.status !== 'DRAFT' &&
                          matchingApp.status !== 'NEEDS_SUPPLEMENT';
                        if (isAppSubmitted) {
                          return (
                            <Link
                              href={`/dashboard/applications?id=${encodeURIComponent(matchingApp.id || matchingApp.cycleId)}&cycleId=${encodeURIComponent(cycle.id)}`}
                              className="shrink-0"
                            >
                              <Button
                                variant="outline"
                                className="border-accent/30 text-accent hover:bg-accent h-9 w-full rounded-lg px-4 text-xs font-semibold shadow-2xs hover:text-white sm:w-auto"
                              >
                                <Eye className="mr-1.5 size-3.5" />
                                Xem hồ sơ
                              </Button>
                            </Link>
                          );
                        }
                        return (
                          <Link href={`/dashboard/cycles?cycleId=${cycle.id}`} className="shrink-0">
                            <Button className="bg-accent hover:bg-accent-strong h-9 w-full rounded-lg px-4 text-xs font-semibold text-white shadow-2xs transition-all active:scale-[0.98] sm:w-auto">
                              <Eye className="mr-1.5 size-3.5" />
                              Xem chi tiết
                            </Button>
                          </Link>
                        );
                      })()}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* SECTION 2: My Submitted Applications Status */}
        <section aria-labelledby="applications-section-title" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2
                id="applications-section-title"
                className="text-accent flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold"
              >
                <FileCheck2 className="text-accent size-5" />
                Hồ sơ đã nộp
              </h2>
              {currentApplications.length > 0 && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {filteredApplications.length === currentApplications.length
                    ? `${currentApplications.length} hồ sơ`
                    : `${filteredApplications.length} / ${currentApplications.length} hồ sơ`}
                </span>
              )}
            </div>
            <Link href="/dashboard/applications">
              <Button variant="outline" size="sm" className="text-xs font-semibold text-slate-700">
                Xem tất cả hồ sơ <ArrowRight className="ml-1 size-3.5" />
              </Button>
            </Link>
          </div>

          {currentApplications.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs">
              <div className="flex min-w-[260px] flex-1 flex-wrap items-center gap-2.5">
                {/* Search */}
                <div className="relative max-w-sm min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={appSearchQuery}
                    onChange={(e) => setAppSearchQuery(e.target.value)}
                    placeholder="Tìm theo đợt, chương trình, khoa..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/50 pr-7 pl-8.5 text-xs font-medium text-slate-700 transition-colors outline-none placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
                  />
                  {appSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setAppSearchQuery('')}
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-600"
                      title="Xóa tìm kiếm"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                {/* Status select */}
                <div className="relative min-w-[160px]">
                  <select
                    value={appStatusFilter}
                    onChange={(e) => setAppStatusFilter(e.target.value)}
                    className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-slate-200 bg-slate-50/50 pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20"
                  >
                    {STUDENT_STATUS_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {hasAppFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAppFilters}
                  className="h-8 gap-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw className="size-3.5" />
                  <span>Đặt lại bộ lọc</span>
                </Button>
              )}
            </div>
          )}

          <div className="border-line-strong/40 overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            {currentApplications.length === 0 ? (
              <div className="p-8 text-center">
                <FileText className="mx-auto mb-2 size-10 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  Bạn chưa nộp hoặc tạo bản nháp hồ sơ cho đợt xét tuyển hiện hành nào.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Chọn một đợt xét tuyển khả dụng ở trên để bắt đầu nộp hồ sơ, hoặc xem lại các đợt
                  đã qua tại mục tất cả hồ sơ.
                </p>
                <div className="mt-4">
                  <Link href="/dashboard/cycles">
                    <Button
                      size="sm"
                      className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
                    >
                      Đăng ký xét tuyển ngay
                    </Button>
                  </Link>
                </div>
              </div>
            ) : filteredApplications.length === 0 ? (
              <div className="p-8 text-center">
                <FileText className="mx-auto mb-2 size-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">Không tìm thấy hồ sơ phù hợp</p>
                <p className="mt-1 text-xs text-slate-400">
                  Không có hồ sơ nào khớp với bộ lọc và từ khóa tìm kiếm hiện tại của bạn.
                </p>
                <div className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetAppFilters}
                    className="gap-1.5 rounded-lg border-slate-300 text-xs font-semibold text-slate-700"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Đặt lại bộ lọc</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[750px] border-collapse text-left">
                  <thead className="bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] uppercase">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center">STT</th>
                      <th className="min-w-[200px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                      <th className="w-40 px-4 py-3.5">Ngày nộp</th>
                      <th className="w-36 px-4 py-3.5 text-center">Điểm đánh giá</th>
                      <th className="w-36 px-4 py-3.5 text-center">Trạng thái</th>
                      <th className="w-36 px-4 py-3.5 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-line-strong/20 divide-y text-xs">
                    {filteredApplications.map((app, idx) => {
                      const matchingCycle = cycles.find((c) => c.id === app.cycleId);
                      const cycleDisplayName =
                        app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
                          ? app.cycleName
                          : matchingCycle?.name || app.cycleName || 'Đợt xét tuyển KSTN';
                      const programDisplayName =
                        app.programName && app.programName !== 'Chương trình KSTN'
                          ? app.programName
                          : matchingCycle?.programName ||
                            app.programName ||
                            'Chương trình Kỹ sư Tài năng';
                      const facultyDisplayName =
                        app.facultyName || matchingCycle?.facultyName || '';

                      const st = studentStatusDisplay[app.status] || {
                        label: app.status,
                        className: 'bg-slate-100 text-slate-700',
                      };

                      const hasScore =
                        (app.status === 'APPROVED' ||
                          app.status === 'CLASS_ASSIGNED' ||
                          app.status === 'CONTINUED' ||
                          app.status === 'COMPLETED') &&
                        app.totalScore !== undefined &&
                        app.totalScore !== null &&
                        !isNaN(Number(app.totalScore));

                      return (
                        <tr key={app.id || app.cycleId || idx} className="bg-surface">
                          <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                          <td className="px-4 py-3.5">
                            <div className="text-sm font-bold text-slate-900">
                              {cycleDisplayName}
                            </div>
                            <span className="text-accent mt-0.5 block text-[11px] font-medium">
                              {programDisplayName}{' '}
                              {facultyDisplayName ? `• ${facultyDisplayName}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-xs font-semibold text-slate-500">
                              {app.submittedAt
                                ? formatDate(app.submittedAt)
                                : 'Bản nháp (chưa nộp)'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {hasScore ? (
                              <span className="border-accent-line bg-accent-soft text-accent inline-block rounded-lg border px-2.5 py-1 font-mono text-xs font-bold">
                                {Number(app.totalScore).toFixed(2)}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-400">--</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                            >
                              {st.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {app.status === 'NEEDS_SUPPLEMENT' ? (
                              <Link href={`/dashboard/cycles?cycleId=${app.cycleId}`}>
                                <Button
                                  size="sm"
                                  className="h-8 bg-orange-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-orange-700"
                                >
                                  <Sparkles className="mr-1.5 size-3.5" /> Bổ sung ngay
                                </Button>
                              </Link>
                            ) : app.status === 'DRAFT' ? (
                              <Link href={`/dashboard/applications?cycleId=${app.cycleId}`}>
                                <Button
                                  size="sm"
                                  className="bg-accent hover:bg-accent-strong h-8 px-3 text-xs font-semibold text-white shadow-2xs"
                                >
                                  <Edit3 className="mr-1.5 size-3.5" /> Tiếp tục nộp hồ sơ
                                </Button>
                              </Link>
                            ) : (
                              <Link href={`/dashboard/applications?id=${app.id || app.cycleId}`}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-accent/30 text-accent hover:bg-accent h-8 px-3 text-xs font-semibold shadow-2xs hover:text-white"
                                >
                                  <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                                </Button>
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function StaffDashboardContent() {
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

export function DashboardView() {
  const router = useRouter();
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  useEffect(() => {
    if (user && !isStudent) {
      router.replace('/dashboard/programs');
    }
  }, [isStudent, router, user]);

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentDashboardContent /> : <StaffDashboardContent />)}
    </DashboardSession>
  );
}
