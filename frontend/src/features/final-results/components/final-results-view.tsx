'use client';

import {
  BarChart3,
  Bell,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FolderKanban,
  HelpCircle,
  House,
  Info,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

interface Nav {
  href: string;
  icon: LucideIcon;
  label: string;
}
const nav: Nav[] = [
  { href: '/dashboard', icon: House, label: 'Tổng quan' },
  { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
  { href: '/dashboard/evaluation-criteria', icon: ClipboardList, label: 'Tiêu chí' },
  { href: '/dashboard/applications', icon: FolderKanban, label: 'Hồ sơ' },
  { href: '#reports', icon: BarChart3, label: 'Báo cáo' },
];
const students = [
  { rank: '1', id: '20110001', name: 'Nguyễn Văn An', score: '9.85', status: 'Trúng tuyển' },
  { rank: '2', id: '20110045', name: 'Trần Thị Bích', score: '9.60', status: 'Trúng tuyển' },
  { rank: '3', id: '20110123', name: 'Lê Hoàng Cường', score: '9.45', status: 'Trúng tuyển' },
  { rank: '4', id: '20110201', name: 'Phạm Đình Duy', score: '8.90', status: 'Dự bị 1' },
  { rank: '5', id: '20110333', name: 'Vũ Tiến Đạt', score: '8.85', status: 'Dự bị 2' },
  {
    rank: '3*',
    id: '20110405',
    name: 'Hoàng Ngọc Anh',
    score: '8.80',
    status: 'Trúng tuyển (Đặc cách)',
  },
];
function SideNav({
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
          className="mt-6 grid size-10 place-items-center rounded-full bg-[#d9e2ff] text-xs font-semibold text-[#002b6b]"
        >
          IUH
        </Link>
        <nav className="mt-8 flex flex-col gap-4">
          {nav.map(({ href, icon: Icon, label }) => {
            const active = href === '/dashboard/applications';
            return href.startsWith('/') ? (
              <Link
                key={label}
                href={href}
                title={label}
                className={`grid size-10 place-items-center rounded-lg ${active ? 'border-l-4 border-[#002b6b] bg-[#1a428a] pl-1 text-white' : 'text-[#728287] hover:bg-[#e0e3e6]'}`}
              >
                <Icon className="size-5" />
                <span className="sr-only">{label}</span>
              </Link>
            ) : (
              <a key={label} href={href} className="grid size-10 place-items-center text-[#728287]">
                <Icon className="size-5" />
              </a>
            );
          })}
        </nav>
        <div className="mt-auto mb-6 space-y-4">
          <button className="grid size-10 place-items-center text-[#728287]">
            <Settings className="size-5" />
          </button>
          <button
            disabled={isLoggingOut}
            onClick={() => void onLogout()}
            className="grid size-10 place-items-center text-[#728287]"
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </aside>
      <nav className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t bg-white lg:hidden">
        {nav.slice(0, 4).map(({ href, icon: Icon, label }) => (
          <Link key={label} href={href} className="grid size-10 place-items-center text-[#728287]">
            <Icon className="size-5" />
          </Link>
        ))}
      </nav>
    </>
  );
}
function FinalResultsContent({
  isLoggingOut,
  onLogout,
  userName,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  userName: string;
}) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-20 lg:pb-0 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2] bg-[#f7f9fc] px-4 lg:left-64 lg:px-8">
        <Link href="/dashboard" className="flex items-center gap-2">
          <img
            src="/figma-assets/brand-lockup.jpg"
            alt=""
            className="hidden h-8 w-[59px] sm:block"
          />
          <strong className="text-lg text-[#002b6b]">Quản lý Kỹ sư tài năng</strong>
        </Link>
        <nav className="ml-auto flex items-center gap-3 text-sm text-[#434651] sm:gap-6">
          <Link href="/dashboard" className="hidden sm:block">
            Trang chủ
          </Link>
          <span className="hidden sm:block">Thông báo</span>
          <Bell className="size-5" />
          <HelpCircle className="hidden size-5 sm:block" />
          <img
            src="/figma-assets/admin-avatar.jpg"
            alt={`Tài khoản ${userName}`}
            className="size-8 rounded-full"
          />
        </nav>
      </header>
      <SideNav isLoggingOut={isLoggingOut} onLogout={onLogout} />
      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <section className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-hanken)] text-[28px] font-bold tracking-[-0.02em]">
                Duyệt kết quả cuối cùng
              </h1>
              <p className="mt-2 text-sm text-[#434651]">
                Kỳ tuyển sinh: Học kỳ 1, Năm học 2024-2025 • Ngành: Công nghệ Thông tin (CNTT)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="h-10 border-[#c4c6d2] bg-[#eceef1] text-[12px]">
                <Download className="size-4" />
                Xuất PDF
              </Button>
              <Button variant="outline" className="h-10 border-[#c4c6d2] bg-[#eceef1] text-[12px]">
                <FileSpreadsheet className="size-4" />
                Xuất Excel
              </Button>
              <Button className="h-10 bg-[#002b6b] text-[12px] hover:bg-[#1a428a]">
                <ShieldCheck className="size-4" />
                Duyệt kết quả
              </Button>
            </div>
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
            <section className="overflow-hidden rounded-xl border border-[#e0e3e6] bg-white shadow-[0_4px_10px_rgba(0,0,0,0.05)]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e0e3e6] bg-[#f7f9fc] p-5">
                <h2 className="text-lg font-semibold">Danh sách đề xuất trúng tuyển</h2>
                <label className="relative">
                  <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]" />
                  <input
                    placeholder="Tìm theo MSSV, Họ tên..."
                    className="h-10 w-64 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] pr-3 pl-10 text-sm outline-none"
                  />
                </label>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead className="bg-[#f7f9fc] text-[12px] font-semibold tracking-[0.05em] text-[#434651]">
                    <tr>
                      {[
                        'Xếp hạng',
                        'MSSV',
                        'Họ tên',
                        'Chương trình',
                        'Điểm tổng',
                        'Trạng thái đề xuất',
                        'Thao tác',
                      ].map((h) => (
                        <th key={h} className="px-4 py-4">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0e3e6]">
                    {students.map((s) => (
                      <tr key={s.id} className={s.rank.includes('*') ? 'bg-[#f7f9fc]' : ''}>
                        <td className="px-4 py-4 text-center font-semibold text-[#002b6b]">
                          {s.rank}
                        </td>
                        <td className="px-4 py-4 text-sm text-[#434651]">{s.id}</td>
                        <td className="px-4 py-4 text-sm font-semibold">{s.name}</td>
                        <td className="px-4 py-4 text-sm text-[#434651]">KSTN - CNTT</td>
                        <td className="px-4 py-4 text-sm font-bold">{s.score}</td>
                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-2 py-1 text-[12px] font-semibold ${s.status.includes('Dự bị') ? 'bg-[#fef3c7] text-[#735a00]' : 'bg-[#d1fae5] text-[#047857]'}`}
                          >
                            {s.status}
                          </span>
                          {s.rank.includes('*') ? (
                            <p className="mt-1 text-[10px] text-[#747782]">
                              Thành tích QG giải Nhất...
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-4">
                          <button className="text-[12px] font-semibold text-[#002b6b] hover:underline">
                            Điều chỉnh
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <footer className="flex items-center justify-between border-t border-[#e0e3e6] p-4 text-[12px] text-[#434651]">
                <span>Hiển thị 1-6 của 120 hồ sơ</span>
                <span>
                  ‹　<span className="rounded bg-[#002b6b] px-2 py-1 text-white">1</span>
                  　2　3　…　›
                </span>
              </footer>
            </section>
            <aside className="space-y-4">
              <section className="rounded-xl border border-[#e0e3e6] bg-white p-4 shadow-[0_4px_10px_rgba(0,0,0,0.05)]">
                <h2 className="flex gap-2 text-lg font-semibold text-[#191c1e]">
                  <Info className="size-5 text-[#002b6b]" />
                  Tổng quan Chỉ tiêu
                </h2>
                <div className="mt-5 divide-y divide-[#e0e3e6]">
                  <div className="flex justify-between py-4 text-sm">
                    <span>Chỉ tiêu khóa tuyển</span>
                    <strong className="text-2xl">30</strong>
                  </div>
                  <div className="flex justify-between py-4 text-sm">
                    <span>Số hồ sơ đạt (Điểm sàn)</span>
                    <strong className="text-2xl">120</strong>
                  </div>
                </div>
                <div className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f7f9ff] p-3 text-sm text-[#002b6b]">
                  <p>Đề xuất Trúng tuyển</p>
                  <p className="mt-1 text-2xl font-bold">
                    30 <span className="text-sm font-normal text-[#434651]">/ 30 chỉ tiêu</span>
                  </p>
                </div>
                <p className="mt-5 text-right text-xs">
                  Tỷ lệ lấp đầy <strong>100%</strong>
                </p>
                <div className="mt-1 h-1.5 rounded bg-[#e0e3e6]">
                  <div className="h-full w-full rounded bg-[#002b6b]" />
                </div>
              </section>
              <section className="rounded-xl border border-[#e0e3e6] bg-white p-4 text-[13px] leading-[18px] text-[#434651]">
                <h2 className="flex gap-2 text-lg font-semibold text-[#191c1e]">
                  <Info className="size-5 text-[#747782]" />
                  Lưu ý hệ thống
                </h2>
                <div className="mt-4 space-y-3">
                  <p>Hệ thống đã tự động sắp xếp theo Điểm tổng từ cao xuống thấp.</p>
                  <p>
                    Trạng thái “Trúng tuyển” được gán tự động cho 30 sinh viên top đầu dựa trên chỉ
                    tiêu.
                  </p>
                  <p>
                    Sử dụng chức năng{' '}
                    <span className="font-semibold text-[#002b6b]">
                      Điều chỉnh thứ hạng đặc biệt
                    </span>{' '}
                    để xét các trường hợp có thành tích xuất sắc.
                  </p>
                  <p>
                    Sau khi Duyệt kết quả, danh sách sẽ được khóa và chuyển sang bộ phận Nhập học.
                  </p>
                </div>
              </section>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}
export function FinalResultsView() {
  const { canRead } = useRbac();
  const hasPermission = canRead('APPLICATION');

  if (!hasPermission) {
    return <AccessDeniedView />;
  }

  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <FinalResultsContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />
      )}
    </DashboardSession>
  );
}
