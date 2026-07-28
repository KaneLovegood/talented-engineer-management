"use client";

import {
  BarChart3,
  Bell,
  BookOpenCheck,
  ChevronDown,
  Eye,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  House,
  LayoutGrid,
  LogOut,
  Pencil,
  Plus,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { DashboardSession } from "@/features/auth/components/dashboard-session";

type ProgramStatus = "Hoạt động" | "Ngừng kích hoạt";

type Program = {
  code: string;
  faculty: string;
  description: string;
  intakeCount: number;
  name: string;
  status: ProgramStatus;
};

type NavigationItem = {
  href: string;
  icon: LucideIcon;
  label: string;
};

const programs: Program[] = [
  {
    code: "KSTN-IT",
    faculty: "Khoa Công nghệ Thông tin",
    description: "Đào tạo mũi nhọn về Trí tuệ nhân tạo",
    intakeCount: 5,
    name: "Kỹ sư tài năng CNTT",
    status: "Hoạt động",
  },
  {
    code: "KSTN-ME",
    faculty: "Khoa Cơ khí",
    description: "Chương trình chuyên sâu",
    intakeCount: 3,
    name: "Kỹ sư tài năng Cơ khí",
    status: "Hoạt động",
  },
  {
    code: "KSTN-EE",
    faculty: "Khoa Điện - Điện tử",
    description: "Tập trung vào vi mạch",
    intakeCount: 2,
    name: "Kỹ sư tài năng Điện tử",
    status: "Ngừng kích hoạt",
  },
];

const navigationItems: NavigationItem[] = [
  { href: "/dashboard", icon: House, label: "Tổng quan hệ thống" },
  { href: "/dashboard/programs", icon: LayoutGrid, label: "Chương trình" },
  { href: "/dashboard/admissions", icon: BookOpenCheck, label: "Tuyển sinh" },
  { href: "#applications", icon: FolderKanban, label: "Hồ sơ" },
  { href: "#reports", icon: BarChart3, label: "Báo cáo" },
];

const facultyOptions = ["Tất cả khoa", ...new Set(programs.map((program) => program.faculty))];

function StatusBadge({ status }: { status: ProgramStatus }) {
  const isActive = status === "Hoạt động";

  return (
    <span
      className={`inline-flex rounded-full px-2 py-1 text-[12px] font-semibold leading-4 ${
        isActive ? "bg-[#e4f4e8] text-[#0b6b3e]" : "bg-[#e6e8eb] text-[#747782]"
      }`}
    >
      {status}
    </span>
  );
}

function AppNavigation({
  isLoggingOut,
  onLogout,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
}) {
  return (
    <>
      <aside className="fixed inset-y-16 left-0 z-30 hidden w-16 border-r border-[#c4c6d2]/70 bg-[#f2f4f7] lg:flex lg:flex-col lg:items-center lg:justify-between lg:py-6">
        <nav aria-label="Điều hướng chính" className="flex flex-col items-center gap-4">
          {navigationItems.map(({ href, icon: Icon, label }) => {
            const isActive = href === "/dashboard/programs";

            return (
              <Link
                key={label}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`grid size-10 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${
                  isActive
                    ? "bg-[#1a428a] text-white shadow-sm"
                    : "text-[#728287] hover:bg-[#e0e3e6] hover:text-[#002b6b]"
                }`}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span className="sr-only">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="flex flex-col items-center gap-4">
          <button type="button" aria-label="Cài đặt" className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none transition-colors hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35">
            <Settings aria-hidden="true" className="size-5" />
          </button>
          <button type="button" aria-label="Đăng xuất" disabled={isLoggingOut} onClick={() => void onLogout()} className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none transition-colors hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50">
            <LogOut aria-hidden="true" className="size-5" />
          </button>
        </div>
      </aside>

      <nav aria-label="Điều hướng nhanh" className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#c4c6d2]/70 bg-white px-4 lg:hidden">
        <Link href="/dashboard" className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><House aria-hidden="true" className="size-5" /><span className="sr-only">Tổng quan hệ thống</span></Link>
        <Link href="/dashboard/programs" aria-current="page" className="grid size-10 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><LayoutGrid aria-hidden="true" className="size-5" /><span className="sr-only">Chương trình</span></Link>
        <button type="button" aria-label="Cài đặt" className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Settings aria-hidden="true" className="size-5" /></button>
        <button type="button" aria-label="Đăng xuất" disabled={isLoggingOut} onClick={() => void onLogout()} className="grid size-10 place-items-center rounded-lg text-[#728287] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:opacity-50"><LogOut aria-hidden="true" className="size-5" /></button>
      </nav>
    </>
  );
}

function ProgramsContent({
  isLoggingOut,
  onLogout,
  userName,
}: {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  userName: string;
}) {
  const [faculty, setFaculty] = useState("Tất cả khoa");
  const [query, setQuery] = useState("");
  const [selectedCode, setSelectedCode] = useState(programs[0].code);
  const [status, setStatus] = useState<"Tất cả trạng thái" | ProgramStatus>("Tất cả trạng thái");

  const visiblePrograms = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("vi");

    return programs.filter((program) => {
      const matchesFaculty = faculty === "Tất cả khoa" || program.faculty === faculty;
      const matchesStatus = status === "Tất cả trạng thái" || program.status === status;
      const matchesQuery = !normalizedQuery || [program.name, program.code, program.faculty].some((value) => value.toLocaleLowerCase("vi").includes(normalizedQuery));

      return matchesFaculty && matchesStatus && matchesQuery;
    });
  }, [faculty, query, status]);

  const selectedProgram = programs.find((program) => program.code === selectedCode) ?? visiblePrograms[0] ?? programs[0];

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-20 text-[#191c1e] lg:pb-0">
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2]/70 bg-[#f7f9fc] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
        <Link href="/dashboard" className="flex h-full min-w-0 flex-1 items-center gap-3 px-4 outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-[#395ca5]/35 lg:max-w-[380px] lg:flex-none">
          <img src="/login/logo.webp" alt="Logo IUH" className="h-14 w-[132px] shrink-0 object-contain" />
          <span className="min-w-0 font-[family-name:var(--font-hanken)] text-[16px] font-bold leading-5 tracking-[-0.02em] text-[#002b6b] sm:text-[20px] sm:leading-6">Quản lý Kỹ sư tài năng</span>
        </Link>
        <nav aria-label="Điều hướng đầu trang" className="ml-auto flex h-full shrink-0 items-center gap-3 pr-3 text-sm text-[#434651] sm:gap-5 sm:pr-8">
          <Link href="/dashboard" className="hidden h-full items-center outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-[#395ca5]/35 sm:flex">Trang chủ</Link>
          <Link href="/dashboard/programs" aria-current="page" className="hidden h-full items-center border-b-2 border-[#002b6b] font-semibold text-[#002b6b] outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-[#395ca5]/35 sm:flex">Quản lý chương trình</Link>
          <button type="button" aria-label="Thông báo" className="grid size-10 place-items-center rounded-lg outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Bell aria-hidden="true" className="size-5" /></button>
          <button type="button" aria-label="Trợ giúp" className="hidden size-10 place-items-center rounded-lg outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 md:grid"><HelpCircle aria-hidden="true" className="size-5" /></button>
          <span aria-label={`Tài khoản ${userName}`} className="rounded-full"><img src="/dashboard/admin-avatar.png" alt="" className="size-8 rounded-full object-cover" /></span>
        </nav>
      </header>

      <AppNavigation onLogout={onLogout} isLoggingOut={isLoggingOut} />

      <div className="pt-16 lg:pl-16">
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
          <section aria-labelledby="programs-title" className="space-y-6">
            <div className="space-y-1">
              <h1 id="programs-title" className="font-[family-name:var(--font-hanken)] text-[24px] font-semibold leading-8 tracking-[-0.02em]">Quản lý chương trình học nâng cao</h1>
              <p className="text-sm leading-5 text-[#434651]">Danh sách và quản lý các chương trình đào tạo kỹ sư tài năng</p>
            </div>

            <section aria-label="Tìm kiếm và lọc chương trình" className="rounded-xl border border-[#c4c6d2]/30 bg-white p-5 shadow-[0_4px_10px_rgba(0,0,0,0.05)]">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                <div className="grid min-w-0 flex-1 gap-4 md:grid-cols-[minmax(240px,384px)_minmax(150px,1fr)_minmax(180px,1fr)] xl:max-w-[720px]">
                  <label className="relative block">
                    <span className="sr-only">Tìm tên chương trình</span>
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#747782]" />
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm tên chương trình..." className="h-10 w-full rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] py-2 pl-10 pr-3 text-sm text-[#191c1e] outline-none placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20" />
                  </label>
                  <label className="relative block">
                    <span className="sr-only">Khoa phụ trách</span>
                    <select value={faculty} onChange={(event) => setFaculty(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] px-3 pr-9 text-sm text-[#191c1e] outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20">
                      {facultyOptions.map((option) => <option key={option}>{option}</option>)}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#747782]" />
                  </label>
                  <label className="relative block">
                    <span className="sr-only">Trạng thái chương trình</span>
                    <select value={status} onChange={(event) => setStatus(event.target.value as "Tất cả trạng thái" | ProgramStatus)} className="h-10 w-full appearance-none rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] px-3 pr-9 text-sm text-[#191c1e] outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20">
                      <option>Tất cả trạng thái</option>
                      <option>Hoạt động</option>
                      <option>Ngừng kích hoạt</option>
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#747782]" />
                  </label>
                </div>
                <button type="button" title="Chức năng tạo chương trình cần được kết nối với API được phân quyền." className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#002b6b] px-4 text-[12px] font-semibold tracking-[0.05em] text-white outline-none transition-colors hover:bg-[#1a428a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 xl:ml-auto">
                  <Plus aria-hidden="true" className="size-4" />
                  Tạo chương trình mới
                </button>
              </div>
            </section>

            <div className="grid min-h-[500px] gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(320px,4fr)]">
              <section aria-label="Danh sách chương trình" className="overflow-hidden rounded-xl border border-[#c4c6d2]/30 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                <div className="overflow-x-auto">
                  <table className="min-w-[760px] w-full border-collapse text-left">
                    <thead className="bg-[#f2f4f7] text-[12px] font-semibold tracking-[0.05em] text-[#434651] uppercase">
                      <tr>
                        <th scope="col" className="w-[28%] px-5 py-4">Tên chương trình</th>
                        <th scope="col" className="w-[20%] px-4 py-4">Khoa phụ trách</th>
                        <th scope="col" className="w-[27%] px-4 py-4">Mô tả ngắn</th>
                        <th scope="col" className="w-[12%] px-4 py-4">Trạng thái</th>
                        <th scope="col" className="w-[7%] px-3 py-4 text-center">Đợt tuyển</th>
                        <th scope="col" className="w-[6%] px-3 py-4 text-center">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e0e3e6]">
                      {visiblePrograms.map((program) => {
                        const isSelected = program.code === selectedProgram.code;

                        return (
                          <tr key={program.code} className={`cursor-pointer transition-colors ${isSelected ? "bg-[#f0f4ff]" : "hover:bg-[#f7f9fc]"}`} onClick={() => setSelectedCode(program.code)}>
                            <td className="px-5 py-5 align-top"><button type="button" onClick={() => setSelectedCode(program.code)} className="text-left text-sm font-semibold leading-5 text-[#002b6b] outline-none hover:underline focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><span className="block">{program.name}</span><span className="mt-1 block text-[13px] font-normal leading-[18px] text-[#434651]">Mã: {program.code}</span></button></td>
                            <td className="px-4 py-5 align-top text-sm leading-5 text-[#434651]">{program.faculty}</td>
                            <td className="px-4 py-5 align-top text-sm leading-5 text-[#434651]">{program.description}</td>
                            <td className="px-4 py-5 align-top"><StatusBadge status={program.status} /></td>
                            <td className="px-3 py-5 text-center align-top text-sm font-semibold leading-5">{program.intakeCount}</td>
                            <td className="px-3 py-5 align-top"><div className="flex items-center justify-center gap-2"><button type="button" aria-label={`Xem ${program.name}`} onClick={(event) => { event.stopPropagation(); setSelectedCode(program.code); }} className="grid size-8 place-items-center rounded-lg text-[#434651] outline-none transition-colors hover:bg-[#d9e2ff] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Eye aria-hidden="true" className="size-[18px]" /></button><button type="button" aria-label={`Chỉnh sửa ${program.name}`} title="Chức năng chỉnh sửa cần được kết nối với API được phân quyền." onClick={(event) => event.stopPropagation()} className="grid size-8 place-items-center rounded-lg text-[#434651] outline-none transition-colors hover:bg-[#d9e2ff] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Pencil aria-hidden="true" className="size-4" /></button></div></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {visiblePrograms.length === 0 ? <div className="grid min-h-64 place-items-center px-6 text-center"><div><p className="text-sm font-semibold">Không tìm thấy chương trình phù hợp</p><p className="mt-1 text-[13px] leading-[18px] text-[#434651]">Hãy thay đổi từ khóa hoặc bộ lọc để xem thêm kết quả.</p></div></div> : null}
                <footer className="flex flex-col gap-3 border-t border-[#e0e3e6] px-5 py-3 text-[13px] leading-[18px] text-[#434651] sm:flex-row sm:items-center sm:justify-between"><p>Hiển thị {visiblePrograms.length === 0 ? 0 : 1}-{visiblePrograms.length} trong 12 chương trình</p><div className="flex gap-2"><button type="button" disabled className="rounded-md border border-[#e0e3e6] px-3 py-1 text-[#747782] disabled:cursor-not-allowed disabled:opacity-70">Trước</button><button type="button" disabled className="rounded-md border border-[#e0e3e6] px-3 py-1 text-[#747782] disabled:cursor-not-allowed disabled:opacity-70">Sau</button></div></footer>
              </section>

              <aside aria-labelledby="program-detail-title" className="flex min-h-[500px] flex-col rounded-xl border border-[#c4c6d2]/30 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
                <div className="flex gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-lg border border-[#91b1ff] bg-[#d9e2ff] text-[#002b6b]"><GraduationCap aria-hidden="true" className="size-7" /></span><div className="min-w-0"><StatusBadge status={selectedProgram.status} /><h2 id="program-detail-title" className="mt-3 font-[family-name:var(--font-hanken)] text-lg font-semibold leading-6 text-[#002b6b]">{selectedProgram.name}</h2><p className="mt-1 text-[13px] leading-[18px] text-[#434651]">Mã: {selectedProgram.code}</p></div></div>
                <dl className="mt-6 grid grid-cols-2 gap-4"><div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3"><dt className="text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#747782]">Khoa phụ trách</dt><dd className="mt-1 text-sm font-semibold leading-5">{selectedProgram.faculty.replace("Khoa ", "")}</dd></div><div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3"><dt className="text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#747782]">Ngày tạo</dt><dd className="mt-1 text-sm font-semibold leading-5">15/08/2023</dd></div><div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3"><dt className="text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#747782]">Chỉ tiêu tổng</dt><dd className="mt-1 text-sm font-semibold leading-5">120 Sinh viên/Năm</dd></div><div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3"><dt className="text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#747782]">Đợt đang mở</dt><dd className="mt-1 text-sm font-semibold leading-5 text-[#002b6b]">Kỳ Thu 2024</dd></div></dl>
                <div className="mt-6"><h3 className="border-b border-[#c4c6d2] pb-1 text-[12px] font-semibold leading-4 tracking-[0.05em] text-[#434651] uppercase">Mô tả chi tiết</h3><p className="mt-3 text-sm leading-[22px] text-[#434651]">Chương trình đào tạo mũi nhọn được thiết kế theo tiêu chuẩn quốc tế, tập trung chuyên sâu vào các lĩnh vực kỹ thuật và phát triển năng lực đổi mới sáng tạo cho sinh viên.</p></div>
                <div className="mt-auto grid grid-cols-2 gap-3 border-t border-[#e0e3e6] pt-4"><button type="button" title="Chức năng chỉnh sửa cần được kết nối với API được phân quyền." className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#c4c6d2] text-[12px] font-semibold tracking-[0.05em] outline-none transition-colors hover:bg-[#f2f4f7] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"><Pencil aria-hidden="true" className="size-4" />Chỉnh sửa</button><button type="button" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#91b1ff] bg-[#e9effa] text-[12px] font-semibold tracking-[0.05em] text-[#002b6b] outline-none transition-colors hover:bg-[#d9e2ff] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35">Xem chi tiết<ChevronDown aria-hidden="true" className="size-4 -rotate-90" /></button></div>
              </aside>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export function ProgramsView() {
  return <DashboardSession>{({ user, isLoggingOut, logout }) => <ProgramsContent userName={user.name} isLoggingOut={isLoggingOut} onLogout={logout} />}</DashboardSession>;
}
