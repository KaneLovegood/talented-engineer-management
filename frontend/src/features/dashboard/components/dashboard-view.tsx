'use client';

import {
  BarChart3,
  Bell,
  ClipboardClock,
  ClipboardList,
  FileCheck2,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  House,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Megaphone,
  Settings,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';

import { DashboardSession } from '@/features/auth/components/dashboard-session';

interface Metric {
  label: string;
  value: string;
  icon: LucideIcon;
  iconClassName: string;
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
    label: 'Hồ sơ chờ xử lý',
    value: '125',
    icon: ClipboardClock,
    iconClassName: 'bg-[#e6e5e1] text-[#342e22]',
    valueClassName: 'text-[#342e22]',
  },
  {
    label: 'Sinh viên trúng tuyển',
    value: '88',
    icon: FileCheck2,
    iconClassName: 'bg-[#e0e3e6] text-[#191c1e]',
    valueClassName: 'text-[#0b6b3e]',
  },
];

const activities = [
  {
    text: 'Admin Nguyễn Văn A đã phê duyệt danh sách trúng tuyển đợt 1.',
    time: 'Hôm nay, 14:30',
    dot: 'bg-[#002b6b]',
  },
  {
    text: 'Giảng viên Trần Thị B đã hoàn thành đánh giá 45 hồ sơ ngành Cơ điện tử.',
    time: 'Hôm qua, 09:15',
    dot: 'bg-[#4d6265]',
  },
  {
    text: 'Hệ thống tự động sao lưu dữ liệu tuyển sinh khóa 2023.',
    time: 'Hôm qua, 00:00',
    dot: 'bg-[#e0e3e6]',
  },
];

const programs = [
  { name: 'Kỹ sư tài năng CNTT', target: 50, received: 142, percent: 100 },
  { name: 'Kỹ sư tài năng Cơ khí', target: 40, received: 28, percent: 70 },
  { name: 'Kỹ sư tài năng Điện - Điện tử', target: 40, received: 35, percent: 87 },
];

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

function AppNavigation({
  onLogout,
  isLoggingOut,
}: {
  onLogout: () => Promise<void>;
  isLoggingOut: boolean;
}) {
  return null;

  const navItems = [
    { icon: House, label: 'Tổng quan hệ thống', active: true },
    { icon: LayoutGrid, label: 'Chương trình', href: '/dashboard/programs' },
    { icon: ClipboardList, label: 'Tiêu chí đánh giá', href: '/dashboard/evaluation-criteria' },
    { icon: FolderKanban, label: 'Hồ sơ' },
    { icon: BarChart3, label: 'Báo cáo' },
  ];

  return (
    <>
      <aside className="fixed top-16 bottom-0 left-0 z-30 hidden w-16 border-r border-[#c4c6d2]/70 bg-[#f2f4f7] lg:flex lg:flex-col lg:items-center lg:justify-between lg:py-6">
        <nav aria-label="Điều hướng chính" className="flex flex-col items-center gap-4">
          {navItems.map(({ icon: Icon, label, active, href }) =>
            href ? (
              <Link
                key={label}
                href={href}
                title={label}
                aria-label={label}
                className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
              >
                <Icon aria-hidden="true" className="size-5" />
              </Link>
            ) : (
              <span
                key={label}
                title={label}
                aria-label={label}
                className={`grid size-10 place-items-center rounded-lg ${active ? 'bg-[#1a428a] text-white shadow-sm' : 'text-[#728287]'}`}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
            ),
          )}
        </nav>
        <div className="flex flex-col items-center gap-4">
          <span
            title="Cài đặt"
            aria-label="Cài đặt"
            className="grid size-10 place-items-center rounded-lg text-[#728287]"
          >
            <Settings aria-hidden="true" className="size-5" />
          </span>
          <button
            type="button"
            aria-label="Đăng xuất"
            disabled={isLoggingOut}
            onClick={() => void onLogout()}
            className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut aria-hidden="true" className="size-5" />
          </button>
        </div>
      </aside>

      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#c4c6d2]/70 bg-white px-4 lg:hidden"
      >
        <a
          href="/dashboard"
          aria-current="page"
          className="grid size-10 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <House aria-hidden="true" className="size-5" />
          <span className="sr-only">Tổng quan hệ thống</span>
        </a>
        <Link
          href="/dashboard/programs"
          aria-label="Chương trình"
          className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <LayoutGrid aria-hidden="true" className="size-5" />
        </Link>
        <span
          aria-label="Cài đặt"
          className="grid size-10 place-items-center rounded-lg text-[#728287]"
        >
          <Settings aria-hidden="true" className="size-5" />
        </span>
        <button
          type="button"
          aria-label="Đăng xuất"
          disabled={isLoggingOut}
          onClick={() => void onLogout()}
          className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:opacity-50"
        >
          <LogOut aria-hidden="true" className="size-5" />
        </button>
      </nav>
    </>
  );
}

