'use client';

import { CircleHelp, LogOut, Menu, Palette, User } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { SidebarBrand } from '@/components/layout/sidebar-brand';
import { useSidebar } from '@/components/layout/sidebar-context';
import { ThemeModeToggle } from '@/components/layout/theme-mode-toggle';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { minimizeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { AiAssistantLauncher } from '@/features/ai-assistant/components/ai-assistant-launcher';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { NotificationBell } from '@/features/notifications/components/notification-center';
import { WorkspaceTabBar } from '@/features/workspace-tabs/components/workspace-tab-bar';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';

const AboutGuideModal = dynamic(
  () => import('@/components/layout/about-guide-modal').then((m) => m.AboutGuideModal),
  { ssr: false },
);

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
  const { isCollapsed, toggleMobileSidebar, toggleSidebar } = useSidebar();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const hasAvatarImage = Boolean(avatarUrl) && !imageError;
  const initialLetter = getAvatarInitial(userName);
  const avatarBgClass = getAvatarBgClass(userName);
  const isStudent = roleCodes?.includes('STUDENT') ?? false;
  const homeHref = '/dashboard';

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
    <header
      data-appearance-header
      className="border-line bg-bg fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b px-3 shadow-2xs sm:px-4 lg:border-b-0 lg:pr-4 lg:pl-3 lg:shadow-none"
    >
      {/* Google-style Menu Toggle & Branding */}
      <div className="flex shrink-0 items-center gap-2">
        {!isStudent && (
          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Mở menu điều hướng"
            className="text-fg-muted hover:bg-surface-3 hover:text-accent focus-visible:ring-surface-tint/40 grid size-10 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:hidden"
          >
            <Menu className="size-5" />
          </button>
        )}
        <SimpleTooltip
          side="bottom"
          content={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          sideOffset={6}
        >
          <button
            type="button"
            data-header-icon-btn
            onClick={toggleSidebar}
            aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            className="text-fg-muted hover:bg-surface-3 hover:text-accent focus-visible:ring-surface-tint/40 hidden size-10 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:grid"
          >
            <Menu className="size-5" />
          </button>
        </SimpleTooltip>
        <div className="hidden sm:block">
          <SidebarBrand homeHref={homeHref} isSidebarExpanded={true} compactOnMobile={false} />
        </div>
      </div>

      {/* Workspace Tabs */}
      <WorkspaceTabBar homeHref={homeHref} />

      {/* Right Controls */}
      <div className="text-fg-muted ml-auto flex h-full shrink-0 items-center gap-2 text-sm">
        <div data-header-utility className="flex items-center gap-1 bg-transparent">
          <AiAssistantLauncher />
          <NotificationBell />
          <button
            type="button"
            data-header-icon-btn
            onClick={() => {
              minimizeAiAssistant();
              setIsGuideOpen(true);
            }}
            aria-label="Hướng dẫn sử dụng hệ thống"
            title="Hướng dẫn sử dụng hệ thống"
            className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 grid size-9 place-items-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <CircleHelp aria-hidden="true" className="text-fg-subtle size-[18px]" />
          </button>

          <ThemeModeToggle />
        </div>

        {/* Avatar Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <SimpleTooltip side="bottom" content={userName} sideOffset={6}>
            <button
              type="button"
              onClick={() => {
                if (!isDropdownOpen) {
                  minimizeAiAssistant();
                }
                setIsDropdownOpen((prev) => !prev);
              }}
              aria-expanded={isDropdownOpen}
              aria-haspopup="true"
              aria-label={`Tài khoản ${userName}`}
              className="hover:ring-surface-tint/35 focus-visible:ring-surface-tint/50 flex size-9 cursor-pointer items-center justify-center rounded-full ring-2 ring-transparent transition-all outline-none focus-visible:ring-2"
            >
              {hasAvatarImage ? (
                <img
                  src={avatarUrl!}
                  onError={() => setImageError(true)}
                  alt={userName}
                  className="size-full rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`flex size-full items-center justify-center rounded-full text-sm font-semibold text-white select-none ${avatarBgClass}`}
                >
                  {initialLetter}
                </span>
              )}
            </button>
          </SimpleTooltip>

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

      {isGuideOpen ? (
        <AboutGuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          roleCodes={roleCodes}
        />
      ) : null}
    </header>
  );
}
