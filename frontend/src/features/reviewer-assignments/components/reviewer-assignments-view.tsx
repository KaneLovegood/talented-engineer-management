'use client';

import {
  BarChart3,
  Bell,
  ClipboardList,
  FolderKanban,
  HelpCircle,
  House,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Search,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface NavigationItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface Application {
  faculty: string;
  id: string;
  lecturer: string;
  name: string;
  status: 'Chờ phân công' | 'Đang đánh giá';
}

const navigationItems: NavigationItem[] = [
  { href: '/dashboard', icon: House, label: 'Tổng quan hệ thống' },
  { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
  { href: '/dashboard/evaluation-criteria', icon: ClipboardList, label: 'Tiêu chí đánh giá' },
  { href: '#applications', icon: FolderKanban, label: 'Hồ sơ' },
  { href: '#reports', icon: BarChart3, label: 'Báo cáo' },
];

const applications: Application[] = [
  {
    id: '20123456',
    name: 'Nguyễn Văn A',
    faculty: 'Khoa học Máy tính',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123457',
    name: 'Trần Thị B',
    faculty: 'Kỹ thuật Phần mềm',
    status: 'Chờ phân công',
    lecturer: '-',
  },
  {
    id: '20123458',
    name: 'Lê Văn C',
    faculty: 'Hệ thống Thông tin',
    status: 'Đang đánh giá',
    lecturer: 'TS. Nguyễn Hữu D',
  },
  {
    id: '20123459',
    name: 'Phạm Thị E',
    faculty: 'Khoa học Máy tính',
    status: 'Đang đánh giá',
    lecturer: 'PGS. Trần Văn F',
  },
];

function AppNavigation({
  isLoggingOut,
  onLogout,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
}) {
  return null;

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-16 border-r border-[#c4c6d2] bg-[#eceef1] lg:flex lg:flex-col lg:items-center">
        <nav
          aria-label="Điều hướng chính"
          className="mt-18 flex w-full flex-col items-center gap-4 px-2"
        >
          {navigationItems.map(({ href, icon: Icon, label }) => {
            const isActive = href === '/dashboard';
            const className = `grid size-10 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? 'border-l-4 border-[#002b6b] bg-[#1a428a] pl-1 text-white shadow-sm' : 'text-[#728287] hover:bg-[#e0e3e6] hover:text-[#002b6b]'}`;

            return href.startsWith('/') ? (
              <Link
                key={label}
                href={href}
                title={label}
                aria-current={isActive ? 'page' : undefined}
                className={className}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span className="sr-only">{label}</span>
              </Link>
            ) : (
              <a key={label} href={href} title={label} className={className}>
                <Icon aria-hidden="true" className="size-5" />
                <span className="sr-only">{label}</span>
              </a>
            );
          })}
        </nav>
        <div className="mt-auto mb-6 flex flex-col items-center gap-4">
          <button
            type="button"
            aria-label="Cài đặt"
            className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <Settings aria-hidden="true" className="size-5" />
          </button>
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
        {navigationItems.slice(0, 4).map(({ href, icon: Icon, label }) => {
          const isActive = href === '/dashboard';
          const className = `grid size-10 place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? 'bg-[#d9e2ff] text-[#002b6b]' : 'text-[#728287]'}`;
          return href.startsWith('/') ? (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={className}
            >
              <Icon aria-hidden="true" className="size-5" />
              <span className="sr-only">{label}</span>
            </Link>
          ) : (
            <a key={label} href={href} className={className}>
              <Icon aria-hidden="true" className="size-5" />
              <span className="sr-only">{label}</span>
            </a>
          );
        })}
      </nav>
    </>
  );
}

function MetricCard({ accent, label, value }: { accent?: 'danger'; label: string; value: string }) {
  return (
    <article
      className={`relative rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)] ${accent === 'danger' ? 'overflow-hidden' : ''}`}
    >
      <p className="text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651] uppercase">
        {label}
      </p>
      <p
        className={`mt-2 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${accent === 'danger' ? 'text-[#ba1a1a]' : label === 'Tổng giảng viên tham gia' ? 'text-[#002b6b]' : 'text-[#191c1e]'}`}
      >
        {value}
      </p>
      {accent === 'danger' ? <span className="absolute inset-y-0 left-0 w-1 bg-[#ba1a1a]" /> : null}
    </article>
  );
}

function ReviewerAssignmentsContent({
  isLoggingOut,
  onLogout,
  userName,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  userName: string;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['20123456', '20123457']);
  const selectedCount = selectedIds.length;
  const toggleApplication = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((currentId) => currentId !== id) : [...current, id],
    );

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-20 text-[#191c1e] lg:pb-0 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <header
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-30 flex hidden h-16 items-center border-b border-[#c4c6d2] bg-[#f7f9fc] px-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)] lg:left-64 lg:px-8"
      >
        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-2 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <img
            src="/figma-assets/brand-lockup.jpg"
            alt=""
            className="hidden h-8 w-[59px] shrink-0 object-contain sm:block"
          />
          <span className="truncate text-[16px] leading-6 font-bold text-[#002b6b] sm:text-lg">
            Quản lý Kỹ sư tài năng
          </span>
        </Link>
        <nav
          aria-label="Điều hướng đầu trang"
          className="ml-auto flex items-center gap-2 text-sm text-[#434651] sm:gap-6"
        >
          <Link
            href="/dashboard"
            className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block"
          >
            Trang chủ
          </Link>
          <a
            href="#notifications"
            className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block"
          >
            Thông báo
          </a>
          <button
            type="button"
            aria-label="Thông báo"
            className="grid size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <Bell aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Trợ giúp"
            className="hidden size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:grid"
          >
            <HelpCircle aria-hidden="true" className="size-5" />
          </button>
          <span aria-label={`Tài khoản ${userName}`} className="rounded-full">
            <img
              src="/figma-assets/admin-avatar.jpg"
              alt=""
              className="size-8 rounded-full object-cover"
            />
          </span>
        </nav>
      </header>
      <AppNavigation isLoggingOut={isLoggingOut} onLogout={onLogout} />
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section
          aria-labelledby="reviewer-assignments-title"
          className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_264px]"
        >
          <div className="space-y-5">
            <h1
              id="reviewer-assignments-title"
              className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold"
            >
              Phân công giảng viên đánh giá
            </h1>
            <section aria-label="Tổng quan phân công" className="grid gap-5 sm:grid-cols-3">
              <MetricCard label="Tổng giảng viên tham gia" value="15" />
              <MetricCard accent="danger" label="Hồ sơ chưa phân công" value="45" />
              <MetricCard label="Hồ sơ đã phân công" value="80" />
            </section>
            <section
              aria-label="Bộ lọc hồ sơ"
              className="flex flex-wrap items-center gap-4 rounded-xl border border-[#c4c6d2] bg-white p-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)]"
            >
              <SlidersHorizontal aria-hidden="true" className="size-5 text-[#747782]" />
              <select
                defaultValue="Chương trình: Kỹ sư tài năng CNTT"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Chương trình: Kỹ sư tài năng CNTT</option>
                <option>Chương trình: Kỹ sư tài năng Cơ khí</option>
              </select>
              <select
                defaultValue="Đợt tuyển sinh: Học kỳ 1 - 2024"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Đợt tuyển sinh: Học kỳ 1 - 2024</option>
                <option>Đợt tuyển sinh: Học kỳ 2 - 2024</option>
              </select>
              <select
                defaultValue="Trạng thái: Tất cả"
                className="h-10 min-w-0 flex-1 rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              >
                <option>Trạng thái: Tất cả</option>
                <option>Trạng thái: Chờ phân công</option>
                <option>Trạng thái: Đang đánh giá</option>
              </select>
            </section>
            <section
              aria-label="Danh sách hồ sơ"
              className="min-h-[488px] overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[790px] border-collapse text-left">
                  <thead className="border-b border-[#c4c6d2] bg-[#f2f4f7] text-[12px] font-bold tracking-[0.05em] text-[#434651]">
                    <tr>
                      <th scope="col" className="w-12 px-4 py-4">
                        <span className="sr-only">Chọn</span>
                      </th>
                      <th scope="col" className="px-4 py-4">
                        MSSV
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Họ tên
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Khoa
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Trạng thái
                      </th>
                      <th scope="col" className="px-4 py-4">
                        Giảng viên phụ trách
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]">
                    {applications.map((application) => {
                      const isSelected = selectedIds.includes(application.id);
                      return (
                        <tr key={application.id} className={isSelected ? 'bg-[#ffdad6]/10' : ''}>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              aria-label={`Chọn hồ sơ ${application.id}`}
                              checked={isSelected}
                              onChange={() => toggleApplication(application.id)}
                              className="size-[18px] accent-[#002b6b]"
                            />
                          </td>
                          <td className="px-4 py-3 text-sm font-semibold">{application.id}</td>
                          <td className="px-4 py-3 text-sm">{application.name}</td>
                          <td className="px-4 py-3 text-sm text-[#434651]">
                            {application.faculty}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-1 text-[12px] font-semibold ${application.status === 'Chờ phân công' ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#d0e7ea] text-[#53686b]'}`}
                            >
                              {application.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-[#434651]">
                            {application.lecturer}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <aside className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] xl:sticky xl:top-20 xl:self-start">
            <div className="flex items-center justify-between gap-3 border-b border-[#c4c6d2] pb-2">
              <h2 className="text-base leading-6 font-semibold">Phân công giảng viên</h2>
              <span className="rounded bg-[#214a96] px-2 py-1 text-[12px] font-semibold text-white">
                {selectedCount} đã chọn
              </span>
            </div>
            <label className="mt-5 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
              Chọn giảng viên
              <span className="relative mt-2 block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
                />
                <input
                  defaultValue="TS. Nguyễn Hữu D"
                  className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white py-1 pr-3 pl-9 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                />
              </span>
            </label>
            <section
              aria-label="Thông tin giảng viên được chọn"
              className="mt-3 rounded-lg border border-[#c4c6d2] bg-[#f2f4f7] p-4"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-[#1a428a] text-sm text-[#91b1ff]">
                  D
                </span>
                <div>
                  <p className="text-sm">TS. Nguyễn Hữu D</p>
                  <p className="text-[13px] text-[#434651]">Khoa KHMT</p>
                </div>
              </div>
              <div className="mt-3 border-t border-[#c4c6d2] pt-3">
                <div className="flex items-center justify-between text-[13px] text-[#434651]">
                  <span>Hồ sơ đang phụ trách</span>
                  <strong className="text-sm text-[#191c1e]">5 / 10</strong>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e0e3e6]">
                  <div className="h-full w-1/2 rounded-full bg-[#002b6b]" />
                </div>
              </div>
            </section>
            <label className="mt-4 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
              Hạn đánh giá
              <input
                placeholder="mm/dd/yyyy"
                className="mt-2 h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-3 text-sm outline-none placeholder:text-[#434651] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
              />
            </label>
            <div className="mt-90 space-y-3">
              <Button
                type="button"
                className="h-10 w-full rounded-md bg-[#002b6b] text-[12px] font-semibold tracking-[0.05em] text-white hover:bg-[#1a428a]"
              >
                Phân công ({selectedCount} hồ sơ)
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-md border-[#c4c6d2] text-[12px] font-semibold text-[#191c1e] hover:bg-[#f2f4f7]"
                >
                  Phân công lại
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-md border-[#ba1a1a] text-[12px] font-semibold text-[#ba1a1a] hover:bg-[#ffdad6]"
                >
                  Gỡ phân công
                </Button>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}

export function ReviewerAssignmentsView() {
  const { canApprove, canRead } = useRbac();
  const hasPermission = canApprove('APPLICATION') || canRead('APPLICATION');

  if (!hasPermission) {
    return <AccessDeniedView />;
  }

  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <ReviewerAssignmentsContent
          userName={user.name}
          isLoggingOut={isLoggingOut}
          onLogout={logout}
        />
      )}
    </DashboardSession>
  );
}
