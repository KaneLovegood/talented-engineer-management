'use client';

import {
  Bell,
  ChevronDown,
  CircleHelp,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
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
  const { isCollapsed, toggleSidebar } = useSidebar();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [avatarSrc, setAvatarSrc] = useState<string>(avatarUrl || '/default-avatar.svg');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarSrc(avatarUrl || '/default-avatar.svg');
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
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center border-b border-[#c4c6d2]/70 bg-[#f7f9fc] shadow-[0_1px_1px_rgba(0,0,0,0.05)]">
      <div
        className={`flex h-full items-center transition-[width] duration-200 border-r border-[#c4c6d2]/70 ${
          isCollapsed ? 'w-16 justify-center px-0' : 'w-64 justify-between px-4'
        }`}
      >
        {!isCollapsed && (
          <Link
            href="/dashboard"
            className="flex min-w-0 items-center gap-2.5 outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <img
              src="/login/logo.webp"
              alt="Logo IUH"
              className="h-10 w-[150px] shrink-0 object-contain"
            />
          </Link>
        )}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          title={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          className="grid size-10 shrink-0 place-items-center rounded-xl text-[#5a6067] hover:bg-[#e0e3e6] hover:text-[#002b6b] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#395ca5]"
        >
          {isCollapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
        </button>
      </div>

      <div className="ml-auto flex h-full shrink-0 items-center pr-3 text-sm text-[#434651] sm:pr-8">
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

        {/* User Name & Avatar Dropdown Trigger */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            aria-expanded={isDropdownOpen}
            aria-haspopup="true"
            aria-label={`Tài khoản ${userName}`}
            className="flex items-center gap-2 rounded-lg px-2 py-1 transition-colors hover:bg-[#e0e3e6] outline-none focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <span className="hidden text-sm font-semibold text-[#002b6b] sm:inline-block max-w-[160px] truncate">
              {userName}
            </span>
            <img
              src={avatarSrc}
              onError={() => setAvatarSrc('/default-avatar.svg')}
              alt={userName}
              className="size-8 rounded-full object-cover border border-[#c4c6d2]/50 shrink-0"
            />
            <ChevronDown
              aria-hidden="true"
              className={`size-4 text-[#5a6067] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''
                }`}
            />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#c4c6d2]/70 bg-white py-2 shadow-lg ring-1 ring-black/5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 py-2 border-b border-[#e0e3e6]">
                <p className="text-xs font-medium text-[#728287]">Tài khoản</p>
                <p className="text-sm font-semibold text-[#002b6b] truncate">{userName}</p>
              </div>

              <div className="py-1">
                <Link
                  href="/dashboard/settings"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b] transition-colors"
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
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-[#ba1a1a] hover:bg-[#ffdad6]/50 transition-colors disabled:opacity-50"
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

