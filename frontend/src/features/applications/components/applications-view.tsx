'use client';

import {
  BarChart3,
  Bell,
  ClipboardList,
  Eye,
  FolderKanban,
  HelpCircle,
  House,
  LayoutGrid,
  LockKeyhole,
  LogOut,
  type LucideIcon,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface NavigationItem {
  href: string;
  icon: LucideIcon;
  label: string;
}
type ApplicationStatus = 'Đã đánh giá' | 'Đang đánh giá' | 'Chờ duyệt' | 'Cần bổ sung';
interface Application {
  faculty: string;
  gpa: string;
  id: string;
  lecturer: string;
  name: string;
  rank: number;
  score: string;
  status: ApplicationStatus;
}

const navigationItems: NavigationItem[] = [
  { href: '/dashboard', icon: House, label: 'Tổng quan hệ thống' },
  { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
  { href: '/dashboard/evaluation-criteria', icon: ClipboardList, label: 'Tiêu chí đánh giá' },
  { href: '/dashboard/applications', icon: FolderKanban, label: 'Hồ sơ' },
  { href: '#reports', icon: BarChart3, label: 'Báo cáo' },
];

const applications: Application[] = [
  {
    rank: 1,
    id: '20110456',
    name: 'Nguyễn Văn An',
    faculty: 'Công nghệ Thông tin',
    gpa: '3.92',
    score: '94.5',
    status: 'Đã đánh giá',
    lecturer: 'TS. Lê Hoàng',
  },
  {
    rank: 2,
    id: '20110789',
    name: 'Trần Thị Bích',
    faculty: 'Cơ khí',
    gpa: '3.85',
    score: '92.0',
    status: 'Đang đánh giá',
    lecturer: 'PGS. Phạm Hùng',
  },
  {
    rank: 3,
    id: '20110234',
    name: 'Lê Quang Cường',
    faculty: 'Điện - Điện tử',
    gpa: '3.78',
    score: '88.5',
    status: 'Chờ duyệt',
    lecturer: 'TS. Nguyễn Vinh',
  },
  {
    rank: 4,
    id: '20110912',
    name: 'Phạm Thu Dung',
    faculty: 'Hóa học',
    gpa: '3.81',
    score: '85.0',
    status: 'Cần bổ sung',
    lecturer: 'ThS. Vũ Đan',
  },
  {
    rank: 5,
    id: '20110555',
    name: 'Bùi Tiến Dũng',
    faculty: 'Xây dựng',
    gpa: '3.65',
    score: '82.5',
    status: 'Đã đánh giá',
    lecturer: 'TS. Trần Kiên',
  },
];

const statusClassNames: Record<ApplicationStatus, string> = {
  'Đã đánh giá': 'bg-[#d1fae5] text-[#047857]',
  'Đang đánh giá': 'bg-[#dbeafe] text-[#1d4ed8]',
  'Chờ duyệt': 'bg-[#fef3c7] text-[#b45309]',
  'Cần bổ sung': 'bg-[#ffedd5] text-[#c2410c]',
};

function AppNavigation({
  isLoggingOut,
  onLogout,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
}) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-16 border-r border-[#c4c6d2] bg-[#eceef1] lg:flex lg:flex-col lg:items-center">
        <Link
          href="/dashboard"
          aria-label="Trang chủ"
          className="mt-6 grid size-10 place-items-center rounded-full bg-[#d9e2ff] text-[#002b6b] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <span className="text-sm font-semibold">IUH</span>
        </Link>
        <nav
          aria-label="Điều hướng chính"
          className="mt-8 flex w-full flex-col items-center gap-4 px-2"
        >
          {navigationItems.map(({ href, icon: Icon, label }) => {
            const isActive = href === '/dashboard/applications';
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
            className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <Settings aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Đăng xuất"
            disabled={isLoggingOut}
            onClick={() => void onLogout()}
            className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:opacity-50"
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
          const isActive = href === '/dashboard/applications';
          const className = `grid size-10 place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? 'bg-[#d9e2ff] text-[#002b6b]' : 'text-[#728287]'}`;
          return (
            <Link
              key={label}
              href={href}
              aria-current={isActive ? 'page' : undefined}
              className={className}
            >
              <Icon aria-hidden="true" className="size-5" />
              <span className="sr-only">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function ProgressRow({
  color,
  count,
  label,
  percent,
}: {
  color: string;
  count: string;
  label: string;
  percent: number;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className={color}>{label}</span>
        <strong>{percent}%</strong>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#e0e3e6]">
        <div
          className={`h-full rounded-full ${color.replace('text', 'bg')}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="text-[11px] text-[#747782]">{count} / 120 hồ sơ</p>
    </div>
  );
}

function ApplicationsContent({
  isLoggingOut,
  onLogout,
  userName,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  userName: string;
}) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-20 text-[#191c1e] lg:pb-0 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-5 border-b border-[#c4c6d2] bg-[#f7f9fc] px-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)] lg:left-64 lg:px-8">
        <Link
          href="/dashboard"
          className="flex shrink-0 items-center gap-2 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <img
            src="/figma-assets/brand-lockup.jpg"
            alt=""
            className="hidden h-8 w-[59px] object-contain sm:block"
          />
          <span className="hidden text-lg font-bold text-[#002b6b] md:block">
            Quản lý Kỹ sư tài năng
          </span>
        </Link>
        <label className="relative hidden max-w-md flex-1 lg:block">
          <span className="sr-only">Tìm kiếm</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
          />
          <input
            placeholder="Tìm kiếm..."
            className="h-10 w-full rounded-full border border-[#c4c6d2] bg-[#f2f4f7] py-2 pr-4 pl-10 text-[13px] outline-none placeholder:text-[#6b7280] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
          />
        </label>
        <nav
          aria-label="Điều hướng đầu trang"
          className="ml-auto flex items-center gap-2 text-sm text-[#434651] sm:gap-5"
        >
          <Link href="/dashboard" className="hidden sm:block">
            Trang chủ
          </Link>
          <a href="#notifications" className="hidden sm:block">
            Thông báo
          </a>
          <button
            type="button"
            aria-label="Thông báo"
            className="grid size-9 place-items-center rounded-full hover:bg-[#e0e3e6]"
          >
            <Bell aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Trợ giúp"
            className="hidden size-9 place-items-center rounded-full hover:bg-[#e0e3e6] sm:grid"
          >
            <HelpCircle aria-hidden="true" className="size-5" />
          </button>
          <span aria-label={`Tài khoản ${userName}`}>
            <img
              src="/figma-assets/admin-avatar.jpg"
              alt=""
              className="size-8 rounded-full object-cover"
            />
          </span>
        </nav>
      </header>
      <AppNavigation isLoggingOut={isLoggingOut} onLogout={onLogout} />
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <div>
            <h1
              id="applications-title"
              className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold"
            >
              Danh sách hồ sơ ứng tuyển
            </h1>
            <p className="mt-1 text-sm text-[#434651]">
              Theo dõi, đánh giá và xếp hạng hồ sơ sinh viên.
            </p>
          </div>
          <section
            aria-label="Bộ lọc hồ sơ"
            className="grid gap-4 rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-5 shadow-[0_4px_10px_rgba(0,0,0,0.05)] sm:grid-cols-2 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto] xl:items-end"
          >
            {[
              ['CHƯƠNG TRÌNH', 'Tất cả chương trình'],
              ['KHOA', 'Tất cả khoa'],
              ['ĐỢT TUYỂN SINH', '2023 - 2024'],
              ['TRẠNG THÁI HỒ SƠ', 'Tất cả trạng thái'],
              ['SẮP XẾP THEO ĐIỂM', 'Cao xuống thấp'],
            ].map(([label, value]) => (
              <label key={label} className="block min-w-0">
                <span className="mb-1 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
                  {label}
                </span>
                <select
                  defaultValue={value}
                  className="h-10 w-full appearance-none rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] px-3 text-[13px] outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                >
                  <option>{value}</option>
                </select>
              </label>
            ))}
            <Button
              type="button"
              className="h-10 rounded-lg bg-[#002b6b] px-4 text-[13px] font-normal text-white hover:bg-[#1a428a]"
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Lọc
            </Button>
          </section>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(240px,1fr)]">
            <section
              aria-label="Bảng hồ sơ"
              className="overflow-hidden rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] border-collapse text-left">
                  <thead className="border-b border-[#c4c6d2] bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
                    <tr>
                      {[
                        'STT',
                        'MSSV',
                        'HỌ TÊN',
                        'KHOA',
                        'GPA',
                        'ĐIỂM ĐÁNH GIÁ',
                        'TRẠNG THÁI',
                        'GIẢNG VIÊN PHỤ TRÁCH',
                        'XẾP HẠNG',
                        'HÀNH ĐỘNG',
                      ].map((header) => (
                        <th key={header} scope="col" className="px-3 py-4">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]">
                    {applications.map((application) => (
                      <tr key={application.id}>
                        <td className="px-3 py-4 text-center text-sm text-[#747782]">
                          {application.rank}
                        </td>
                        <td className="px-3 py-4 text-sm font-semibold text-[#002b6b]">
                          {application.id}
                        </td>
                        <td className="px-3 py-4 text-sm font-semibold">{application.name}</td>
                        <td className="px-3 py-4 text-[13px] text-[#434651]">
                          {application.faculty}
                        </td>
                        <td className="px-3 py-4 text-sm">{application.gpa}</td>
                        <td className="px-3 py-4 text-sm font-bold text-[#002b6b]">
                          {application.score}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`rounded-full px-2 py-1 text-[12px] font-semibold ${statusClassNames[application.status]}`}
                          >
                            {application.status}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-[13px] text-[#434651]">
                          {application.lecturer}
                        </td>
                        <td className="px-3 py-4 text-center text-lg font-bold">
                          {application.rank}
                        </td>
                        <td className="px-3 py-4">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              aria-label={`Xem hồ sơ ${application.id}`}
                              className="grid size-7 place-items-center rounded bg-[#eceef1] text-[#747782] hover:text-[#002b6b]"
                            >
                              <Eye aria-hidden="true" className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Khóa hồ sơ ${application.id}`}
                              className="grid size-7 place-items-center rounded bg-[#eceef1] text-[#747782] hover:text-[#002b6b]"
                            >
                              <LockKeyhole aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex items-center justify-between border-t border-[#c4c6d2] px-4 py-3 text-[12px] text-[#434651]">
                <span>Hiển thị 1-5 trong 120 hồ sơ</span>
                <div className="flex items-center gap-4">
                  <span className="text-[#747782]">‹</span>
                  <span className="grid size-7 place-items-center rounded bg-[#002b6b] text-white">
                    1
                  </span>
                  <span>2</span>
                  <span>3</span>
                  <span>…</span>
                  <span className="text-[#747782]">›</span>
                </div>
              </footer>
            </section>
            <aside
              aria-labelledby="review-progress-title"
              className="rounded-xl border border-[#c4c6d2] bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            >
              <h2
                id="review-progress-title"
                className="flex items-center gap-2 border-b border-[#c4c6d2] pb-3 text-lg font-semibold"
              >
                <span className="size-4 rounded-full border-[3px] border-[#002b6b] border-r-transparent" />
                Tiến độ xét duyệt
              </h2>
              <div className="mt-5 space-y-4">
                <ProgressRow label="Đã đánh giá" percent={45} count="54" color="text-[#047857]" />
                <ProgressRow label="Đang đánh giá" percent={30} count="36" color="text-[#1d4ed8]" />
                <ProgressRow label="Chờ duyệt" percent={15} count="18" color="text-[#b45309]" />
                <ProgressRow label="Cần bổ sung" percent={10} count="12" color="text-[#c2410c]" />
              </div>
              <div className="mt-6 rounded-lg bg-[#d9e2ff] py-6 text-center">
                <p className="font-[family-name:var(--font-hanken)] text-[32px] font-bold tracking-[-0.02em] text-[#001944]">
                  120
                </p>
                <p className="mt-1 text-[13px] text-[#1c448c]">Tổng số hồ sơ đợt này</p>
              </div>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}

export function ApplicationsView() {
  const { canRead } = useRbac();
  const hasReadPermission = canRead('APPLICATION');

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <ApplicationsContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />
      )}
    </DashboardSession>
  );
}
