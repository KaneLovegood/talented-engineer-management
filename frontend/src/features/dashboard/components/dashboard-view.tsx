'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  type LucideIcon,
  Medal,
  Megaphone,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  getAdmissionCycles,
  getMyApplications,
} from '@/features/achievements/api/achievements.api';
import { myAchievementsQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface Metric {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: string;
  valueClassName: string;
}

const cardClassName =
  'rounded-xl border border-[#c4c6d2]/30 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]';

const metrics: Metric[] = [
  {
    label: 'Chương trình đang hoạt động',
    value: '4',
    icon: GraduationCap,
    iconClassName: 'bg-[#d9e2ff] text-[#002b6b]',
    valueClassName: 'text-[#002b6b]',
  },
  {
    label: 'Đợt tuyển sinh đang mở',
    value: '2',
    icon: Megaphone,
    iconClassName: 'bg-[#edf7f8] text-[#4d6265]',
    valueClassName: 'text-[#4d6265]',
  },
  {
    label: 'Tổng hồ sơ đã nhận',
    value: '185',
    icon: UsersRound,
    iconClassName: 'bg-[#ffdad6] text-[#93000a]',
    valueClassName: 'text-[#93000a]',
  },
  {
    label: 'Hồ sơ chờ phê duyệt',
    value: '12',
    icon: Clock,
    iconClassName: 'bg-[#fff0cb] text-[#7a5900]',
    valueClassName: 'text-[#7a5900]',
  },
];

const facultyProgress = [
  { name: 'Khoa Công nghệ Thông tin', target: '45/50 hồ sơ', percent: 90 },
  { name: 'Khoa Điện - Điện tử', target: '38/40 hồ sơ', percent: 95 },
  { name: 'Khoa Cơ khí', target: '28/35 hồ sơ', percent: 80 },
  { name: 'Khoa Công nghệ Hóa học', target: '15/20 hồ sơ', percent: 75 },
];

function formatDate(dateStr?: string | null) {
  if (!dateStr) {
    return '--';
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return '--';
  }
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const studentStatusDisplay: Record<string, { label: string; className: string }> = {
  SUBMITTED: {
    label: 'Đã nộp hồ sơ',
    className: 'bg-[#e9efff] text-[#002b6b] border border-[#c6d7fe]',
  },
  UNDER_REVIEW: {
    label: 'Đang thẩm định',
    className: 'bg-[#dbeafe] text-[#1d4ed8] border border-[#93c5fd]',
  },
  NEEDS_SUPPLEMENT: {
    label: 'Cần bổ sung',
    className: 'bg-[#ffedd5] text-[#c2410c] border border-[#fed7aa]',
  },
  APPROVED: {
    label: 'Đã duyệt đạt',
    className: 'bg-[#d1fae5] text-[#047857] border border-[#a7f3d0]',
  },
  REJECTED: {
    label: 'Không đạt',
    className: 'bg-[#ffdada] text-red-600 border border-[#fecaca]',
  },
  DRAFT: {
    label: 'Bản nháp',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

function DonutChart() {
  return (
    <div className="relative size-44">
      <svg className="size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="62" fill="none" stroke="#e0e3e6" strokeWidth="18" />
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="#002b6b"
          strokeWidth="18"
          strokeDasharray="389.56"
          strokeDashoffset="136.35"
          strokeLinecap="round"
        />
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="#005db4"
          strokeWidth="18"
          strokeDasharray="389.56"
          strokeDashoffset="311.65"
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-[family-name:var(--font-hanken)] text-3xl font-bold text-[#002b6b]">
          65%
        </span>
        <span className="text-xs text-[#434651]">Đã xử lý</span>
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.icon;

  return (
    <article className={`${cardClassName} flex min-h-[116px] items-center justify-between p-5`}>
      <div className="min-w-0">
        <p className="max-w-[185px] text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651] uppercase">
          {metric.label}
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${metric.valueClassName}`}
        >
          {metric.value}
        </p>
      </div>
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-full ${metric.iconClassName}`}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.2} />
      </span>
    </article>
  );
}

function StudentDashboardContent() {
  const { user } = useRbac();

  // Queries for student cycles, applications, achievements
  const { data: cycles = [], isPending: isPendingCycles } = useQuery({
    queryKey: ['student-admission-cycles'],
    queryFn: getAdmissionCycles,
  });

  const { data: applications = [], isPending: isPendingApps } = useQuery({
    queryKey: ['student-applications'],
    queryFn: getMyApplications,
  });

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });

  const approvedApps = applications.filter((a) => a.status === 'APPROVED');
  const submittedApps = applications.filter((a) => a.status !== 'DRAFT');

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-8 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Student Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-[#002b6b] via-[#0b428d] to-[#175aa6] p-6 text-white shadow-[0_8px_30px_rgba(0,43,107,0.15)] sm:p-8">
          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                <Sparkles className="size-3.5 text-amber-300" />
                <span>Cổng thông tin Sinh viên Kỹ sư Tài năng</span>
              </div>
              <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
                Xin chào, {user?.name || 'Sinh viên'}!
              </h1>
              <p className="max-w-xl text-sm text-blue-100">
                MSSV:{' '}
                <span className="font-mono font-bold text-white">
                  {user?.institutionalCode || 'N/A'}
                </span>
                {user?.facultyCodes?.length ? ` • Khoa: ${user.facultyCodes.join(', ')}` : ''}
                {user?.majorCodes?.length ? ` • Ngành: ${user.majorCodes.join(', ')}` : ''}
              </p>
            </div>

            {/* Quick Summary Chips */}
            <div className="flex flex-wrap gap-3">
              <div className="min-w-[120px] rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                <span className="block text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                  Đợt xét tuyển
                </span>
                <span className="font-[family-name:var(--font-hanken)] text-2xl font-bold">
                  {cycles.length}
                </span>
              </div>

              <div className="min-w-[120px] rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                <span className="block text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                  Hồ sơ đã nộp
                </span>
                <span className="font-[family-name:var(--font-hanken)] text-2xl font-bold">
                  {submittedApps.length}
                </span>
              </div>

              <div className="min-w-[120px] rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                <span className="block text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                  Minh chứng
                </span>
                <span className="font-[family-name:var(--font-hanken)] text-2xl font-bold">
                  {achievements.length}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 1: Active Admission Cycles for Student */}
        <section aria-labelledby="cycles-section-title" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="cycles-section-title"
                className="flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold text-[#002b6b]"
              >
                <CalendarRange className="size-5 text-[#002b6b]" />
                Đợt xét tuyển KSTN khả dụng
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Các đợt tuyển chọn phù hợp với Khoa / Ngành / Khóa đào tạo của bạn.
              </p>
            </div>
            <Link href="/dashboard/cycles">
              <Button
                variant="outline"
                size="sm"
                className="border-[#002b6b]/30 text-xs font-semibold text-[#002b6b] hover:bg-[#002b6b] hover:text-white"
              >
                Xem tất cả đợt <ArrowRight className="ml-1 size-3.5" />
              </Button>
            </Link>
          </div>

          {cycles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <CalendarDays className="mx-auto mb-2 size-10 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700">
                Hiện tại chưa có đợt xét tuyển nào đang mở nhận hồ sơ cho ngành của bạn.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Vui lòng theo dõi thông báo từ Khoa hoặc quay lại sau.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {cycles.map((cycle) => {
                const hasApplied = applications.some((a) => a.cycleId === cycle.id);

                return (
                  <article
                    key={cycle.id}
                    className="group flex flex-col gap-4 rounded-2xl border border-[#c4c6d2]/40 bg-white p-4 shadow-xs transition-all hover:border-[#395ca5]/50 hover:shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    {/* Left: Icon, Title & Badges */}
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <div className="hidden size-11 shrink-0 place-items-center rounded-xl border border-[#395ca5]/20 bg-[#e9efff] text-[#002b6b] shadow-2xs sm:grid">
                        <GraduationCap className="size-5" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-base font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                          {cycle.name}
                        </h3>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="inline-flex rounded-md border border-[#c6d7fe] bg-[#edf3ff] px-2 py-0.5 text-[11px] font-bold text-[#002b6b]">
                            {cycle.type === 'ADMISSION'
                              ? 'Tuyển sinh mới'
                              : cycle.type === 'PROMOTION'
                                ? 'Xét chuyển tiếp'
                                : 'Xét tuyển KSTN'}
                          </span>
                          {hasApplied ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="size-3" /> Đã nộp hồ sơ
                            </span>
                          ) : (
                            <span className="inline-flex rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                              Đang mở nhận hồ sơ
                            </span>
                          )}
                          <span className="text-xs text-slate-300">•</span>
                          <span className="text-xs font-medium text-[#002b6b]">
                            {cycle.programName || 'Chương trình Kỹ sư Tài năng'}
                            {cycle.facultyName ? ` • ${cycle.facultyName}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Key Info + Action Button */}
                    <div className="flex shrink-0 flex-col gap-4 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:gap-6 lg:border-t-0 lg:pt-0">
                      <div className="space-y-0.5">
                        <span className="block text-[11px] font-medium text-slate-400">
                          Thời gian nhận hồ sơ
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-slate-800">
                          <Clock className="size-3.5 text-slate-400" />
                          {formatDate(cycle.applicationStartAt)} –{' '}
                          {formatDate(cycle.applicationEndAt)}
                        </span>
                      </div>
                      <Link href="/dashboard/cycles" className="shrink-0">
                        <Button className="h-9.5 w-full bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a428a] sm:w-auto">
                          <Eye className="mr-1.5 size-3.5" />
                          {hasApplied ? 'Xem chi tiết & Hồ sơ' : 'Xem chi tiết & Đăng ký'}
                        </Button>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: My Submitted Applications Status */}
        <section aria-labelledby="applications-section-title" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2
                id="applications-section-title"
                className="flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold text-[#002b6b]"
              >
                <FileCheck2 className="size-5 text-[#002b6b]" />
                Hồ sơ xét tuyển của bạn
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Theo dõi tiến độ thẩm định minh chứng và kết quả xét duyệt từ hội đồng.
              </p>
            </div>
            <Link href="/dashboard/cycles">
              <Button variant="outline" size="sm" className="text-xs font-semibold text-slate-700">
                Nộp hồ sơ mới <ArrowRight className="ml-1 size-3.5" />
              </Button>
            </Link>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
            {applications.length === 0 ? (
              <div className="p-8 text-center">
                <FileText className="mx-auto mb-2 size-10 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  Bạn chưa nộp hoặc tạo bản nháp hồ sơ xét tuyển nào.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Chọn một đợt xét tuyển khả dụng ở trên để bắt đầu nộp hồ sơ.
                </p>
                <div className="mt-4">
                  <Link href="/dashboard/cycles">
                    <Button
                      size="sm"
                      className="bg-[#002b6b] text-xs font-semibold text-white hover:bg-[#1a428a]"
                    >
                      Đăng ký xét tuyển ngay
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[750px] border-collapse text-left">
                  <thead className="border-b border-slate-200 bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center">STT</th>
                      <th className="min-w-[220px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                      <th className="w-40 px-4 py-3.5">Hình thức & Ngày nộp</th>
                      <th className="w-28 px-4 py-3.5 text-center">Điểm đánh giá</th>
                      <th className="w-36 px-4 py-3.5 text-center">Trạng thái hồ sơ</th>
                      <th className="w-36 px-4 py-3.5 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                    {applications.map((app, idx) => {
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
                        app.totalScore !== undefined &&
                        app.totalScore !== null &&
                        !isNaN(Number(app.totalScore));

                      return (
                        <tr
                          key={app.id || app.cycleId || idx}
                          className="transition-colors hover:bg-slate-50"
                        >
                          <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                          <td className="px-4 py-3.5">
                            <div className="text-sm font-bold text-slate-900">
                              {cycleDisplayName}
                            </div>
                            <span className="mt-0.5 block text-[11px] font-medium text-[#002b6b]">
                              {programDisplayName}{' '}
                              {facultyDisplayName ? `• ${facultyDisplayName}` : ''}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="block font-medium text-slate-700">
                              {app.submissionMethod === 'PAPER'
                                ? 'Nộp hồ sơ giấy'
                                : 'Nộp trực tuyến'}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {app.submittedAt
                                ? formatDate(app.submittedAt)
                                : 'Bản nháp (chưa nộp)'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {hasScore ? (
                              <span className="inline-block rounded-lg border border-[#c6d7fe] bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b]">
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
                            ) : (
                              <Link href="/dashboard/applications">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 border-[#002b6b]/30 px-3 text-xs font-semibold text-[#002b6b] shadow-2xs hover:bg-[#002b6b] hover:text-white"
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

        {/* SECTION 3: Quick Navigation Shortcuts */}
        <section aria-label="Lối tắt sinh viên" className="grid gap-4 sm:grid-cols-3">
          <Link href="/dashboard/achievements" className="group block">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#002b6b] hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-[#002b6b] transition-colors group-hover:bg-[#002b6b] group-hover:text-white">
                  <Medal className="size-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                    Minh chứng & Thành tích
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Quản lý chứng chỉ, giải thưởng, bài báo
                  </p>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/dashboard/cycles" className="group block">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#002b6b] hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-700 group-hover:text-white">
                  <CalendarRange className="size-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 transition-colors group-hover:text-emerald-700">
                    Đợt xét tuyển KSTN
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">Xem thể lệ, tiêu chí và nộp hồ sơ</p>
                </div>
              </div>
            </div>
          </Link>

          <Link href="/dashboard/applications" className="group block">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-[#002b6b] hover:shadow-md">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-purple-50 text-purple-700 transition-colors group-hover:bg-purple-700 group-hover:text-white">
                  <FileText className="size-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 transition-colors group-hover:text-purple-700">
                    Hồ sơ xét tuyển
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Theo dõi trạng thái và kết quả hồ sơ đã nộp
                  </p>
                </div>
              </div>
            </div>
          </Link>
        </section>
      </div>
    </main>
  );
}

function StaffDashboardContent() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="dashboard-title" className="space-y-8">
          <div>
            <h1
              id="dashboard-title"
              className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] text-[#002b6b] sm:text-[32px] sm:leading-10"
            >
              Tổng quan hệ thống
            </h1>
            <p className="mt-1 text-sm leading-5 text-[#434651]">
              Theo dõi nhanh tình hình chương trình học nâng cao và chỉ số toàn trường
            </p>
          </div>

          <section
            aria-label="Chỉ số tổng quan"
            className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </section>

          <section aria-label="Báo cáo chi tiết" className="grid gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-5">
              <article className={`${cardClassName} p-5`}>
                <h2 className="text-lg leading-6 font-semibold">Tiến độ xét duyệt</h2>
                <div className="mt-6 flex justify-center">
                  <DonutChart />
                </div>
                <div className="mt-6 space-y-3 border-t border-[#c4c6d2]/30 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#002b6b]" />
                      Đã duyệt chính thức
                    </span>
                    <span className="font-semibold">120 hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#005db4]" />
                      Đang trong quá trình đánh giá
                    </span>
                    <span className="font-semibold">53 hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#e0e3e6]" />
                      Chưa xử lý
                    </span>
                    <span className="font-semibold">12 hồ sơ</span>
                  </div>
                </div>
              </article>
            </div>

            <div className="space-y-6 xl:col-span-7">
              <article className={`${cardClassName} p-5`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg leading-6 font-semibold">Tiến độ theo khoa</h2>
                  <BarChart3 className="size-5 text-[#434651]" aria-hidden="true" />
                </div>
                <div className="mt-6 space-y-5">
                  {facultyProgress.map((program) => (
                    <div key={program.name}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-[#191c1e]">{program.name}</span>
                        <span className="text-xs text-[#434651]">{program.target}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                        <div
                          className="h-full rounded-full bg-[#002b6b]"
                          style={{ width: `${program.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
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
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentDashboardContent /> : <StaffDashboardContent />)}
    </DashboardSession>
  );
}
