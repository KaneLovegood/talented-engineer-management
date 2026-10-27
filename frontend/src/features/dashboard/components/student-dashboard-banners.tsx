import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarRange,
  Clock,
  FileText,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';

import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { formatDate } from '@/lib/utils';

export interface StudentDashboardBannersProps {
  activeCycles?: ActiveCycle[];
  applications?: StudentApplication[];
  user?: {
    avatarUrl?: string | null;
    institutionalCode?: string | null;
    name?: string | null;
  } | null;
}

function renderStatusContent(
  supplementApp: StudentApplication | undefined,
  openCycle: ActiveCycle | undefined,
  pendingApp: StudentApplication | undefined,
) {
  if (supplementApp) {
    return (
      <>
        <div className="flex items-start gap-2.5">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <div className="min-w-0 text-xs">
            <p className="font-semibold text-amber-200">Hồ sơ cần bổ sung minh chứng</p>
            <p className="text-accent-on/80 mt-0.5 line-clamp-1">
              Vui lòng cập nhật minh chứng theo yêu cầu của hội đồng xét tuyển.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/applications"
          className="bg-surface text-accent hover:bg-surface/90 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-xs transition-transform active:scale-95"
        >
          <span>Đi đến hồ sơ</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </>
    );
  }

  if (openCycle) {
    return (
      <>
        <div className="flex items-start gap-2.5">
          <CalendarRange aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-300" />
          <div className="min-w-0 text-xs">
            <p className="line-clamp-1 font-semibold text-emerald-200">Đang mở: {openCycle.name}</p>
            <p className="text-accent-on/80 mt-0.5 flex items-center gap-1">
              <Clock aria-hidden="true" className="size-3" />
              <span>Hạn nộp: {formatDate(openCycle.applicationEndAt)}</span>
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/cycles"
          className="bg-surface text-accent hover:bg-surface/90 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-xs transition-transform active:scale-95"
        >
          <span>Đi đến đợt tuyển</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </>
    );
  }

  if (pendingApp) {
    return (
      <>
        <div className="flex items-start gap-2.5">
          <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-blue-200" />
          <div className="min-w-0 text-xs">
            <p className="font-semibold text-white">1 hồ sơ đang được xét duyệt</p>
            <p className="text-accent-on/80 mt-0.5">
              Hội đồng đang thẩm định hồ sơ xét tuyển của bạn.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/applications"
          className="bg-surface text-accent hover:bg-surface/90 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-xs transition-transform active:scale-95"
        >
          <span>Đi đến hồ sơ</span>
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="flex items-start gap-2.5">
        <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-200" />
        <div className="min-w-0 text-xs">
          <p className="font-semibold text-white">Chương trình Kỹ sư Tài năng IUH</p>
          <p className="text-accent-on/80 mt-0.5">
            Chuẩn bị các minh chứng thành tích cá nhân để sẵn sàng xét tuyển.
          </p>
        </div>
      </div>
      <Link
        href="/dashboard/cycles"
        className="bg-surface text-accent hover:bg-surface/90 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-xs transition-transform active:scale-95"
      >
        <span>Khám phá các đợt tuyển</span>
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </>
  );
}

export function StudentDashboardBanners({
  activeCycles = [],
  applications = [],
  user,
}: StudentDashboardBannersProps) {
  // Ưu tiên trạng thái cần xử lý gấp
  const supplementApp = applications.find((app) => app.status === 'NEEDS_SUPPLEMENT');
  const openCycle = activeCycles.find((cycle) => !cycle.isExpired);
  const pendingApp = applications.find((app) => app.status === 'PENDING');

  return (
    <section aria-label="Tổng quan và Tiện ích sinh viên" className="space-y-4">
      {/* 1. Welcome & Academic Status Card (Sleek IUH Navy) */}
      <article className="bg-accent text-accent-on relative overflow-hidden rounded-2xl p-4 shadow-sm sm:p-6">
        <div className="relative z-10 flex flex-col gap-4">
          {/* Header Row: Greeting & Identity */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-surface/20 text-accent-on grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold backdrop-blur-xs sm:size-11">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'S'}
              </div>
              <div className="min-w-0">
                <h3 className="font-[family-name:var(--font-hanken)] text-base font-bold tracking-tight sm:text-xl">
                  Xin chào, {user?.name ?? 'bạn'} 👋
                </h3>
                <p className="text-accent-on/70 truncate text-xs">
                  {user?.institutionalCode
                    ? `MSSV: ${user.institutionalCode}`
                    : 'Cổng thông tin Kỹ sư Tài năng IUH'}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-xs sm:inline-flex">
              <Award aria-hidden="true" className="size-3.5 text-amber-300" />
              <span>Chương trình KSTN</span>
            </div>
          </div>

          {/* Academic Real-time Status Box (Single "Đi đến" action button) */}
          <div className="border-accent-on/15 flex flex-col justify-between gap-3 rounded-xl border bg-white/10 p-3.5 backdrop-blur-xs sm:flex-row sm:items-center">
            {renderStatusContent(supplementApp, openCycle, pendingApp)}
          </div>
        </div>

        {/* Background Decorative Medal Watermark */}
        <Award
          aria-hidden="true"
          className="text-surface/10 pointer-events-none absolute -right-4 -bottom-4 size-36"
        />
      </article>

      {/* 2. Feature Grid (Lưới phím tắt 4 cột OneUni) */}
      <article
        aria-label="Tiện ích học vụ nhanh"
        className="border-line bg-surface rounded-2xl border p-3.5 shadow-xs sm:p-5"
      >
        <h4 className="text-fg-muted mb-3 text-[11px] font-semibold tracking-wider uppercase sm:text-xs">
          Tiện ích sinh viên
        </h4>
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          <Link
            href="/dashboard/cycles"
            className="group focus-visible:ring-accent/40 flex flex-col items-center gap-1.5 rounded-xl p-1 text-center transition-transform outline-none focus-visible:ring-2 active:scale-95"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-2xs transition-transform group-hover:scale-105 sm:size-12 dark:bg-blue-950/40 dark:text-blue-400">
              <CalendarRange aria-hidden="true" className="size-5 sm:size-5.5" />
            </div>
            <span className="text-fg group-hover:text-accent line-clamp-2 text-[11px] leading-tight font-medium sm:text-xs">
              Đợt tuyển
            </span>
          </Link>

          <Link
            href="/dashboard/applications"
            className="group focus-visible:ring-accent/40 flex flex-col items-center gap-1.5 rounded-xl p-1 text-center transition-transform outline-none focus-visible:ring-2 active:scale-95"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-2xs transition-transform group-hover:scale-105 sm:size-12 dark:bg-emerald-950/40 dark:text-emerald-400">
              <FileText aria-hidden="true" className="size-5 sm:size-5.5" />
            </div>
            <span className="text-fg group-hover:text-accent line-clamp-2 text-[11px] leading-tight font-medium sm:text-xs">
              Hồ sơ của tôi
            </span>
          </Link>

          <Link
            href="/dashboard/achievements"
            className="group focus-visible:ring-accent/40 flex flex-col items-center gap-1.5 rounded-xl p-1 text-center transition-transform outline-none focus-visible:ring-2 active:scale-95"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 shadow-2xs transition-transform group-hover:scale-105 sm:size-12 dark:bg-amber-950/40 dark:text-amber-400">
              <Award aria-hidden="true" className="size-5 sm:size-5.5" />
            </div>
            <span className="text-fg group-hover:text-accent line-clamp-2 text-[11px] leading-tight font-medium sm:text-xs">
              Minh chứng
            </span>
          </Link>

          <Link
            href="/dashboard/my-class"
            className="group focus-visible:ring-accent/40 flex flex-col items-center gap-1.5 rounded-xl p-1 text-center transition-transform outline-none focus-visible:ring-2 active:scale-95"
          >
            <div className="flex size-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-2xs transition-transform group-hover:scale-105 sm:size-12 dark:bg-indigo-950/40 dark:text-indigo-400">
              <Users aria-hidden="true" className="size-5 sm:size-5.5" />
            </div>
            <span className="text-fg group-hover:text-accent line-clamp-2 text-[11px] leading-tight font-medium sm:text-xs">
              Lớp của tôi
            </span>
          </Link>
        </div>
      </article>
    </section>
  );
}
