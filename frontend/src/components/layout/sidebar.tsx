'use client';

import {
  ClipboardList,
  FolderKanban,
  House,
  LayoutGrid,
  Lock,
  LogOut,
  type LucideIcon,
  Medal,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useSidebar } from '@/components/layout/sidebar-context';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

interface NavigationItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface NavigationGroup {
  items: NavigationItem[];
  label: string;
}

interface DashboardSidebarProps {
  isLoggingOut?: boolean;
  onLogout?: () => Promise<void>;
  permissions?: readonly string[];
  roleCodes: readonly RoleCode[];
}

const navigationGroups: NavigationGroup[] = [
  {
    label: 'TỔNG QUAN',
    items: [{ href: '/dashboard', icon: House, label: 'Tổng quan' }],
  },
  {
    label: 'CHƯƠNG TRÌNH',
    items: [
      { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
      {
        href: '/dashboard/evaluation-criteria',
        icon: ClipboardList,
        label: 'Tiêu chí đánh giá',
      },
      { href: '/dashboard/coordinators', icon: UserCheck, label: 'Quản lý Người phụ trách' },
      { href: '/dashboard/applications', icon: FolderKanban, label: 'Hồ sơ' },
      { href: '/dashboard/achievements', icon: Medal, label: 'Thành tích' },
    ],
  },
  {
    label: 'QUẢN LÝ & PHÂN QUYỀN',
    items: [
      { href: '/dashboard/users', icon: Users, label: 'Quản lý tài khoản' },
      { href: '/dashboard/roles', icon: Shield, label: 'Quản lý vai trò' },
      { href: '/dashboard/permissions', icon: Lock, label: 'Phân quyền' },
    ],
  },
];

function isActivePath(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname.startsWith(href);
}

function NavigationLink({
  item,
  mobile = false,
  collapsed = false,
}: {
  collapsed?: boolean;
  item: NavigationItem;
  mobile?: boolean;
}) {
  const pathname = usePathname();
  const isActive = isActivePath(pathname, item.href);
  const Icon = item.icon;

  if (mobile || collapsed) {
    const className = `grid size-10 place-items-center rounded outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${isActive
      ? mobile
        ? 'bg-[#d9e2ff] text-[#002b6b] font-semibold'
        : 'bg-[#002b6b] text-white shadow-md'
      : 'text-[#5c6b73] hover:bg-[#e0e3e6] hover:text-[#002b6b]'
      }`;

    return (
      <Link
        href={item.href}
        title={item.label}
        aria-current={isActive ? 'page' : undefined}
        style={{ borderRadius: 4 }}
        className={className}
      >
        <Icon aria-hidden="true" className="size-[18px]" />
        <span className="sr-only">{item.label}</span>
      </Link>
    );
  }

  const className = `flex w-full items-center gap-2.5 rounded px-3 py-2 text-[13px] font-medium outline-none transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${isActive
    ? 'bg-[#002b6b] text-white shadow-md font-semibold'
    : 'text-[#434651] hover:bg-[#e0e3e6] hover:text-[#002b6b]'
    }`;

  return (
    <Link
      href={item.href}
      title={item.label}
      aria-current={isActive ? 'page' : undefined}
      style={{ borderRadius: 4 }}
      className={className}
    >
      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function DashboardSidebar({
  isLoggingOut,
  onLogout,
  permissions,
  roleCodes,
}: DashboardSidebarProps) {
  const { isCollapsed } = useSidebar();

  // Filter groups and their permitted items using both roleCodes and dynamic permissions!
  const filteredGroups = navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        canAccessDashboardPath(roleCodes, item.href, permissions),
      ),
    }))
    .filter((group) => group.items.length > 0);

  // Flat list for mobile bottom navigation
  const allPermittedItems = filteredGroups.flatMap((g) => g.items);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`fixed top-16 bottom-0 left-0 z-30 hidden border-r border-[#c4c6d2]/70 bg-[#f2f4f7] py-3 transition-[width] duration-200 lg:flex lg:flex-col lg:justify-between overflow-y-auto ${isCollapsed ? 'w-16 items-center px-0' : 'w-64 px-3'
          }`}
      >
        <nav aria-label="Điều hướng chính" className="flex flex-col w-full gap-1.5">
          {filteredGroups.map((group, groupIdx) => (
            <div key={group.label} className="w-full">
              {/* Group Header */}
              {isCollapsed ? (
                groupIdx > 0 && <div className="w-8 h-px bg-[#c4c6d2]/70 my-2 mx-auto" />
              ) : (
                <div className="flex items-center justify-center my-2 px-1">
                  <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#c4c6d2]/80 to-[#c4c6d2]/80" />
                  <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#5c6b73]">
                    {group.label}
                  </span>
                  <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#c4c6d2]/80 to-[#c4c6d2]/80" />
                </div>
              )}

              {/* Group Items */}
              <div className={`flex flex-col ${isCollapsed ? 'items-center gap-1.5' : 'gap-1'}`}>
                {group.items.map((item) => (
                  <NavigationLink key={item.href} item={item} collapsed={isCollapsed} />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#c4c6d2]/70 bg-white px-4 lg:hidden"
      >
        {allPermittedItems.map((item) => (
          <NavigationLink key={item.href} item={item} mobile />
        ))}
        {onLogout ? (
          <button
            type="button"
            aria-label="Đăng xuất"
            disabled={isLoggingOut}
            onClick={() => void onLogout()}
            className="grid size-10 place-items-center rounded-lg text-[#728287] transition-colors outline-none hover:bg-[#ffdad6] hover:text-[#93000a] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </nav>
    </>
  );
}
