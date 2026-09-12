'use client';

import {
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileBadge,
  FileUser,
  GraduationCap,
  House,
  LayoutGrid,
  Lock,
  LogOut,
  type LucideIcon,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useSidebar } from '@/components/layout/sidebar-context';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

interface NavigationItem {
  href: string;
  icon?: LucideIcon;
  label: string;
}

interface NavigationGroup {
  icon: LucideIcon;
  id: string;
  items: NavigationItem[];
  label: string;
}

interface DashboardSidebarProps {
  isLoggingOut?: boolean;
  onLogout?: () => Promise<void>;
  permissions?: readonly string[];
  roleCodes: readonly RoleCode[];
}

const studentNavigationItems: NavigationItem[] = [
  { href: '/dashboard', icon: House, label: 'Cổng sinh viên' },
  { href: '/dashboard/cycles', icon: CalendarRange, label: 'Đợt xét tuyển' },
  { href: '/dashboard/applications', icon: FileUser, label: 'Hồ sơ xét tuyển' },
  { href: '/dashboard/achievements', icon: FileBadge, label: 'Quản lý thành tích cá nhân' },
];

const staffNavigationGroups: NavigationGroup[] = [
  {
    id: 'programs',
    label: 'CHƯƠNG TRÌNH & ĐÀO TẠO',
    icon: GraduationCap,
    items: [
      { href: '/dashboard/programs', icon: LayoutGrid, label: 'Chương trình' },
      {
        href: '/dashboard/admission-cycles',
        icon: CalendarDays,
        label: 'Đợt xét tuyển',
      },
      {
        href: '/dashboard/scoring',
        icon: ClipboardList,
        label: 'Tiêu chí đánh giá',
      },
      { href: '/dashboard/coordinators', icon: UserCheck, label: 'Người phụ trách' },
    ],
  },
  {
    id: 'management',
    label: 'QUẢN TRỊ HỆ THỐNG',
    icon: ShieldCheck,
    items: [
      { href: '/dashboard/users', icon: Users, label: 'Quản lý tài khoản' },
      { href: '/dashboard/permissions', icon: Lock, label: 'Phân quyền' },
    ],
  },
];

function isActivePath(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname.startsWith(href);
}

