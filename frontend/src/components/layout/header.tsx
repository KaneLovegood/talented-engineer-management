'use client';

import { Bell, ChevronDown, CircleHelp, LogOut, Menu, Settings, User } from 'lucide-react';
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
    <header className="border-line bg-bg fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-3.5 shadow-sm transition-[padding-left] duration-200 sm:px-6 lg:pr-8 lg:pl-[calc(var(--sidebar-width)+1.5rem)]">
      {/* Mobile Menu Toggle & Branding */}
      <div className="flex items-center gap-2.5 lg:hidden">
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-label="Mở menu điều hướng"
          className="text-fg-muted hover:bg-surface-3 hover:text-accent focus-visible:ring-surface-tint/40 grid size-9 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          <Menu className="size-5" />
        </button>
        <Link
          href="/dashboard"
          className="focus-visible:ring-surface-tint/40 flex items-center outline-none focus-visible:ring-2"
        >
          <img
            src="/login/logo.webp"
            alt="Logo IUH"
            className="h-7 w-auto max-w-[140px] object-contain sm:h-8 sm:max-w-[180px]"
          />
        </Link>
      </div>
      {/* Right Controls */}
      <div className="text-fg-muted ml-auto flex h-full shrink-0 items-center gap-1 text-sm">
        <button
          type="button"
          aria-label="Thông báo"
          className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 grid size-9 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          <Bell aria-hidden="true" className="text-fg-subtle size-[18px]" />
        </button>
        <button
          type="button"
          aria-label="Trợ giúp"
          className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 hidden size-9 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 md:grid"
        >
          <CircleHelp aria-hidden="true" className="text-fg-subtle size-[18px]" />
        </button>

        {/* User Name & Avatar Dropdown */}
        <div className="relative ml-2" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="true"
            aria-label={`Tài khoản ${userName}`}
            className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 flex items-center gap-2 rounded-lg py-1 pr-1.5 pl-2 transition-colors outline-none focus-visible:ring-2"
          >
            <span className="text-accent hidden max-w-[160px] truncate text-xs font-semibold sm:inline-block">
              {userName}
            </span>
            <img
              src={avatarSrc}
              onError={() => setImageError(true)}
              alt={userName}
              className="border-line/50 size-8 shrink-0 rounded-full border object-cover"
            />
            <ChevronDown
              aria-hidden="true"
              className={`text-fg-subtle size-3.5 transition-transform duration-200 ${
                isDropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDropdownOpen && (
            <div className="animate-in fade-in slide-in-from-top-2 border-line bg-surface absolute right-0 z-50 mt-2 w-56 rounded-xl border py-2 shadow-lg ring-1 ring-black/5 duration-150">
              <div className="border-line border-b px-4 py-2">
                <p className="text-fg-subtle text-xs font-medium">Tài khoản</p>
                <p className="text-accent truncate text-sm font-semibold">{userName}</p>
              </div>

              <div className="py-1">
                <Link
                  href="/dashboard/profile"
                  onClick={() => setIsDropdownOpen(false)}
                  className="text-fg-muted hover:bg-surface-2 hover:text-accent flex w-full items-center gap-2.5 px-4 py-2 text-sm transition-colors"
                >
                  <User className="text-fg-subtle size-4" />
                  <span>Trang cá nhân</span>
                </Link>
                <Link
                  href="/dashboard/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="text-fg-muted hover:bg-surface-2 hover:text-accent flex w-full items-center gap-2.5 px-4 py-2 text-sm transition-colors"
                >
                  <Settings className="text-fg-subtle size-4" />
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
                    className="text-danger hover:bg-danger-soft/50 flex w-full items-center gap-2.5 px-4 py-2 text-sm transition-colors disabled:opacity-50"
                  >
                    <LogOut className="text-danger size-4" />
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
