'use client';

import {
  ClipboardList,
  FolderKanban,
  House,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Medal,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

interface NavigationItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface DashboardSidebarProps {
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
  roleCodes: readonly RoleCode[];
}

const navigationItems: NavigationItem[] = [
  { href: '/dashboard', icon: House, label: 'Tổng quan hệ thống' },
  { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
  {
    href: '/dashboard/evaluation-criteria',
    icon: ClipboardList,
    label: 'Tiêu chí đánh giá',
  },
  { href: '/dashboard/coordinators', icon: UserCheck, label: 'Người phụ trách ngành' },
  { href: '/dashboard/users', icon: Users, label: 'Quản lý tài khoản' },
  { href: '/dashboard/applications', icon: FolderKanban, label: 'Hồ sơ' },
  { href: '/dashboard/achievements', icon: Medal, label: 'Thành tích' },
];

function isActivePath(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname.startsWith(href);
}

function NavigationLink({ item, mobile = false }: { item: NavigationItem; mobile?: boolean }) {
  const pathname = usePathname();
  const isActive = isActivePath(pathname, item.href);
  const Icon = item.icon;
  const className = mobile
    ? `grid size-10 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${
        isActive
          ? 'bg-[#d9e2ff] text-[#002b6b]'
          : 'text-[#728287] hover:bg-[#e0e3e6] hover:text-[#002b6b]'
      }`
    : `grid size-10 place-items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 ${
        isActive
          ? 'bg-[#1a428a] text-white'
          : 'text-[#728287] hover:bg-[#e0e3e6] hover:text-[#002b6b]'
      }`;

  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={isActive ? 'page' : undefined}
      className={className}
    >
      <Icon aria-hidden="true" className="size-5" />
      <span className="sr-only">{item.label}</span>
    </Link>
  );
}

export function DashboardSidebar({ isLoggingOut, onLogout, roleCodes }: DashboardSidebarProps) {
  const permittedNavigationItems = navigationItems.filter((item) =>
    canAccessDashboardPath(roleCodes, item.href),
  );

  return (
    <>
      <aside className="fixed top-16 bottom-0 left-0 z-30 hidden w-16 border-r border-[#c4c6d2]/70 bg-[#f2f4f7] lg:flex lg:flex-col lg:items-center lg:justify-between lg:py-6">
        <nav aria-label="Điều hướng chính" className="flex flex-col items-center gap-4">
          {permittedNavigationItems.map((item) => (
            <NavigationLink key={item.href} item={item} />
          ))}
        </nav>
        <div className="flex flex-col items-center gap-4">
          <button
            type="button"
            aria-label="Cài đặt"
            className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#e0e3e6] hover:text-[#002b6b] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <Settings aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Đăng xuất"
            disabled={isLoggingOut}
            onClick={() => void onLogout()}
            className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut aria-hidden="true" className="size-5" />
          </button>
        </div>
      </aside>

      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#c4c6d2]/70 bg-white px-4 lg:hidden"
      >
        {permittedNavigationItems.map((item) => (
          <NavigationLink key={item.href} item={item} mobile />
        ))}
        <button
          type="button"
          aria-label="Đăng xuất"
          disabled={isLoggingOut}
          onClick={() => void onLogout()}
          className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LogOut aria-hidden="true" className="size-5" />
        </button>
      </nav>
    </>
  );
}
