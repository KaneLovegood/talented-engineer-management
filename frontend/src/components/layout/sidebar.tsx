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
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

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
        label: 'Đợt xét duyệt',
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

  const [isHovered, setIsHovered] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justCollapsedRef = useRef(false);

  // Reset hover state when pathname changes (official React pattern: adjusting state during render)
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setIsHovered(false);
  }

  // Automatically reset mobile sidebar when navigating to a new page
  useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (!isCollapsed || justCollapsedRef.current) {
      return;
    }
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(true);
    }, 100);
  };

  const handleMouseLeave = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    justCollapsedRef.current = false;
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 150);
  };

  const handleToggleSidebar = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    if (!isCollapsed) {
      justCollapsedRef.current = true;
    }
    setIsHovered(false);
    toggleSidebar();
  };

  const isSidebarExpanded = !isCollapsed || isHovered;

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
  const homeHref = isStudent ? '/dashboard' : '/dashboard/programs';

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
    : filteredGroups.flatMap((g) => g.items);

  return (
    <>
      {/* Desktop Sidebar - MongoDB Atlas Style with IUH Brand */}
      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`border-line bg-surface fixed top-0 bottom-0 left-0 z-40 hidden border-r transition-[width,box-shadow] duration-200 ease-in-out select-none lg:flex lg:flex-col lg:justify-between ${
          isSidebarExpanded ? 'w-64' : 'w-16'
        } ${isCollapsed && isHovered ? 'shadow-xl' : ''}`}
      >
        {/* Top Branding Section */}
        <div className="border-line flex h-16 shrink-0 items-center border-b px-3.5">
          {!isSidebarExpanded ? (
            <Link
              href={homeHref}
              className="focus-visible:ring-accent/40 flex w-full items-center justify-center rounded-lg py-1 outline-none focus-visible:ring-2"
              title="IUH - KSTN Management"
            >
              <img src="/favicon.ico" alt="Logo IUH" className="size-7 object-contain" />
            </Link>
          ) : (
            <Link
              href={homeHref}
              className="focus-visible:ring-accent/40 flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2"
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

                return !isSidebarExpanded ? (
                  <div key={item.href} className="group relative flex justify-center py-1">
                    <Link
                      href={item.href}
                      title={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`focus-visible:ring-accent/40 grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 ${
                        isActive
                          ? 'border-accent-line bg-accent-soft/40 text-accent font-semibold shadow-xs'
                          : 'text-fg-subtle hover:bg-surface-2 hover:text-accent border-transparent'
                      }`}
                    >
                      <Icon className="size-[18px]" />
                    </Link>

                    <div className="pointer-events-none absolute top-1/2 left-full z-50 hidden -translate-y-1/2 pl-2 group-hover:flex">
                      <div className="bg-fg rounded-md px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-md">
                        {item.label}
                      </div>
                    </div>
                  </div>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 ${
                      isActive
                        ? 'border-accent-line bg-accent-soft/40 text-accent border font-semibold shadow-2xs'
                        : 'text-fg-muted hover:bg-surface-2 hover:text-accent border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`size-[18px] shrink-0 ${
                        isActive ? 'text-accent' : 'text-fg-subtle'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <>
              {/* Group Sections (MongoDB Atlas Hierarchical Accordion) */}
              {filteredGroups.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openGroups[group.id] ?? true;
                const hasActiveChild = group.items.some((item) =>
                  isActivePath(pathname, item.href),
                );

                return (
                  <div key={group.id} className="w-full">
                    {!isSidebarExpanded ? (
                      /* Collapsed Rail Item */
                      <div className="group relative flex justify-center py-1">
                        <Link
                          href={group.items[0]?.href || '/dashboard'}
                          title={group.label}
                          className={`focus-visible:ring-accent/40 grid size-10 cursor-pointer place-items-center rounded-lg border transition-all duration-150 outline-none focus-visible:ring-2 ${
                            hasActiveChild
                              ? 'border-accent-line bg-accent-soft/40 text-accent font-semibold'
                              : 'text-fg-subtle hover:bg-surface-2 hover:text-accent border-transparent'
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
                          className="text-accent hover:bg-surface-2 focus-visible:ring-accent/40 flex w-full cursor-pointer items-center justify-between rounded px-1.5 py-1.5 text-left text-[11px] font-semibold tracking-[0.03em] uppercase transition-colors outline-none focus-visible:ring-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <GroupIcon className="text-accent size-4 shrink-0" />
                            <span className="truncate">{group.label}</span>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="text-accent size-3.5 shrink-0" />
                          ) : (
                            <ChevronDown className="text-fg-subtle size-3.5 shrink-0" />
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
                                  className={`focus-visible:ring-accent/40 flex w-full cursor-pointer items-center rounded-md px-3 py-1.5 text-[13px] font-medium transition-all outline-none focus-visible:ring-2 ${
                                    isActive
                                      ? 'bg-surface-3/80 text-accent font-semibold shadow-2xs'
                                      : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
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
          className={`border-line flex h-12 shrink-0 items-center border-t px-3 ${
            !isSidebarExpanded ? 'justify-center' : 'justify-end'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleSidebar}
            aria-label={isCollapsed ? 'Mở rộng & Ghim menu' : 'Thu gọn menu'}
            title={isCollapsed ? 'Mở rộng & Ghim menu' : 'Thu gọn menu'}
            className="text-fg-subtle hover:bg-surface-2 hover:text-accent focus-visible:ring-accent grid size-8 cursor-pointer place-items-center rounded-md transition-colors outline-none focus-visible:ring-2"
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
          className={`bg-surface absolute top-0 bottom-0 left-0 flex w-[280px] max-w-[85vw] flex-col shadow-2xl transition-transform duration-300 ease-out ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="border-line flex h-16 shrink-0 items-center justify-between border-b px-4">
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
              className="text-fg-subtle hover:bg-surface-2 hover:text-accent focus-visible:ring-accent grid size-8 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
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
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'border-accent-line bg-accent-soft/40 text-accent border font-semibold'
                          : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
                      }`}
                    >
                      <Icon className="text-accent size-[18px] shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <>
                {filteredGroups.map((group) => {
                  const GroupIcon = group.icon;
                  const isOpen = openGroups[group.id] ?? true;

                  return (
                    <div key={group.id} className="space-y-1">
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className="text-accent hover:bg-surface-2 flex w-full cursor-pointer items-center justify-between rounded px-2 py-1.5 text-left text-[11px] font-semibold tracking-[0.03em] uppercase transition-colors outline-none"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <GroupIcon className="text-accent size-4 shrink-0" />
                          <span className="truncate">{group.label}</span>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="text-accent size-3.5 shrink-0" />
                        ) : (
                          <ChevronDown className="text-fg-subtle size-3.5 shrink-0" />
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
                                    ? 'bg-surface-3/80 text-accent font-semibold'
                                    : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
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
          <div className="border-line border-t p-3">
            {onLogout ? (
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  closeMobileSidebar();
                  void onLogout();
                }}
                className="text-danger hover:bg-danger-soft/50 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50"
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
        className="border-line bg-surface fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t px-2 shadow-lg lg:hidden"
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
                isActive ? 'text-accent font-bold' : 'text-fg-subtle hover:text-accent'
              }`}
            >
              <Icon className={`size-5 ${isActive ? 'text-accent' : 'text-fg-subtle'}`} />
              <span className="max-w-[64px] truncate text-[10px]">{item.label}</span>
            </Link>
          );
        })}
        {/* All / Menu Trigger Button */}
        <button
          type="button"
          onClick={openMobileSidebar}
          aria-label="Tất cả chức năng"
          className="text-fg-subtle hover:text-accent flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-1 transition-colors"
        >
          <Menu className="size-5" />
          <span className="text-[10px]">Tất cả</span>
        </button>
      </nav>
    </>
  );
}
