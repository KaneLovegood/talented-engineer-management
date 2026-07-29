"use client";

import {
  BarChart3,
  Bell,
  ClipboardList,
  Copy,
  Download,
  FolderKanban,
  HelpCircle,
  House,
  Info,
  LayoutGrid,
  LogOut,
  Pencil,
  Plus,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { DashboardSession } from "@/features/auth/components/dashboard-session";

type NavigationItem = { href: string; icon: LucideIcon; label: string };

type Criterion = {
  description: string;
  maximumScore: string;
  name: string;
  weight: string;
};

const navigationItems: NavigationItem[] = [
  { href: "/dashboard", icon: House, label: "Tổng quan hệ thống" },
  { href: "/dashboard/programs", icon: LayoutGrid, label: "Chương trình" },
  { href: "/dashboard/evaluation-criteria", icon: ClipboardList, label: "Tiêu chí đánh giá" },
  { href: "#applications", icon: FolderKanban, label: "Hồ sơ" },
  { href: "#reports", icon: BarChart3, label: "Báo cáo" },
];

const criteria: Criterion[] = [
  { name: "GPA", description: "Điểm trung bình tích lũy hệ 4", weight: "40", maximumScore: "4.0" },
  { name: "Chứng chỉ Tiếng Anh", description: "IELTS, TOEFL hoặc tương đương quy đổi", weight: "30", maximumScore: "10" },
  { name: "Điểm phỏng vấn", description: "Đánh giá tư duy và định hướng chuyên môn", weight: "30", maximumScore: "100" },
];

const fieldClassName = "h-10 w-full rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] px-3 text-sm leading-5 text-[#191c1e] outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

function AppNavigation({ isLoggingOut, onLogout }: { isLoggingOut: boolean; onLogout: () => Promise<void> }) {
  return null;

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-16 border-r border-[#c4c6d2] bg-[#eceef1] lg:flex lg:flex-col lg:items-center">
        <Link href="/dashboard" aria-label="Trang chủ" className="mt-6 flex flex-col items-center gap-1 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35">
          <span className="size-10 overflow-hidden rounded-full bg-white"><img src="/figma-assets/iuh-roundel.jpg" alt="" className="h-full w-[184%] max-w-none -translate-x-[41%] object-cover" /></span>
          <span className="text-[12px] font-semibold tracking-[0.05em] text-[#002b6b]">IUH</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="mt-8 flex w-full flex-col items-center gap-4 px-2">
          {navigationItems.map(({ href, icon: Icon, label }) => {
            const isActive = href === "/dashboard/evaluation-criteria";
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
        {navigationItems.slice(0, 4).map(({ href, icon: Icon, label }) => {
          const isActive = href === "/dashboard/evaluation-criteria";
          const className = `grid size-10 place-items-center rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${isActive ? "bg-[#d9e2ff] text-[#002b6b]" : "text-[#728287]"}`;

          return href.startsWith("/") ? <Link key={label} href={href} aria-current={isActive ? "page" : undefined} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></Link> : <a key={label} href={href} className={className}><Icon aria-hidden="true" className="size-5" /><span className="sr-only">{label}</span></a>;
        })}
      </nav>
    </>
  );
}

function EvaluationCriteriaContent({ isLoggingOut, onLogout, userName }: { isLoggingOut: boolean; onLogout: () => Promise<void>; userName: string }) {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-28 text-[#191c1e] lg:pl-16 lg:pb-0">
      <header aria-hidden="true" className="hidden fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2] bg-[#f7f9fc] px-4 shadow-[0_1px_1px_rgba(0,0,0,0.05)] lg:left-16 lg:px-8">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><img src="/figma-assets/brand-lockup.jpg" alt="" className="hidden h-8 w-[59px] shrink-0 object-contain sm:block" /><span className="truncate text-[16px] font-bold leading-6 text-[#002b6b] sm:text-lg">Quản lý Kỹ sư tài năng</span></Link>
        <nav aria-label="Điều hướng đầu trang" className="ml-auto flex items-center gap-2 text-sm text-[#434651] sm:gap-6"><Link href="/dashboard" className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block">Trang chủ</Link><a href="#notifications" className="hidden outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:block">Thông báo</a><button type="button" aria-label="Thông báo" className="grid size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Bell aria-hidden="true" className="size-5" /></button><button type="button" aria-label="Trợ giúp" className="hidden size-9 place-items-center rounded-full outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 sm:grid"><HelpCircle aria-hidden="true" className="size-5" /></button><span aria-label={`Tài khoản ${userName}`} className="rounded-full"><img src="/figma-assets/admin-avatar.jpg" alt="" className="size-8 rounded-full object-cover" /></span></nav>
      </header>

      <AppNavigation isLoggingOut={isLoggingOut} onLogout={onLogout} />

      <div className="mx-auto max-w-[1440px] px-4 pt-24 sm:px-6 lg:px-8">
        <section aria-labelledby="evaluation-criteria-title" className="space-y-6">
          <div className="space-y-1"><h1 id="evaluation-criteria-title" className="font-[family-name:var(--font-hanken)] text-[28px] font-bold leading-10 tracking-[-0.02em] text-[#002b6b] sm:text-[32px]">Thiết lập tiêu chí đánh giá</h1><p className="text-sm leading-5 text-[#434651]">Cấu hình tiêu chí và trọng số để đánh giá hồ sơ ứng tuyển</p></div>

          <section aria-label="Chọn chương trình và đợt tuyển sinh" className="grid gap-4 rounded-xl bg-white p-5 shadow-[0_4px_10px_rgba(0,0,0,0.05)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end lg:gap-6">
            <label className="block min-w-0"><span className="mb-1 block text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#434651]">Chương trình</span><select defaultValue="Kỹ sư tài năng CNTT" className={`${fieldClassName} appearance-none`}><option>Kỹ sư tài năng CNTT</option><option>Kỹ sư tài năng Cơ khí</option><option>Kỹ sư tài năng Điện - Điện tử</option></select></label>
            <label className="block min-w-0"><span className="mb-1 block text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#434651]">Đợt tuyển sinh</span><select defaultValue="Học kỳ 1 - 2024" className={`${fieldClassName} appearance-none`}><option>Học kỳ 1 - 2024</option><option>Học kỳ 2 - 2024</option></select></label>
            <Button type="button" className="h-10 rounded-lg bg-[#002b6b] px-6 text-[12px] font-semibold tracking-[0.05em] text-white hover:bg-[#1a428a]"><Download aria-hidden="true" className="size-4" />Tải dữ liệu</Button>
          </section>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <section aria-labelledby="criteria-list-title" className="overflow-hidden rounded-xl bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"><h2 id="criteria-list-title" className="border-b border-[#c4c6d2] px-4 py-5 text-lg font-semibold leading-6">Danh sách tiêu chí</h2><div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left"><thead className="border-b border-[#c4c6d2] bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651]"><tr><th scope="col" className="w-[25%] px-3 py-4">Tên tiêu chí</th><th scope="col" className="w-[31%] px-3 py-4">Mô tả</th><th scope="col" className="w-[15%] px-3 py-4">Trọng số</th><th scope="col" className="w-[12%] px-3 py-4">Thang điểm</th><th scope="col" className="w-[10%] px-3 py-4">Trạng thái</th><th scope="col" className="w-[7%] px-3 py-4 text-center">Hành động</th></tr></thead><tbody className="divide-y divide-[#c4c6d2]">{criteria.map((criterion) => <tr key={criterion.name}><td className="px-3 py-7 text-sm font-semibold leading-5">{criterion.name}</td><td className="px-3 py-7 text-[13px] leading-[18px] text-[#434651]">{criterion.description}</td><td className="px-3 py-7"><div className="flex items-center gap-1"><input aria-label={`Trọng số ${criterion.name}`} defaultValue={criterion.weight} className="h-7 w-13 rounded border border-[#c4c6d2] bg-[#f7f9fc] px-2 text-right text-sm outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20" /><span className="text-[13px]">%</span></div></td><td className="px-3 py-7 text-sm leading-5">{criterion.maximumScore}</td><td className="px-3 py-7"><span className="rounded-full bg-[#d0e7ea] px-2 py-1 text-[12px] font-semibold leading-4 text-[#53686b]">Áp dụng</span></td><td className="px-3 py-7 text-center"><button type="button" aria-label={`Chỉnh sửa ${criterion.name}`} className="rounded p-1 text-[#747782] outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Pencil aria-hidden="true" className="size-4" /></button></td></tr>)}</tbody></table></div><footer className="flex flex-wrap gap-3 border-t border-[#c4c6d2] bg-[#f2f4f7] px-4 py-5"><Button type="button" variant="outline" className="h-10 gap-2 rounded-lg border-[#002b6b] px-4 text-base font-normal text-[#002b6b] hover:bg-[#e9effa]"><Plus aria-hidden="true" className="size-4" />Thêm tiêu chí</Button><Button type="button" variant="outline" className="h-10 gap-2 rounded-lg border-[#c4c6d2] px-4 text-base font-normal text-[#434651] hover:bg-white"><Copy aria-hidden="true" className="size-4" />Sao chép từ đợt trước</Button></footer></section>

            <aside aria-labelledby="configuration-summary-title" className="rounded-xl bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"><h2 id="configuration-summary-title" className="border-b border-[#c4c6d2] pb-2 text-lg font-semibold leading-6">Tổng quan cấu hình</h2><dl className="mt-4 space-y-4 text-sm"><div className="flex items-center justify-between gap-4"><dt className="text-[#434651]">Tổng số tiêu chí:</dt><dd className="text-lg font-bold">3</dd></div><div className="flex items-center justify-between gap-4"><dt className="text-[#434651]">Tổng trọng số:</dt><dd className="rounded bg-[#e7f7eb] px-2 py-1 text-lg font-bold text-[#009d47]">100%</dd></div></dl><p className="mt-6 flex gap-2 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] p-3 text-[12px] leading-4 text-[#434651]"><Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#002b6b]" />Tổng trọng số phải bằng 100% để có thể lưu cấu hình.</p></aside>
          </div>
        </section>
      </div>

      <footer className="border-t border-[#c4c6d2] px-4 py-5 lg:ml-16 lg:px-8"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-end gap-3"><Button type="button" variant="ghost" className="mr-auto h-10 px-3 text-base font-normal text-[#434651] hover:bg-[#e0e3e6]">Đặt lại</Button><Button type="button" variant="outline" className="h-10 rounded-lg border-[#c4c6d2] px-4 text-base font-normal text-[#191c1e] hover:bg-[#f7f9fc]">Xem trước cách chấm điểm</Button><Button type="button" className="h-10 rounded-lg bg-[#002b6b] px-6 text-base font-normal text-white hover:bg-[#1a428a]">Lưu cấu hình</Button></div></footer>
    </main>
  );
}

export function EvaluationCriteriaView() {
  return <DashboardSession>{({ user, isLoggingOut, logout }) => <EvaluationCriteriaContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />}</DashboardSession>;
}
