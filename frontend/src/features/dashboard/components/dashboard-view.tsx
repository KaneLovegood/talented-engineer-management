'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  type LucideIcon,
  Megaphone,
  Plus,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';

import { Button } from '@/components/ui/button';
import {
  getAdmissionCycles,
  getMyApplications,
  getReviewerApplications,
} from '@/features/achievements/api/achievements.api';
import { myAchievementsQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { getStudentMajors } from '@/features/auth/api/auth.api';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getPrograms } from '@/features/programs/api/programs.api';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';
import type { ProgramSummary } from '@/features/programs/types/programs.types';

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

interface DonutChartProps {
  approved: number;
  reviewing: number;
  unprocessed: number;
  needsSupplement: number;
  rejected: number;
  total: number;
}

function DonutChart({
  approved,
  reviewing,
  unprocessed,
  needsSupplement,
  rejected,
  total,
}: DonutChartProps) {
  const CIRCUMFERENCE = 389.56;
  const processedCount = approved + rejected;
  const percent = total > 0 ? Math.round((processedCount / total) * 100) : 0;

  // Segment lengths
  const lenApproved = total > 0 ? (approved / total) * CIRCUMFERENCE : 0;
  const lenReviewing = total > 0 ? (reviewing / total) * CIRCUMFERENCE : 0;
  const lenNeedsSupplement = total > 0 ? (needsSupplement / total) * CIRCUMFERENCE : 0;
  const lenRejected = total > 0 ? (rejected / total) * CIRCUMFERENCE : 0;
  const lenUnprocessed = total > 0 ? (unprocessed / total) * CIRCUMFERENCE : 0;

  // Offsets
  const offsetApproved = 0;
  const offsetReviewing = -lenApproved;
  const offsetNeedsSupplement = -(lenApproved + lenReviewing);
  const offsetRejected = -(lenApproved + lenReviewing + lenNeedsSupplement);
  const offsetUnprocessed = -(lenApproved + lenReviewing + lenNeedsSupplement + lenRejected);

  return (
    <div className="relative size-44">
      <svg className="size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        {/* Background track */}
        <circle cx="80" cy="80" r="62" fill="none" stroke="#e2e8f0" strokeWidth="18" />

        {total > 0 && (
          <>
            {/* Approved - Emerald */}
            {lenApproved > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="#10b981"
                strokeWidth="18"
                strokeDasharray={`${lenApproved} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetApproved}
              />
            )}
            {/* Reviewing - Royal Blue */}
            {lenReviewing > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="#005db4"
                strokeWidth="18"
                strokeDasharray={`${lenReviewing} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetReviewing}
              />
            )}
            {/* Needs Supplement - Amber */}
            {lenNeedsSupplement > 0 && (
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="#f59e0b"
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
                stroke="#ef4444"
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
                stroke="#94a3b8"
                strokeWidth="18"
                strokeDasharray={`${lenUnprocessed} ${CIRCUMFERENCE}`}
                strokeDashoffset={offsetUnprocessed}
              />
            )}
          </>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-[family-name:var(--font-hanken)] text-3xl font-bold text-[#002b6b]">
          {total > 0 ? `${percent}%` : '0%'}
        </span>
        <span className="text-xs font-medium text-[#434651]">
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
        <p className="text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651] uppercase">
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

  const { data: majors = [] } = useQuery({
    queryKey: ['student-majors-lookup'],
    queryFn: getStudentMajors,
    staleTime: 5 * 60 * 1000,
  });

  const { data: studentProfile } = useQuery({
    ...myProfileQueryOptions(true),
  });

  const facultyMap = useMemo(() => {
    const map = new Map<string, string>();
    majors.forEach((m) => {
      if (!map.has(m.facultyCode)) {
        map.set(m.facultyCode, m.facultyName || m.facultyCode);
      }
    });
    return map;
  }, [majors]);

  const majorMap = useMemo(() => {
    return new Map(majors.map((m) => [m.code, m.name]));
  }, [majors]);

  const isProfileIncomplete = useMemo(() => {
    if (!studentProfile) {
      return false;
    }
    return (
      !studentProfile.className?.trim() ||
      !studentProfile.phone?.trim() ||
      !studentProfile.dateOfBirth ||
      !studentProfile.placeOfBirth?.trim()
    );
  }, [studentProfile]);

  const submittedApps = applications.filter((a) => a.status !== 'DRAFT');
  const now = Date.now();
  const openUnappliedCycles = cycles.filter((cycle) => {
    const isExpired = cycle.isExpired || now > new Date(cycle.applicationEndAt).getTime();
    if (isExpired) {
      return false;
    }
    const app = applications.find((a) => a.cycleId === cycle.id);
    // If student has no application, the cycle is open
    if (!app) {
      return true;
    }
    // If student's application was REJECTED, the cycle re-appears so they can re-apply
    if (app.status === 'REJECTED' || app.result === 'NOT_ADMITTED') {
      return true;
    }
    return false;
  });

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-2 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Student Welcome Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-[#002b6b] via-[#0b428d] to-[#175aa6] p-6 text-white shadow-[0_8px_30px_rgba(0,43,107,0.15)] sm:p-8">
          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
                Xin chào, {user?.name || 'Sinh viên'}!
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-blue-100">
                <span>
                  MSSV:{' '}
                  <span className="font-mono font-bold text-white">
                    {user?.institutionalCode || 'N/A'}
                  </span>
                </span>
                {user?.facultyCodes?.length ? (
                  <span>
                    • Khoa:{' '}
                    <span className="font-semibold text-white">
                      {user.facultyCodes.map((fc) => facultyMap.get(fc) || fc).join(', ')}
                    </span>
                  </span>
                ) : null}
                {user?.majorCodes?.length ? (
                  <span>
                    • Ngành:{' '}
                    <span className="font-semibold text-white">
                      {user.majorCodes.map((mc) => majorMap.get(mc) || mc).join(', ')}
                    </span>
                  </span>
                ) : null}
              </div>

              {isProfileIncomplete && (
                <div className="pt-1.5">
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-300/35 bg-amber-400/20 py-1 pr-1.5 pl-3 text-xs text-amber-100 backdrop-blur-md">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span className="size-2 animate-pulse rounded-full bg-amber-300" />
                      Hãy cập nhật thông tin cá nhân
                    </span>
                    <Link
                      href="/dashboard/profile?scroll=contact-info"
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#002b6b] shadow-2xs transition-colors hover:bg-amber-50"
                    >
                      <span>Cập nhật</span>
                      <ArrowRight className="size-3" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Summary Chips */}
            <div className="flex flex-wrap gap-3">
              <div className="min-w-[120px] rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                <span className="block text-[11px] font-semibold tracking-wider text-blue-200 uppercase">
                  Đợt xét tuyển đang mở
                </span>
                <span className="font-[family-name:var(--font-hanken)] text-2xl font-bold">
                  {openUnappliedCycles.length}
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
            </div>
          </div>
        </section>

        {/* SECTION 1: Active Admission Cycles for Student */}
        <section aria-labelledby="cycles-section-title" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2
              id="cycles-section-title"
              className="flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold text-[#002b6b]"
            >
              <CalendarRange className="size-5 text-[#002b6b]" />
              Các đợt xét tuyển đang mở
            </h2>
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

          {openUnappliedCycles.length === 0 ? (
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
              {openUnappliedCycles.map((cycle) => {
                const app = applications.find((a) => a.cycleId === cycle.id);
                const isRejected = app?.status === 'REJECTED' || app?.result === 'NOT_ADMITTED';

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
                          {isRejected ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Chưa đạt – Có thể đăng ký lại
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
                      <Link href={`/dashboard/cycles?cycleId=${cycle.id}`} className="shrink-0">
                        <Button className="h-9.5 w-full bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a428a] sm:w-auto">
                          <Eye className="mr-1.5 size-3.5" />
                          {isRejected ? 'Xem & Đăng ký lại' : 'Xem chi tiết & Nộp hồ sơ'}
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
        <section aria-labelledby="applications-section-title" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2
              id="applications-section-title"
              className="flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold text-[#002b6b]"
            >
              <FileCheck2 className="size-5 text-[#002b6b]" />
              Hồ sơ đã nộp
            </h2>
            <Link href="/dashboard/applications">
              <Button variant="outline" size="sm" className="text-xs font-semibold text-slate-700">
                Xem tất cả hồ sơ <ArrowRight className="ml-1 size-3.5" />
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
                      <th className="min-w-[200px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                      <th className="w-40 px-4 py-3.5">Ngày nộp</th>
                      <th className="w-36 px-4 py-3.5 text-center">Điểm đánh giá</th>
                      <th className="w-36 px-4 py-3.5 text-center">Trạng thái</th>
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
                        (app.status === 'APPROVED' ||
                          app.status === 'SCORED' ||
                          app.status === 'PUBLISHED') &&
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
                            <span className="text-xs font-semibold text-slate-500">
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
                              <Link href={`/dashboard/applications?id=${app.id || app.cycleId}`}>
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

  const { data: applications = [], isLoading: isLoadingApps } = useQuery({
    queryKey: ['staff-dashboard-applications'],
    queryFn: () => getReviewerApplications(),
  });

  const isLoading = isLoadingPrograms || isLoadingCycles || isLoadingApps;

  // Calculate Real Metrics
  const activePrograms = programs.filter((p) => p.status === 'ACTIVE');
  const activeProgramsCount = activePrograms.length;
  const totalProgramsCount = programs.length;

  const openCycles = cycles.filter((c) => c.status === 'OPEN' || c.status === 'UNDER_REVIEW');
  const openCyclesCount = openCycles.length;
  const totalCyclesCount = cycles.length;

  const submittedApps = applications.filter((a) => a.status !== 'DRAFT');
  const totalApplicationsCount = submittedApps.length;

  const approvedCount = submittedApps.filter(
    (a) => a.status === 'APPROVED' || a.status === 'SCORED' || a.status === 'PUBLISHED',
  ).length;
  const reviewingCount = submittedApps.filter(
    (a) => a.status === 'UNDER_REVIEW' || a.status === 'RESUBMITTED',
  ).length;
  const unprocessedCount = submittedApps.filter(
    (a) => a.status === 'SUBMITTED' || a.status === 'PENDING',
  ).length;
  const needsSupplementCount = submittedApps.filter((a) => a.status === 'NEEDS_SUPPLEMENT').length;
  const rejectedCount = submittedApps.filter((a) => a.status === 'REJECTED').length;

  const pendingReviewCount = reviewingCount + unprocessedCount + needsSupplementCount;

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

  // Program progress mapping
  const programProgress = useMemo<ProgramProgressItem[]>(() => {
    return (programs as ProgramSummary[]).map((p) => {
      const appCount = (submittedApps as any[]).filter(
        (a: any) => a.programId === p.id || a.programName === p.name,
      ).length;
      const targetQuota = p.studentsPerClass || 30;
      const percent = Math.min(100, Math.round((appCount / targetQuota) * 100));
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
  }, [programs, submittedApps]);

  const metrics: Metric[] = [
    {
      label: 'Chương trình đang hoạt động',
      value: String(activeProgramsCount),
      subtitle: `${totalProgramsCount} chương trình tổng số`,
      icon: GraduationCap,
      iconClassName: 'bg-blue-100 text-[#002b6b]',
      valueClassName: 'text-[#002b6b]',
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
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="dashboard-title" className="space-y-8">
          {/* Top Title & Actions Bar */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1
                id="dashboard-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] text-[#002b6b] sm:text-[32px] sm:leading-10"
              >
                Tổng quan hệ thống
              </h1>
              <p className="mt-1 text-sm leading-5 text-[#434651]">
                Theo dõi dữ liệu thực tế chương trình KSTN, đợt xét tuyển và tiến độ hồ sơ sinh viên
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/dashboard/applications">
                <Button className="gap-2 rounded-xl bg-[#002b6b] px-4 py-2 font-semibold text-white shadow-xs hover:bg-[#0b428d]">
                  <FileCheck2 className="size-4" />
                  <span>Thẩm định hồ sơ</span>
                  {pendingReviewCount > 0 && (
                    <span className="py-0.2 ml-1 rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-900">
                      {pendingReviewCount}
                    </span>
                  )}
                </Button>
              </Link>
              {canCreateCycle && (
                <Link href="/dashboard/cycles">
                  <Button
                    variant="outline"
                    className="gap-2 rounded-xl border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <Plus className="size-4" />
                    <span>Đợt xét tuyển</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>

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
                    reviewing={reviewingCount}
                    unprocessed={unprocessedCount}
                    needsSupplement={needsSupplementCount}
                    rejected={rejectedCount}
                    total={totalApplicationsCount}
                  />
                </div>

                <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="size-2.5 rounded-full bg-[#10b981]" />
                      Đã duyệt đạt
                    </span>
                    <span className="font-semibold text-slate-900">{approvedCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="size-2.5 rounded-full bg-[#005db4]" />
                      Đang thẩm định
                    </span>
                    <span className="font-semibold text-slate-900">{reviewingCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="size-2.5 rounded-full bg-[#f59e0b]" />
                      Cần bổ sung minh chứng
                    </span>
                    <span className="font-semibold text-slate-900">
                      {needsSupplementCount} hồ sơ
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="size-2.5 rounded-full bg-[#94a3b8]" />
                      Chờ tiếp nhận xử lý
                    </span>
                    <span className="font-semibold text-slate-900">{unprocessedCount} hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span className="size-2.5 rounded-full bg-[#ef4444]" />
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
                            className="h-full rounded-full bg-[#002b6b] transition-all duration-500"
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
