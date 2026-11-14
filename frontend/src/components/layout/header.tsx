'use client';

import { ChevronDown, CircleHelp, LogOut, Menu, Palette, User } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AboutGuideModal } from '@/components/layout/about-guide-modal';
import { SidebarBrand } from '@/components/layout/sidebar-brand';
import { useSidebar } from '@/components/layout/sidebar-context';
import { ThemeModeToggle } from '@/components/layout/theme-mode-toggle';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { NotificationBell } from '@/features/notifications/components/notification-center';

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
  roleCodes,
  userName,
}: DashboardHeaderProps) {
  const { toggleMobileSidebar } = useSidebar();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const avatarSrc = imageError || !avatarUrl ? '/default-avatar.svg' : avatarUrl;
  const isStudent = roleCodes?.includes('STUDENT') ?? false;
  const homeHref = isStudent ? '/dashboard' : '/dashboard/programs';

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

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
    <header className="border-line bg-bg fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-3.5 shadow-sm transition-[padding-left] duration-200 sm:px-6 lg:pr-8 lg:pl-[calc(var(--sidebar-width)_+_1.5rem)]">
      {/* Mobile Menu Toggle & Branding */}
      <div className="flex items-center gap-2.5 lg:hidden">
        {!isStudent && (
          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Mở menu điều hướng"
            className="text-fg-muted hover:bg-surface-3 hover:text-accent focus-visible:ring-surface-tint/40 grid size-9 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
          >
            <Menu className="size-5" />
          </button>
        )}
        <SidebarBrand homeHref={homeHref} isSidebarExpanded={true} />
      </div>
      {/* Right Controls */}
      <div className="text-fg-muted ml-auto flex h-full shrink-0 items-center gap-1 text-sm">
        <NotificationBell />
        <button
          type="button"
          onClick={() => setIsGuideOpen(true)}
          aria-label="Hướng dẫn sử dụng hệ thống"
          title="Hướng dẫn sử dụng hệ thống"
          className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 grid size-9 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          <CircleHelp aria-hidden="true" className="text-fg-subtle size-[18px]" />
        </button>

        <ThemeModeToggle />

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
                  href="/dashboard/system-config/appearance"
                  onClick={() => setIsDropdownOpen(false)}
                  className="text-fg-muted hover:bg-surface-2 hover:text-accent focus-visible:ring-accent flex w-full items-center gap-2.5 px-4 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Palette className="text-fg-subtle size-4" />
                  <span>Tùy chỉnh giao diện</span>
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

      <AboutGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        roleCodes={roleCodes}
      />
    </header>
  );
}
