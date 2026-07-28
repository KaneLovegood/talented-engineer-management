"use client";

import {
  BarChart3,
  Bell,
  BookOpenCheck,
  ChevronDown,
  FileText,
  FolderKanban,
  HelpCircle,
  House,
  LayoutGrid,
  LogOut,
  Send,
  Settings,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { DashboardSession } from "@/features/auth/components/dashboard-session";

type NavigationItem = { href: string; icon: LucideIcon; label: string };

const navigationItems: NavigationItem[] = [
  { href: "/dashboard", icon: House, label: "Tổng quan hệ thống" },
  { href: "/dashboard/programs", icon: LayoutGrid, label: "Chương trình" },
  { href: "/dashboard/admissions", icon: BookOpenCheck, label: "Tuyển sinh" },
  { href: "#applications", icon: FolderKanban, label: "Hồ sơ" },
  { href: "#reports", icon: BarChart3, label: "Báo cáo" },
];

const fieldClassName = "h-10 w-full rounded border border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm leading-5 text-[#191c1e] outline-none placeholder:text-[#6b7280] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

function FormField({ children, label }: { children: React.ReactNode; label: string }) {
  return <label className="block min-w-0"><span className="mb-1 block text-[13px] font-semibold leading-[18px] text-[#434651]">{label}</span>{children}</label>;
}

function SelectField({ defaultValue, label, options }: { defaultValue: string; label: string; options: string[] }) {
  return <FormField label={label}><span className="relative block"><select defaultValue={defaultValue} className={`${fieldClassName} appearance-none pr-9`}>{options.map((option) => <option key={option}>{option}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#747782]" /></span></FormField>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="border-b border-[#c4c6d2] pb-2 text-lg font-semibold leading-6 text-[#002b6b]">{children}</h2>;
}

function AppNavigation({ isLoggingOut, onLogout }: { isLoggingOut: boolean; onLogout: () => Promise<void> }) {
  return <>
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-16 border-r border-[#c4c6d2] bg-[#eceef1] lg:flex lg:flex-col lg:items-center">
      <Link href="/dashboard" aria-label="Trang chủ" className="mt-6 size-10 overflow-hidden rounded-full bg-[#002b6b] shadow-sm outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><img src="/figma-assets/iuh-roundel.jpg" alt="" className="h-full w-[184%] max-w-none -translate-x-[41%] object-cover" /></Link>
      <nav aria-label="Điều hướng chính" className="mt-8 flex flex-col items-center gap-4">
        {navigationItems.map(({ href, icon: Icon, label }) => {
          const isActive = href === "/dashboard/admissions";
          const className = `grid size-10 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? "border-l-4 border-[#002b6b] bg-[#1a428a] pl-1 text-white shadow-sm" : "text-[#728287] hover:bg-[#e0e3e6] hover:text-[#002b6b]"}`;
          return href.startsWith("/") ? <Link key={label} href={href} title={label} aria-current={isActive ? "page" : undefined} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></Link> : <a key={label} href={href} title={label} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></a>;
        })}
      </nav>
      <div className="mt-auto mb-6 flex flex-col items-center gap-4">
        <button type="button" aria-label="Cài đặt" className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none transition-colors hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Settings aria-hidden="true" className="size-5" /></button>
        <button type="button" aria-label="Đăng xuất" disabled={isLoggingOut} onClick={() => void onLogout()} className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none transition-colors hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50"><LogOut aria-hidden="true" className="size-5" /></button>
      </div>
    </aside>
    <nav aria-label="Điều hướng nhanh" className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#c4c6d2]/70 bg-white px-4 lg:hidden">
      {navigationItems.slice(0, 4).map(({ href, icon: Icon, label }) => { const isActive = href === "/dashboard/admissions"; const className = `grid size-10 place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? "bg-[#d9e2ff] text-[#002b6b]" : "text-[#728287]"}`; return href.startsWith("/") ? <Link key={label} href={href} aria-current={isActive ? "page" : undefined} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></Link> : <a key={label} href={href} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></a>; })}
    </nav>
  </>;
}

function AdmissionsContent({ isLoggingOut, onLogout, userName }: { isLoggingOut: boolean; onLogout: () => Promise<void>; userName: string }) {
  return <main className="min-h-dvh bg-[#f7f9fc] pb-36 text-[#191c1e] lg:pl-16 lg:pb-24">
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2] bg-[#f7f9fc] px-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)] lg:left-16 lg:px-8">
      <Link href="/dashboard" className="flex min-w-0 items-center gap-2 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><span className="size-8 shrink-0 overflow-hidden rounded-full border border-[#e0e3e6] bg-white lg:hidden"><img src="/figma-assets/iuh-roundel.jpg" alt="" className="h-full w-[184%] max-w-none -translate-x-[41%] object-cover" /></span><img src="/figma-assets/brand-lockup.jpg" alt="" className="hidden h-8 w-[59px] shrink-0 object-contain lg:block" /><span className="truncate text-[16px] font-bold leading-6 text-[#002b6b] sm:text-lg">Quản lý Kỹ sư tài năng</span></Link>
      <nav aria-label="Điều hướng đầu trang" className="ml-auto flex items-center gap-2 text-sm text-[#434651] sm:gap-6"><Link href="/dashboard" className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block">Trang chủ</Link><a href="#notifications" className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block">Thông báo</a><button type="button" aria-label="Thông báo" className="grid size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Bell aria-hidden="true" className="size-5" /></button><button type="button" aria-label="Trợ giúp" className="hidden size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:grid"><HelpCircle aria-hidden="true" className="size-5" /></button><span aria-label={`Tài khoản ${userName}`} className="rounded-full"><img src="/figma-assets/admin-avatar.jpg" alt="" className="size-8 rounded-full object-cover" /></span></nav>
    </header>
    <AppNavigation isLoggingOut={isLoggingOut} onLogout={onLogout} />
    <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8 lg:pt-24"><section aria-labelledby="admission-title"><div className="mb-8 space-y-1"><h1 id="admission-title" className="font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-10 tracking-[-0.02em] sm:text-[32px]">Thiết lập đợt tuyển sinh</h1><p className="text-sm leading-5 text-[#434651]">Cấu hình thời gian, chỉ tiêu và điều kiện cho đợt tuyển sinh mới</p></div>
      <div className="grid items-start gap-6 xl:grid-cols-12">
        <form className="rounded-xl border border-[#c4c6d2]/30 bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)] xl:col-span-8" onSubmit={(event) => event.preventDefault()}><div className="space-y-8">
          <section aria-labelledby="general-information-title" className="space-y-4"><SectionTitle><span id="general-information-title">Thông tin chung</span></SectionTitle><div className="grid gap-4 md:grid-cols-2"><div className="md:col-span-2"><FormField label="Tên đợt tuyển sinh"><input className={fieldClassName} placeholder="VD: Tuyển sinh Kỹ sư tài năng Khóa 2025 - Đợt 1" /></FormField></div><SelectField label="Chương trình áp dụng" defaultValue="Chọn chương trình..." options={["Chọn chương trình...", "Kỹ sư tài năng CNTT", "Kỹ sư tài năng Cơ khí"]} /><div className="grid grid-cols-2 gap-4"><SelectField label="Học kỳ" defaultValue="HK3" options={["HK1", "HK2", "HK3"]} /><SelectField label="Năm học" defaultValue="2025 - 2026" options={["2025 - 2026", "2026 - 2027"]} /></div></div></section>
          <section aria-labelledby="schedule-title" className="space-y-4"><SectionTitle><span id="schedule-title">Lịch trình &amp; Chỉ tiêu</span></SectionTitle><div className="grid gap-4 md:grid-cols-2"><FormField label="Thời gian mở đăng ký"><input className={fieldClassName} placeholder="mm/dd/yyyy, --:-- --" /></FormField><FormField label="Hạn nộp hồ sơ"><input className={fieldClassName} placeholder="mm/dd/yyyy, --:-- --" /></FormField><FormField label="Hạn đánh giá"><input className={fieldClassName} placeholder="mm/dd/yyyy, --:-- --" /></FormField><FormField label="Chỉ tiêu tuyển sinh"><input inputMode="numeric" className={fieldClassName} placeholder="VD: 100" /></FormField></div></section>
          <section aria-labelledby="conditions-title" className="space-y-4"><SectionTitle><span id="conditions-title">Điều kiện đăng ký</span></SectionTitle><FormField label="Điều kiện đăng ký tối thiểu"><textarea className="min-h-[78px] w-full resize-y rounded border border-[#c4c6d2] bg-[#f7f9fc] px-3 py-2 text-sm leading-5 text-[#191c1e] outline-none placeholder:text-[#6b7280] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20" placeholder="Nhập yêu cầu GPA tối thiểu, số tín chỉ đã tích lũy, các môn học tiên quyết..." /></FormField></section>
        </div></form>
        <aside aria-labelledby="setup-summary-title" className="rounded-xl border border-[#c4c6d2]/30 bg-white p-5 shadow-[0_1px_1px_rgba(0,0,0,0.05)] xl:col-span-4"><h2 id="setup-summary-title" className="text-lg font-semibold leading-6">Tổng quan thiết lập</h2><dl className="mt-4 divide-y divide-[#c4c6d2]/50"><div className="flex items-center justify-between gap-4 py-3 pt-2"><dt className="text-sm leading-5 text-[#434651]">Trạng thái</dt><dd><span className="rounded-full bg-[#e0e3e6] px-2 py-1 text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#434651]">Đang soạn thảo</span></dd></div><div className="flex items-center justify-between gap-4 py-3"><dt className="flex items-center gap-2 text-sm leading-5 text-[#434651]"><FileText aria-hidden="true" className="size-4" />Số hồ sơ hiện có</dt><dd className="text-lg font-bold leading-6">0</dd></div><div className="flex items-center justify-between gap-4 py-3 pb-2"><dt className="flex items-center gap-2 text-sm leading-5 text-[#434651]"><UsersRound aria-hidden="true" className="size-4" />Số GV phụ trách</dt><dd className="text-lg font-bold leading-6">0</dd></div></dl></aside>
      </div>
    </section></div>
    <footer className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-end gap-4 border-t border-[#c4c6d2] bg-white px-4 py-4 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] lg:left-16 lg:px-8"><Button type="button" variant="secondary" size="sm" className="h-7 rounded-lg bg-[#e0e3e6] px-4 text-[12px] font-semibold tracking-[0.05em] text-[#434651] hover:bg-[#d4d7db]">Hủy</Button><Button type="button" variant="outline" size="sm" className="h-7 rounded-lg border-[#747782] bg-white px-4 text-[12px] font-semibold tracking-[0.05em] text-[#191c1e] hover:bg-[#f7f9fc]">Lưu nháp</Button><Button type="button" size="sm" className="h-7 gap-2 rounded-lg bg-[#002b6b] px-4 text-[12px] font-semibold tracking-[0.05em] text-white hover:bg-[#1a428a]">Công bố đợt tuyển <Send aria-hidden="true" className="size-3.5" /></Button></footer>
  </main>;
}

export function AdmissionsView() {
  return <DashboardSession>{({ user, isLoggingOut, logout }) => <AdmissionsContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />}</DashboardSession>;
}
