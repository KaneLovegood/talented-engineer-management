'use client';

import {
  Bell,
  ChevronDown,
  CircleHelp,
  LogOut,
  Menu,
  Settings,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { useSidebar } from '@/components/layout/sidebar-context';
import type { RoleCode } from '@/features/auth/types/auth.types';

interface DashboardHeaderProps {
  avatarUrl?: string | null;
  isLoggingOut?: boolean;
  onLogout?: () => Promise<void>;
  roleCodes?: readonly RoleCode[];
  userName: string;
}

export function DashboardHeader({
  avatarUrl,
  isLoggingOut,
  onLogout,
  userName,
}: DashboardHeaderProps) {
  const { toggleMobileSidebar } = useSidebar();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const avatarSrc = imageError || !avatarUrl ? '/default-avatar.svg' : avatarUrl;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b border-[#e0e3e6] bg-[#f7f9fc] px-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-[padding-left] duration-200 sm:px-6 lg:pr-8 lg:pl-[calc(var(--sidebar-width)+1.5rem)]">
      {/* Mobile Menu Toggle & Branding */}
      <div className="flex items-center gap-2.5 lg:hidden">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Mở menu điều hướng"
          className="grid size-9 cursor-pointer place-items-center rounded-lg text-[#434651] transition-colors outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
        >
          <Menu className="size-5" />
        </button>
        <Link
          href="/dashboard"
          className="flex items-center outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
        >
          <img
            src="/login/logo.webp"
            alt="Logo IUH"
            className="h-7 w-auto max-w-[140px] object-contain sm:h-8 sm:max-w-[180px]"
          />
        </Link>
      </div>
      {/* Right Controls */}
      <div className="ml-auto flex h-full shrink-0 items-center gap-1 text-sm text-[#434651]">
        <button
          type="button"
          aria-label="Thông báo"
          className="grid size-9 place-items-center rounded-lg transition-colors outline-none hover:bg-[#e0e3e6] focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
        >
          <Bell aria-hidden="true" className="size-[18px] text-[#5c6b73]" />
        </button>
        <button
          type="button"
          aria-label="Trợ giúp"
          className="hidden size-9 place-items-center rounded-lg transition-colors outline-none hover:bg-[#e0e3e6] focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 md:grid"
        >
          <CircleHelp aria-hidden="true" className="size-[18px] text-[#5c6b73]" />
        </button>

        {/* User Name & Avatar Dropdown */}
        <div className="relative ml-2" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="true"
            aria-label={`Tài khoản ${userName}`}
            className="flex items-center gap-2 rounded-lg py-1 pr-1.5 pl-2 transition-colors outline-none hover:bg-[#e0e3e6] focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
          >
            <span className="hidden max-w-[160px] truncate text-xs font-semibold text-[#002b6b] sm:inline-block">
              {userName}
            </span>
            <img
              src={avatarSrc}
              onError={() => setImageError(true)}
              alt={userName}
              className="size-8 shrink-0 rounded-full border border-[#c4c6d2]/50 object-cover"
            />
            <ChevronDown
              aria-hidden="true"
              className={`size-3.5 text-[#5a6067] transition-transform duration-200 ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDropdownOpen && (
            <div className="animate-in fade-in slide-in-from-top-2 absolute right-0 z-50 mt-2 w-56 rounded-xl border border-[#e0e3e6] bg-white py-2 shadow-lg ring-1 ring-black/5 duration-150">
              <div className="border-b border-[#e0e3e6] px-4 py-2">
                <p className="text-xs font-medium text-[#728287]">Tài khoản</p>
                <p className="truncate text-sm font-semibold text-[#002b6b]">{userName}</p>
              </div>

              <div className="py-1">
                <Link
                  href="/dashboard/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b] transition-colors"
                >
                  <User className="size-4 text-[#728287]" />
                  <span>Trang cá nhân</span>
                </Link>
                <Link
                  href="/dashboard/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#434651] transition-colors hover:bg-[#f2f4f7] hover:text-[#002b6b]"
                >
                  <Settings className="size-4 text-[#728287]" />
                  <span>Cài đặt</span>
                </Link>
                {onLogout ? (
                  <button
                    type="button"
                    disabled={isLoggingOut}
                    onClick={() => {
                      setIsDropdownOpen(false);
                      void onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#ba1a1a] transition-colors hover:bg-[#ffdad6]/50 disabled:opacity-50"
                  >
                    <LogOut className="size-4 text-[#ba1a1a]" />
                    <span>Đăng xuất</span>
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
