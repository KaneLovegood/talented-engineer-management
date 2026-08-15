"use client";

import { Bell, CircleHelp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { canAccessDashboardPath } from "@/features/auth/authorization";
import type { RoleCode } from "@/features/auth/types/auth.types";

interface DashboardHeaderProps {
  roleCodes: readonly RoleCode[];
  userName: string;
}

export function DashboardHeader({ roleCodes, userName }: DashboardHeaderProps) {
  const pathname = usePathname();
  const isOverview = pathname === "/dashboard";
  const canViewPrograms = canAccessDashboardPath(
    roleCodes,
    "/dashboard/programs",
  );

  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2]/70 bg-[#f7f9fc] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
      <Link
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
      </Link>

      <nav
        aria-label="Điều hướng đầu trang"
        className="ml-auto flex h-full shrink-0 items-center gap-3 pr-3 text-sm text-[#434651] sm:gap-5 sm:pr-8"
      >
        <Link
          href="/dashboard"
          aria-current={isOverview ? "page" : undefined}
          className={`hidden h-full items-center border-b-2 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 focus-visible:ring-inset sm:flex ${
            isOverview
              ? "border-[#002b6b] font-semibold text-[#002b6b]"
              : "border-transparent hover:text-[#002b6b]"
          }`}
        >
          Trang chủ
        </Link>
        {canViewPrograms ? (
          <Link
            href="/dashboard/programs"
            className="hidden h-full items-center outline-none hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 focus-visible:ring-inset sm:flex"
          >
            Quản lý chương trình
          </Link>
        ) : null}
        <button
          type="button"
          aria-label="Thông báo"
          className="grid size-10 place-items-center rounded-lg transition-colors outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <Bell aria-hidden="true" className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Trợ giúp"
          className="hidden size-10 place-items-center rounded-lg transition-colors outline-none hover:bg-[#e0e3e6] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 md:grid"
        >
          <CircleHelp aria-hidden="true" className="size-5" />
        </button>
        <span aria-label={`Tài khoản ${userName}`} className="rounded-full">
          <img
            src="/dashboard/admin-avatar.png"
            alt=""
            className="size-8 rounded-full object-cover"
          />
        </span>
      </nav>
    </header>
  );
}
