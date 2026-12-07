'use client';

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarRange,
  Clock,
  GraduationCap,
  House,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import type { MyClassInfo } from '@/features/programs/types/programs.types';
import { cn, formatDate } from '@/lib/utils';

export interface StudentDashboardBannersProps {
  activeCycles?: ActiveCycle[];
  applications?: StudentApplication[];
  canDeclareAchievement?: boolean;
  myClassInfo?: MyClassInfo | null;
  user?: {
    avatarUrl?: string | null;
    institutionalCode?: string | null;
    name?: string | null;
  } | null;
}

export function StudentDashboardBanners({
  activeCycles = [],
  applications = [],
  canDeclareAchievement = true,
  myClassInfo,
  user,
}: StudentDashboardBannersProps) {
  const openCycles = activeCycles.filter((c) => !c.isExpired);

  // 1. Hồ sơ cần bổ sung (Ưu tiên cao nhất)
  const supplementApp = applications.find((app) => app.status === 'NEEDS_SUPPLEMENT');

  // 2. Kiểm tra sinh viên có lớp
  const myClass = myClassInfo?.class;
  const hasClass =
    Boolean(myClass) ||
    applications.some(
      (app) =>
        app.status === 'CLASS_ASSIGNED' || app.status === 'CONTINUED' || app.status === 'COMPLETED',
    );

  // 3. Đợt cần nộp lên lớp hoặc xét hoàn thành (dành cho sinh viên đã có quá trình / đang học)
  const isProgressionCycle = (c: ActiveCycle) =>
    c.type === 'PROMOTION' ||
    c.type === 'COMPLETION' ||
    c.name.toLowerCase().includes('lên lớp') ||
    c.name.toLowerCase().includes('hoàn thành');

  const progressionCycle = openCycles.find((c) => {
    if (!isProgressionCycle(c)) {
      return false;
    }
    const existingApp = applications.find((a) => a.cycleId.toLowerCase() === c.id.toLowerCase());
    // Cần nộp nếu chưa có hồ sơ hoặc đang ở trạng thái DRAFT
    return !existingApp || existingApp.status === 'DRAFT';
  });

  const progressionApp = progressionCycle
    ? applications.find((a) => a.cycleId.toLowerCase() === progressionCycle.id.toLowerCase())
    : null;

  // 4. Đợt xét tuyển đầu vào (dành cho sinh viên chưa có lớp)
  const openAdmissionCycle =
    openCycles.find((c) => {
      if (isProgressionCycle(c)) {
        return false;
      }
      const existingApp = applications.find((a) => a.cycleId.toLowerCase() === c.id.toLowerCase());
      return !existingApp || existingApp.status === 'DRAFT';
    }) ??
    openCycles[0] ??
    activeCycles[0];

  const admissionApp = openAdmissionCycle
    ? applications.find((a) => a.cycleId.toLowerCase() === openAdmissionCycle.id.toLowerCase())
    : null;

  return (
    <section aria-label="Tổng quan sinh viên" className="space-y-4">
      {/* 1. Header Row: Identity & Primary Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="text-accent flex items-center gap-2 font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight sm:text-2xl">
            <House aria-hidden="true" className="size-5 shrink-0 sm:size-6" />
            <span>Cổng sinh viên</span>
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            {user?.name ? (
              <span>
                Xin chào, <strong className="font-semibold text-slate-800">{user.name}</strong>
              </span>
            ) : (
              'Theo dõi tình trạng xét tuyển và minh chứng thành tích cá nhân.'
            )}
          </p>
        </div>

        {/* Action buttons: Hidden on mobile, visible on sm+ screens */}
        <div className="hidden items-center gap-2 sm:flex">
          {canDeclareAchievement ? (
            <Link
              href="/dashboard/achievements"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'sm' }),
                'h-8.5 gap-1.5 px-3 text-xs font-medium',
              )}
            >
              <BookOpen aria-hidden="true" className="size-3.5 text-slate-500" />
              <span>Khai báo minh chứng</span>
            </Link>
          ) : null}
          <Link
            href="/dashboard/cycles"
            className={cn(
              buttonVariants({ variant: 'navy', size: 'sm' }),
              'h-8.5 gap-1.5 px-3 text-xs font-semibold shadow-xs',
            )}
          >
            <CalendarRange aria-hidden="true" className="size-3.5" />
            <span>Đợt xét tuyển</span>
            <ArrowRight aria-hidden="true" className="size-3" />
          </Link>
        </div>
      </div>

      {/* 2. Main Academic Status Hero - Dynamic Banner */}
      <article className="border-line bg-surface relative flex flex-col justify-between rounded-2xl border p-4 shadow-xs sm:p-5">
        {/* Case 1: Cần bổ sung minh chứng */}
        {supplementApp ? (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <AlertTriangle aria-hidden="true" className="size-3 text-amber-600" />
              <span>Cần bổ sung hồ sơ</span>
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-hanken)] text-base font-bold text-slate-900 sm:text-lg">
                {supplementApp.cycleName || 'Hồ sơ xét tuyển KSTN'}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Hội đồng yêu cầu cập nhật lại hồ sơ hoặc bổ sung minh chứng còn thiếu trước khi tiếp
                tục xét duyệt.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Link
                href={`/dashboard/applications?id=${encodeURIComponent(supplementApp.id ?? supplementApp.cycleId)}&cycleId=${encodeURIComponent(supplementApp.cycleId)}`}
                className="bg-accent hover:bg-accent-strong inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                <span>Bổ sung hồ sơ ngay</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </div>
        ) : progressionCycle ? (
          /* Case 2: Có đợt xét lên lớp hoặc xét hoàn thành cần nộp */
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
              <Clock aria-hidden="true" className="size-3 text-blue-600" />
              <span>
                {progressionCycle.type === 'COMPLETION' ||
                progressionCycle.name.toLowerCase().includes('hoàn thành')
                  ? 'Đang mở xét hoàn thành'
                  : 'Đang mở xét lên lớp'}
              </span>
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-hanken)] text-base font-bold text-slate-900 sm:text-lg">
                {progressionCycle.name}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Đợt xét đang tiếp nhận hồ sơ đánh giá. Hạn chót:{' '}
                {formatDate(progressionCycle.applicationEndAt)}.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Link
                href={
                  progressionApp?.id
                    ? `/dashboard/applications?id=${encodeURIComponent(progressionApp.id)}&cycleId=${encodeURIComponent(progressionCycle.id)}`
                    : `/dashboard/applications?cycleId=${encodeURIComponent(progressionCycle.id)}`
                }
                className="bg-accent hover:bg-accent-strong inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                <span>Đến hồ sơ</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </div>
        ) : hasClass ? (
          /* Case 3: Đã có lớp học -> Banner Xem lớp của tôi */
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              <GraduationCap aria-hidden="true" className="size-3.5 text-emerald-600" />
              <span>Lớp Kỹ sư Tài năng</span>
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-hanken)] text-base font-bold text-slate-900 sm:text-lg">
                {myClass?.name
                  ? `${myClass.name}${myClass.code ? ` (${myClass.code})` : ''}`
                  : 'Lớp Kỹ sư Tài năng của bạn'}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                {myClassInfo?.program?.name ? `Chương trình: ${myClassInfo.program.name}. ` : ''}
                Bạn đang là sinh viên chính thức của lớp Kỹ sư Tài năng. Xem danh sách thành viên,
                ban cán sự và sơ đồ lớp.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Link
                href="/dashboard/my-class"
                className="bg-accent hover:bg-accent-strong inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                <UsersRound aria-hidden="true" className="size-3.5" />
                <span>Xem lớp của tôi</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </div>
        ) : openAdmissionCycle ? (
          /* Case 4: Hiển thị đợt xét tuyển */
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
              <Clock aria-hidden="true" className="size-3 text-blue-600" />
              <span>{openAdmissionCycle.isExpired ? 'Đợt xét tuyển' : 'Đang mở nhận hồ sơ'}</span>
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-hanken)] text-base font-bold text-slate-900 sm:text-lg">
                {openAdmissionCycle.name}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                {openAdmissionCycle.isExpired
                  ? 'Đợt xét tuyển đang trong quá trình đánh giá và thẩm định kết quả.'
                  : `Chương trình đang tiếp nhận hồ sơ đăng ký. Hạn chót: ${formatDate(openAdmissionCycle.applicationEndAt)}.`}
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Link
                href={
                  admissionApp?.id
                    ? `/dashboard/applications?id=${encodeURIComponent(admissionApp.id)}&cycleId=${encodeURIComponent(openAdmissionCycle.id)}`
                    : `/dashboard/applications?cycleId=${encodeURIComponent(openAdmissionCycle.id)}`
                }
                className="bg-accent hover:bg-accent-strong inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
              >
                <span>Đến hồ sơ</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          /* Case 5: Fallback tổng quan */
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              <span>Chương trình KSTN</span>
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-hanken)] text-base font-bold text-slate-900 sm:text-lg">
                Kỹ sư Tài năng Khoa Công nghệ Thông tin
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                Đào tạo chất lượng cao dành cho sinh viên xuất sắc. Chuẩn bị minh chứng thành tích
                và theo dõi các đợt xét tuyển.
              </p>
            </div>
            <div className="flex justify-end pt-2">
              <Link
                href="/dashboard/cycles"
                className="bg-surface-2 hover:bg-surface-3 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors"
              >
                <span>Khám phá các đợt tuyển</span>
                <ArrowRight aria-hidden="true" className="size-3.5 text-slate-500" />
              </Link>
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
