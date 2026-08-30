'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  ClipboardClock,
  FileCheck2,
  FileText,
  GraduationCap,
  type LucideIcon,
  Megaphone,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  activeApplicationQueryOptions,
  activeCycleQueryOptions,
  myAchievementsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';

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
    icon: ClipboardClock,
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

  const cycleQuery = useQuery(activeCycleQueryOptions());
  const appQuery = useQuery(activeApplicationQueryOptions());
  const achievementsQuery = useQuery(myAchievementsQueryOptions());

  const activeCycle = cycleQuery.data ?? null;
  const activeApp = appQuery.data ?? null;
  const achievements = achievementsQuery.data ?? [];

  // Determine KSTN status of student
  const isEnrolled =
    (user?.programIds && user.programIds.length > 0) ||
    activeApp?.result === 'ADMITTED' ||
    activeApp?.result === 'PROMOTED';

  // Progression steps calculation
  const getStepStatus = (stepName: string) => {
    if (!activeApp) return 'PENDING';
    const status = activeApp.status;
    const result = activeApp.result;

    if (stepName === 'DRAFT') {
      return 'COMPLETED';
    }
    if (stepName === 'SUBMITTED') {
      return status !== 'DRAFT' ? 'COMPLETED' : 'CURRENT';
    }
    if (stepName === 'UNDER_REVIEW') {
      if (status === 'DRAFT') return 'PENDING';
      if (['APPROVED', 'REJECTED', 'PUBLISHED', 'SCORED'].includes(status) || (result && result !== 'PENDING')) {
        return 'COMPLETED';
      }
      return 'CURRENT';
    }
    if (stepName === 'RESULT') {
      if (['APPROVED', 'REJECTED', 'PUBLISHED'].includes(status) || (result && result !== 'PENDING')) return 'COMPLETED';
      if (status === 'SCORED' || status === 'UNDER_REVIEW') return 'CURRENT';
      return 'PENDING';
    }
    return 'PENDING';
  };

  const formatTime = (isoString: string | null) => {
    if (!isoString) return '';
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoString));
  };

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="student-dashboard-title" className="space-y-8">
          {/* Welcome Banner */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-gradient-to-r from-[#002b6b] to-[#395ca5] text-white p-6 rounded-2xl shadow-md">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#d9e2ff]">Xin chào, sinh viên</span>
              <h1 id="student-dashboard-title" className="font-[family-name:var(--font-hanken)] text-[24px] font-bold sm:text-[32px] mt-1">
                {user?.name}
              </h1>
              <p className="text-sm mt-1 text-[#e9efff] opacity-90">
                {isEnrolled ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <GraduationCap className="size-4" /> Kỹ sư tài năng · Đã gia nhập chương trình (Trúng tuyển)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="size-4" /> Ứng viên tự do · Đang tham gia xét tuyển KSTN
                  </span>
                )}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/dashboard/achievements">
                <Button className="bg-white text-[#002b6b] hover:bg-slate-100 h-10 px-4 text-xs font-semibold">
                  Quản lý thành tích ({achievements.length})
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left: Progression & active cycle */}
            <div className="lg:col-span-2 space-y-6">
              {/* Application tracker */}
              <div className={`${cardClassName} p-5`}>
                <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
                  <FileCheck2 className="size-5 text-[#002b6b]" />
                  Tiến độ hồ sơ xét tuyển
                </h2>

                {activeApp ? (
                  <div className="space-y-6">
                    {/* Visual stepper */}
                    <div className="relative flex justify-between items-center max-w-xl mx-auto py-4">
                      {/* Connector Line */}
                      <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-slate-200 -z-10" />

                      {/* Step 1: Draft */}
                      <div className="flex flex-col items-center">
                        <span
                          className={`size-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            getStepStatus('DRAFT') === 'COMPLETED'
                              ? 'bg-[#0b6b3e] text-white'
                              : 'bg-[#002b6b] text-white'
                          }`}
                        >
                          v1
                        </span>
                        <span className="text-xs mt-1.5 font-medium text-slate-700">Lưu nháp</span>
                      </div>

                      {/* Step 2: Submitted */}
                      <div className="flex flex-col items-center">
                        <span
                          className={`size-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            getStepStatus('SUBMITTED') === 'COMPLETED'
                              ? 'bg-[#0b6b3e] text-white'
                              : getStepStatus('SUBMITTED') === 'CURRENT'
                                ? 'bg-[#002b6b] text-white animate-pulse'
                                : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          v2
                        </span>
                        <span className="text-xs mt-1.5 font-medium text-slate-700">Đã nộp</span>
                      </div>

                      {/* Step 3: Under review */}
                      <div className="flex flex-col items-center">
                        <span
                          className={`size-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            getStepStatus('UNDER_REVIEW') === 'COMPLETED'
                              ? 'bg-[#0b6b3e] text-white'
                              : getStepStatus('UNDER_REVIEW') === 'CURRENT'
                                ? 'bg-[#002b6b] text-white animate-pulse'
                                : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          v3
                        </span>
                        <span className="text-xs mt-1.5 font-medium text-slate-700">Thẩm định</span>
                      </div>

                      {/* Step 4: Result */}
                      <div className="flex flex-col items-center">
                        <span
                          className={`size-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            getStepStatus('RESULT') === 'COMPLETED'
                              ? 'bg-[#0b6b3e] text-white'
                              : getStepStatus('RESULT') === 'CURRENT'
                                ? 'bg-[#002b6b] text-white animate-pulse'
                                : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          v4
                        </span>
                        <span className="text-xs mt-1.5 font-medium text-slate-700">Kết quả</span>
                      </div>
                    </div>

                    {/* Final Result Celebration Card if Admitted/Promoted */}
                    {activeApp.result && activeApp.result !== 'PENDING' && (
                      <div className={`p-4 rounded-xl border flex items-start gap-3.5 ${
                        activeApp.result === 'ADMITTED' || activeApp.result === 'PROMOTED'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : activeApp.result === 'RETAINED'
                          ? 'bg-[#fff0cb] border-[#e6b800] text-[#7a5900]'
                          : 'bg-red-50 border-red-200 text-red-700'
                      }`}>
                        <Award className="size-6 shrink-0 mt-0.5 text-emerald-600" />
                        <div>
                          <p className="font-bold text-sm">
                            {activeApp.result === 'ADMITTED' && '🎉 CHÚC MỪNG BẠN ĐÃ TRÚNG TUYỂN VÀO LỚP KỸ SƯ TÀI NĂNG (KSTN)!'}
                            {activeApp.result === 'PROMOTED' && '🎉 CHÚC MỪNG BẠN ĐÃ ĐƯỢC DUYỆT LÊN LỚP KỸ SƯ TÀI NĂNG!'}
                            {activeApp.result === 'NOT_ADMITTED' && 'Kết quả xét tuyển: Không trúng tuyển.'}
                            {activeApp.result === 'RETAINED' && 'Kết quả xét tuyển: Lưu ban KSTN.'}
                          </p>
                          <p className="mt-1 text-xs opacity-90">
                            {activeApp.result === 'ADMITTED' && 'Hội đồng xét tuyển đã phê duyệt kết quả trúng tuyển nhập học của bạn. Danh tính sinh viên KSTN đã được ghi nhận trên hệ thống.'}
                            {activeApp.result === 'PROMOTED' && 'Hội đồng xét tuyển đã phê duyệt lên lớp KSTN thành công.'}
                            {activeApp.result === 'NOT_ADMITTED' && 'Rất tiếc hồ sơ của bạn chưa đủ điều kiện trúng tuyển trong đợt này.'}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Timeline status info card */}
                    <div className="mt-4 bg-slate-50 p-4 rounded-xl border border-slate-200/60">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Trạng thái hồ sơ</span>
                        <span className="text-xs text-slate-500">Cập nhật: {formatTime(activeApp.updatedAt)}</span>
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        {activeApp.result === 'ADMITTED' ? (
                          <div className="bg-[#d7f5e5] text-[#0b6b3e] px-2.5 py-1 rounded-md text-xs font-bold">Trúng tuyển KSTN</div>
                        ) : activeApp.status === 'NEEDS_SUPPLEMENT' ? (
                          <div className="bg-[#fff0cb] text-[#7a5900] px-2.5 py-1 rounded-md text-xs font-bold">Yêu cầu bổ sung</div>
                        ) : activeApp.status === 'SUBMITTED' ? (
                          <div className="bg-[#e9efff] text-[#002b6b] px-2.5 py-1 rounded-md text-xs font-bold">Đã nộp hồ sơ</div>
                        ) : activeApp.status === 'APPROVED' ? (
                          <div className="bg-[#d7f5e5] text-[#0b6b3e] px-2.5 py-1 rounded-md text-xs font-bold">Đạt yêu cầu</div>
                        ) : activeApp.status === 'REJECTED' ? (
                          <div className="bg-[#ffdada] text-red-600 px-2.5 py-1 rounded-md text-xs font-bold">Không đạt</div>
                        ) : (
                          <div className="bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md text-xs font-bold">{activeApp.status}</div>
                        )}
                        <span className="text-sm font-medium text-slate-700">
                          {activeApp.result === 'ADMITTED' && 'Hồ sơ đã được Hội đồng phê duyệt nhập học vào lớp KSTN.'}
                          {!activeApp.result && activeApp.status === 'DRAFT' && 'Hồ sơ nháp đã được lưu, vui lòng nhấn nộp để xét duyệt.'}
                          {!activeApp.result && activeApp.status === 'SUBMITTED' && 'Hồ sơ đang xếp hàng chờ thầy cô thẩm định.'}
                          {!activeApp.result && activeApp.status === 'UNDER_REVIEW' && 'Hội đồng đang thẩm định tài liệu minh chứng.'}
                          {!activeApp.result && activeApp.status === 'NEEDS_SUPPLEMENT' && 'Tài liệu minh chứng chưa đạt chuẩn. Vui lòng bổ sung.'}
                          {!activeApp.result && activeApp.status === 'APPROVED' && 'Chúc mừng! Hồ sơ KSTN của bạn đã được duyệt thông qua.'}
                        </span>
                      </div>
                    </div>

                    {/* Needs supplement warning banner */}
                    {activeApp.status === 'NEEDS_SUPPLEMENT' && (
                      <div className="flex items-start gap-3 border border-[#ffb4ab] bg-[#ffdad6] p-4 rounded-xl text-xs text-[#93000a]">
                        <AlertTriangle className="size-5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-sm">Cần bổ sung hồ sơ gấp!</p>
                          <p className="mt-1 text-slate-700">Thầy cô yêu cầu chỉnh sửa hoặc tải lên tài liệu minh chứng mới cho hồ sơ của bạn.</p>
                          <Link href="/dashboard/cycles" className="mt-2.5 inline-block">
                            <Button className="bg-[#ba1a1a] text-white hover:bg-[#93000a] h-8 text-xs font-semibold px-3">
                              Sửa đổi & Nộp lại ngay
                            </Button>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 border border-dashed rounded-xl">
                    <FileText className="size-8 mx-auto text-slate-400 mb-2" />
                    <p className="text-sm">Bạn chưa tạo hồ sơ cho đợt xét tuyển này.</p>
                    {activeCycle && (
                      <Link href="/dashboard/cycles" className="mt-3 inline-block">
                        <Button className="bg-[#002b6b] text-white hover:bg-[#1a428a] h-9 text-xs font-semibold">
                          Tạo hồ sơ ngay
                        </Button>
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Active cycle information card */}
            <div className="lg:col-span-1">
              <div className={`${cardClassName} p-5 space-y-4`}>
                <h3 className="font-bold text-slate-800 text-base flex items-center gap-2 border-b pb-2">
                  <Calendar className="size-5 text-[#002b6b]" />
                  Đợt xét tuyển hiện tại
                </h3>

                {activeCycle ? (
                  <div className="space-y-4">
                    <div>
                      <span className="text-[10px] font-bold bg-[#e9efff] text-[#002b6b] px-2 py-0.5 rounded-sm">
                        {activeCycle.type === 'ADMISSION'
                          ? 'Xét tuyển'
                          : activeCycle.type === 'SUPPLEMENTARY_RECRUITMENT'
                            ? 'Tuyển bổ sung'
                            : 'Xét lên lớp'}
                      </span>
                      <h4 className="font-bold text-sm text-slate-800 mt-1.5">{activeCycle.name}</h4>
                    </div>

                    <div className="space-y-2.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>Bắt đầu nộp:</span>
                        <span className="font-semibold text-slate-800">{formatTime(activeCycle.applicationStartAt)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Hạn cuối nộp:</span>
                        <span className="font-semibold text-slate-800">{formatTime(activeCycle.applicationEndAt)}</span>
                      </div>
                    </div>

                    {!activeApp && (
                      <Link href="/dashboard/cycles" className="w-full block">
                        <Button className="w-full bg-[#0b6b3e] hover:bg-[#07522f] text-white text-xs h-10 font-semibold mt-2">
                          Tiến hành nộp hồ sơ
                        </Button>
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-sm text-slate-400">
                    Hiện tại không có đợt xét tuyển nào đang mở.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function DashboardContent() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="dashboard-title" className="space-y-8">
          <div>
            <h1
              id="dashboard-title"
              className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10 text-[#002b6b]"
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
      {() => (isStudent ? <StudentDashboardContent /> : <DashboardContent />)}
    </DashboardSession>
  );
}