export function DashboardSidebar({
  isLoggingOut,
  onLogout,
  permissions,
  roleCodes,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const { closeMobileSidebar, isCollapsed, isMobileOpen, openMobileSidebar, toggleSidebar } =
    useSidebar();

  // Automatically reset mobile sidebar when navigating to a new page
  useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);

  const isExpanded = !isCollapsed;

  // Accordion open/close state for groups (default all open)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    programs: true,
    applications: true,
    management: true,
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const isStudent = roleCodes.includes('STUDENT');
  const isOverviewActive = pathname === '/dashboard';
  const canAccessOverview = canAccessDashboardPath(roleCodes, '/dashboard', permissions);

  const permittedStudentItems = studentNavigationItems.filter((item) =>
    canAccessDashboardPath(roleCodes, item.href, permissions),
  );

  // Filter groups and their permitted items for staff
  const filteredGroups = staffNavigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        canAccessDashboardPath(roleCodes, item.href, permissions),
      ),
    }))
    .filter((group) => group.items.length > 0);

  // Flat list for mobile navigation
  const allPermittedItems: NavigationItem[] = isStudent
    ? permittedStudentItems
    : [
        ...(canAccessOverview ? [{ href: '/dashboard', icon: House, label: 'Tổng quan' }] : []),
        ...filteredGroups.flatMap((g) => g.items),
      ];

  return (
    <>
      {/* Desktop Sidebar - MongoDB Atlas Style with IUH Brand */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 hidden border-r border-[#e0e3e6] bg-white transition-[width] duration-200 select-none lg:flex lg:flex-col lg:justify-between ${
          isExpanded ? 'w-64' : 'w-16'
        }`}
      >
        {/* Top Branding Section */}
        <div className="flex h-16 shrink-0 items-center border-b border-[#e0e3e6]/80 px-3.5">
          {!isExpanded ? (
            <Link
              href="/dashboard"
              className="flex w-full items-center justify-center rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
              title="IUH - KSTN Management"
            >
              <img src="/favicon.ico" alt="Logo IUH" className="size-7 object-contain" />
            </Link>
          ) : (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
            >
              <img
                src="/login/logo.webp"
                alt="Logo IUH"
                className="h-9 w-auto max-w-[170px] object-contain"
              />
            </Link>
          )}
        </div>

        {/* Scrollable Navigation Area */}
        <nav
          aria-label="Điều hướng chính"
          className="flex-1 scrollbar-thin space-y-3.5 overflow-x-hidden overflow-y-auto p-3"
        >
          {isStudent ? (
            <div className="space-y-1">
              {permittedStudentItems.map((item) => {
                const isActive = isActivePath(pathname, item.href);
                const Icon = item.icon || House;

                return !isExpanded ? (
                  <div key={item.href} className="group relative flex justify-center py-1">
                    <Link
                      href={item.href}
                      title={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${
                        isActive
                          ? 'border-[#b6ceff] bg-[#edf3ff] font-semibold text-[#002b6b] shadow-xs'
                          : 'border-transparent text-[#5c6b73] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                      }`}
                    >
                      <Icon className="size-[18px]" />
                    </Link>

                    <div className="pointer-events-none absolute top-1/2 left-full z-50 hidden -translate-y-1/2 pl-2 group-hover:flex">
                      <div className="rounded-md bg-[#191c1e] px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-md">
                        {item.label}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${
                      isActive
                        ? 'border border-[#b6ceff] bg-[#edf3ff] text-[#002b6b] shadow-2xs'
                        : 'border border-transparent text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                    }`}
                  >
                    <Icon
                      className={`size-[18px] shrink-0 ${
                        isActive ? 'text-[#002b6b]' : 'text-[#5c6b73]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <>
              {/* Top Featured Card (Project Overview in Atlas style) */}
              {canAccessOverview && (
                <div className="w-full">
                  {!isExpanded ? (
                    <div className="group relative flex justify-center">
                      <Link
                        href="/dashboard"
                        title="Tổng quan hệ thống"
                        aria-current={isOverviewActive ? 'page' : undefined}
                        className={`grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${
                          isOverviewActive
                            ? 'border-[#b6ceff] bg-[#edf3ff] font-semibold text-[#002b6b] shadow-xs'
                            : 'border-transparent text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                        }`}
                      >
                        <House className="size-[18px]" />
                      </Link>

                      {/* Tooltip on rail hover with seamless bridge */}
                      <div className="pointer-events-none absolute top-1/2 left-full z-50 hidden -translate-y-1/2 pl-2 group-hover:flex">
                        <div className="rounded-md bg-[#191c1e] px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-md">
                          Tổng quan hệ thống
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`flex items-center justify-between rounded-lg border transition-colors ${
                        isOverviewActive
                          ? 'border-[#b6ceff] bg-[#edf3ff] text-[#002b6b]'
                          : 'border-transparent text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                      }`}
                    >
                      <Link
                        href="/dashboard"
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] font-semibold outline-none"
                      >
                        <House className="size-[18px] shrink-0 text-[#002b6b]" />
                        <span className="truncate">Tổng quan hệ thống</span>
                      </Link>
                      <Link
                        href="/dashboard/settings"
                        title="Cài đặt"
                        className="mr-2 grid size-6 cursor-pointer place-items-center rounded text-[#5c6b73] transition-colors hover:bg-[#d9e2ff]/50 hover:text-[#002b6b]"
                      >
                        <Settings className="size-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Group Sections (MongoDB Atlas Hierarchical Accordion) */}
              {filteredGroups.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openGroups[group.id] ?? true;
                const hasActiveChild = group.items.some((item) =>
                  isActivePath(pathname, item.href),
                );

                return (
                  <div key={group.id} className="w-full">
                    {!isExpanded ? (
                      /* Collapsed Rail Item */
                      <div className="group relative flex justify-center py-1">
                        <Link
                          href={group.items[0]?.href || '/dashboard'}
                          title={group.label}
                          className={`grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${
                            hasActiveChild
                              ? 'border-[#b6ceff] bg-[#edf3ff] font-semibold text-[#002b6b]'
                              : 'border-transparent text-[#5c6b73] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                          }`}
                        >
                          <GroupIcon className="size-[18px]" />
                        </Link>
                      </div>
                    ) : (
                      /* Expanded Accordion Group */
                      <div className="space-y-1">
                        {/* Section Header Button with MongoDB Atlas styling */}
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.id)}
                          className="flex w-full cursor-pointer items-center justify-between rounded px-1.5 py-1.5 text-left text-[11px] font-bold tracking-wider text-[#002b6b] uppercase transition-colors outline-none hover:bg-[#f2f4f7] focus-visible:ring-2 focus-visible:ring-[#002b6b]/40"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <GroupIcon className="size-4 shrink-0 text-[#002b6b]" />
                            <span className="truncate">{group.label}</span>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="size-3.5 shrink-0 text-[#002b6b]" />
                          ) : (
                            <ChevronDown className="size-3.5 shrink-0 text-[#5c6b73]" />
                          )}
                        </button>

                        {/* Sub-items (indented, Atlas soft pill on active) */}
                        {isOpen && (
                          <div className="flex flex-col gap-0.5 pt-0.5 pr-0.5 pl-6">
                            {group.items.map((item) => {
                              const isActive = isActivePath(pathname, item.href);

                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  aria-current={isActive ? 'page' : undefined}
                                  className={`flex w-full cursor-pointer items-center rounded-md px-3 py-1.5 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#002b6b]/40 ${
                                    isActive
                                      ? 'bg-[#e2e8f0]/90 font-semibold text-[#002b6b] shadow-2xs'
                                      : 'text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                                  }`}
                                >
                                  <span className="truncate">{item.label}</span>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </nav>

        {/* Bottom Sidebar Footer with MongoDB Atlas Collapse Toggle */}
        <div
          className={`flex h-12 shrink-0 items-center border-t border-[#e0e3e6]/80 px-3 ${
            !isExpanded ? 'justify-center' : 'justify-end'
          }`}
        >
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isCollapsed ? 'Mở rộng & Ghim menu' : 'Thu gọn menu'}
            title={isCollapsed ? 'Mở rộng & Ghim menu' : 'Thu gọn menu'}
            className="grid size-8 cursor-pointer place-items-center rounded-md text-[#5c6b73] transition-colors outline-none hover:bg-[#f2f4f7] hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#002b6b]"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop & Slide-In Sheet */}
      <div
        className={`fixed inset-0 z-50 transition-all duration-300 lg:hidden ${
          isMobileOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
        aria-hidden={!isMobileOpen}
      >
        {/* Backdrop */}
        <div
          onClick={closeMobileSidebar}
          className={`absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ${
            isMobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Drawer Panel */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng hệ thống"
          className={`absolute top-0 bottom-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#e0e3e6] px-4">
            <Link
              href="/dashboard"
              onClick={closeMobileSidebar}
              className="flex items-center gap-2 outline-none"
            >
              <img
                src="/login/logo.webp"
                alt="Logo IUH"
                className="h-8 w-auto max-w-[150px] object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={closeMobileSidebar}
              aria-label="Đóng menu"
              className="grid size-8 place-items-center rounded-lg text-[#5c6b73] transition-colors outline-none hover:bg-[#f2f4f7] hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#002b6b]"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Drawer Navigation List */}
          <div className="flex-1 scrollbar-thin space-y-3.5 overflow-y-auto p-3">
            {isStudent ? (
              <div className="space-y-1">
                {permittedStudentItems.map((item) => {
                  const isActive = isActivePath(pathname, item.href);
                  const Icon = item.icon || House;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={closeMobileSidebar}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'border border-[#b6ceff] bg-[#edf3ff] text-[#002b6b]'
                          : 'text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                      }`}
                    >
                      <Icon className="size-[18px] shrink-0 text-[#002b6b]" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <>
                {canAccessOverview && (
                  <Link
                    href="/dashboard"
                    onClick={closeMobileSidebar}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      isOverviewActive
                        ? 'border border-[#b6ceff] bg-[#edf3ff] text-[#002b6b]'
                        : 'text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                    }`}
                  >
                    <House className="size-[18px] shrink-0 text-[#002b6b]" />
                    <span>Tổng quan hệ thống</span>
                  </Link>
                )}

                {filteredGroups.map((group) => {
                  const GroupIcon = group.icon;
                  const isOpen = openGroups[group.id] ?? true;

                  return (
                    <div key={group.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className="flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left text-[11px] font-bold tracking-wider text-[#002b6b] uppercase transition-colors outline-none hover:bg-[#f2f4f7]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <GroupIcon className="size-4 shrink-0 text-[#002b6b]" />
                          <span className="truncate">{group.label}</span>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="size-3.5 shrink-0 text-[#002b6b]" />
                        ) : (
                          <ChevronDown className="size-3.5 shrink-0 text-[#5c6b73]" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="flex flex-col gap-0.5 pt-0.5 pr-0.5 pl-6">
                          {group.items.map((item) => {
                            const isActive = isActivePath(pathname, item.href);

                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={closeMobileSidebar}
                                className={`flex w-full items-center rounded-md px-3 py-2 text-[13px] font-medium transition-all ${
                                  isActive
                                    ? 'bg-[#e2e8f0]/90 font-semibold text-[#002b6b]'
                                    : 'text-[#434651] hover:bg-[#f2f4f7] hover:text-[#002b6b]'
                                }`}
                              >
                                <span className="truncate">{item.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Drawer Footer */}
          <div className="border-t border-[#e0e3e6] p-3">
            {onLogout ? (
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  closeMobileSidebar();
                  void onLogout();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#ba1a1a] transition-colors hover:bg-[#ffdad6]/50 disabled:opacity-50"
              >
                <LogOut className="size-4" />
                <span>Đăng xuất</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-[#e0e3e6] bg-white px-2 shadow-lg lg:hidden"
      >
        {allPermittedItems.slice(0, 4).map((item) => {
          const isActive = isActivePath(pathname, item.href);
          const Icon = item.icon || House;

          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 transition-all ${
                isActive ? 'font-bold text-[#002b6b]' : 'text-[#5c6b73] hover:text-[#002b6b]'
              }`}
            >
              <Icon className={`size-5 ${isActive ? 'text-[#002b6b]' : 'text-[#5c6b73]'}`} />
              <span className="max-w-[64px] truncate text-[10px]">{item.label}</span>
            </Link>
          );
        })}
        {/* All / Menu Trigger Button */}
        <button
          type="button"
          onClick={openMobileSidebar}
          aria-label="Tất cả chức năng"
          className="flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 text-[#5c6b73] transition-colors hover:text-[#002b6b]"
        >
          <Menu className="size-5" />
          <span className="text-[10px]">Tất cả</span>
        </button>
      </nav>
    </>
  );
}