function DashboardContent({
  userName,
  onLogout,
  isLoggingOut,
}: {
  userName: string;
  onLogout: () => Promise<void>;
  isLoggingOut: boolean;
}) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-20 text-[#191c1e] lg:pb-0">
      <header
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-30 flex hidden h-16 items-center border-b border-[#c4c6d2]/70 bg-[#f7f9fc]"
      >
        <a
          href="/dashboard"
          className="flex h-full min-w-0 flex-1 items-center gap-3 px-4 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 focus-visible:ring-inset lg:max-w-[380px] lg:flex-none"
        >
          <img
            src="/login/logo.webp"
            alt="Logo IUH"
            className="h-14 w-[132px] shrink-0 object-contain"
          />
          <span className="min-w-0 font-[family-name:var(--font-hanken)] text-[16px] leading-5 font-bold tracking-[-0.02em] text-[#002b6b] sm:text-[20px] sm:leading-6">
            Quản lý Kỹ sư tài năng
          </span>
        </a>
        <nav
          aria-label="Điều hướng đầu trang"
          className="ml-auto flex h-full shrink-0 items-center gap-3 pr-3 text-sm text-[#434651] sm:gap-5 sm:pr-8"
        >
          <a
            href="/dashboard"
            aria-current="page"
            className="hidden h-full items-center border-b-2 border-[#002b6b] font-semibold text-[#002b6b] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 focus-visible:ring-inset sm:flex"
          >
            Trang chủ
          </a>
          <Link
            href="/dashboard/programs"
            className="hidden h-full items-center outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 focus-visible:ring-inset sm:flex"
          >
            Quản lý chương trình
          </Link>
          <span aria-label="Thông báo" className="grid size-10 place-items-center rounded-lg">
            <Bell aria-hidden="true" className="size-5" />
          </span>
          <span
            aria-label="Trợ giúp"
            className="hidden size-10 place-items-center rounded-lg md:grid"
          >
            <HelpCircle aria-hidden="true" className="size-5" />
          </span>
          <span aria-label={`Tài khoản ${userName}`} className="rounded-full">
            <img
              src="/dashboard/admin-avatar.png"
              alt=""
              className="size-8 rounded-full object-cover"
            />
          </span>
        </nav>
      </header>

      <AppNavigation onLogout={onLogout} isLoggingOut={isLoggingOut} />

      <div className="pt-16 lg:pl-16">
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
          <section aria-labelledby="dashboard-title" className="space-y-8">
            <div>
              <h1
                id="dashboard-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10"
              >
                Tổng quan hệ thống
              </h1>
              <p className="mt-2 text-sm leading-5 text-[#434651]">
                Theo dõi nhanh tình hình chương trình học nâng cao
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
                    <div className="relative grid size-48 place-items-center rounded-full bg-[conic-gradient(#214a96_0deg_216deg,#d0e7ea_216deg_270deg,#e0e3e6_270deg_360deg)]">
                      <div className="absolute size-[154px] rounded-full bg-white" />
                      <div className="relative text-center">
                        <p className="font-[family-name:var(--font-hanken)] text-2xl leading-8 font-semibold">
                          60%
                        </p>
                        <p className="text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651]">
                          Hoàn thành
                        </p>
                      </div>
                    </div>
                  </div>
                  <ul className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[13px] leading-[18px] text-[#434651]">
                    <li className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#214a96]" />
                      Đã đánh giá
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#d0e7ea]" />
                      Chờ đánh giá
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#e0e3e6]" />
                      Cần bổ sung
                    </li>
                  </ul>
                </article>

                <article className={`${cardClassName} p-5`}>
                  <h2 className="text-lg leading-6 font-semibold">Thông báo gần đây</h2>
                  <div className="mt-4 divide-y divide-[#e6e8eb]">
                    <div className="flex gap-3 py-3 first:pt-0">
                      <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-[#edf2fa] text-[#002b6b]">
                        <HelpCircle aria-hidden="true" className="size-4" />
                      </span>
                      <div>
                        <h3 className="text-sm leading-5 font-semibold">
                          Hệ thống đã mở đợt tuyển sinh mới
                        </h3>
                        <p className="mt-1 text-[13px] leading-[18px] text-[#434651]">
                          Đợt tuyển sinh kỳ Thu 2024 đã được kích hoạt. Hạn nộp hồ sơ đến 30/08.
                        </p>
                        <p className="mt-2 text-[12px] leading-4 font-medium tracking-[0.05em] text-[#747782]">
                          2 giờ trước
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-3 py-4 pb-0">
                      <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-[#f2f7f7] text-[#4d6265]">
                        <UsersRound aria-hidden="true" className="size-4" />
                      </span>
                      <div>
                        <h3 className="text-sm leading-5 font-semibold">
                          Cập nhật tiêu chí đánh giá Kỹ sư tài năng CNTT
                        </h3>
                        <p className="mt-1 text-[13px] leading-[18px] text-[#434651]">
                          Ban đào tạo đã cập nhật thang điểm phụ cho các chứng chỉ quốc tế.
                        </p>
                        <p className="mt-2 text-[12px] leading-4 font-medium tracking-[0.05em] text-[#747782]">
                          1 ngày trước
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              <div className="space-y-6 xl:col-span-7">
                <article className={`${cardClassName} p-5`}>
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-lg leading-6 font-semibold">Hoạt động gần đây</h2>
                    <a
                      href="#programs"
                      className="text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#002b6b] outline-none hover:underline focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
                    >
                      XEM TẤT CẢ
                    </a>
                  </div>
                  <ol className="mt-6 space-y-5 border-l border-[#d8dadd] pl-4">
                    {activities.map((activity) => (
                      <li key={activity.text} className="relative">
                        <span
                          className={`absolute top-1.5 -left-[21px] size-2 rounded-full ring-4 ring-white ${activity.dot}`}
                        />
                        <p className="text-sm leading-5 font-semibold">{activity.text}</p>
                        <p className="mt-1 text-[13px] leading-[18px] text-[#747782]">
                          {activity.time}
                        </p>
                      </li>
                    ))}
                  </ol>
                </article>

                <article id="programs" className={`${cardClassName} p-5`}>
                  <h2 className="text-lg leading-6 font-semibold">Chương trình nổi bật</h2>
                  <div className="mt-6 space-y-6">
                    {programs.map((program) => (
                      <div key={program.name}>
                        <div className="flex items-end justify-between gap-4">
                          <div>
                            <h3 className="text-sm leading-5 font-semibold">{program.name}</h3>
                            <p className="text-[13px] leading-[18px] text-[#434651]">
                              Chỉ tiêu: {program.target} | Đã nhận: {program.received} hồ sơ
                            </p>
                          </div>
                          {program.percent === 100 ? (
                            <span className="rounded-md bg-[#edf2fa] px-2 py-1 text-[12px] leading-4 font-semibold text-[#002b6b]">
                              Vượt chỉ tiêu
                            </span>
                          ) : (
                            <span className="text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#4d6265]">
                              {program.percent}%
                            </span>
                          )}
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
      </div>
    </main>
  );
}

export function DashboardView() {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <DashboardContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />
      )}
    </DashboardSession>
  );
}
