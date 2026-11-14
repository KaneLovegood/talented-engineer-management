'use client';

import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  FileBadge,
  FileUser,
  Globe,
  GraduationCap,
  House,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { SidebarBrand } from '@/components/layout/sidebar-brand';
import { useSidebar } from '@/components/layout/sidebar-context';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

import {
  isActivePath,
  type NavigationGroup,
  type NavigationItem,
  StaffGroupSection,
  StudentNavItem,
} from './sidebar-nav-items';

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
  { href: '/dashboard/my-class', icon: UsersRound, label: 'Lớp của tôi' },
  { href: '/dashboard/system-config/appearance', icon: Palette, label: 'Tùy chỉnh giao diện' },
];

const staffNavigationGroups: NavigationGroup[] = [
  {
    id: 'programs',
    label: 'CHƯƠNG TRÌNH',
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
      {
        href: '/dashboard/templates',
        icon: BookOpen,
        label: 'Thư viện mẫu',
      },
    ],
  },
  {
    id: 'departments',
    label: 'CƠ CẤU TỔ CHỨC',
    icon: Building2,
    items: [
      {
        href: '/dashboard/departments/faculties',
        icon: Building2,
        label: 'Quản lý khoa',
      },
      {
        href: '/dashboard/departments/majors',
        icon: GraduationCap,
        label: 'Quản lý ngành',
      },
    ],
  },
  {
    id: 'configuration',
    label: 'CẤU HÌNH HỆ THỐNG',
    icon: Settings,
    items: [
      { href: '/dashboard/system-config', icon: Info, label: 'Thông tin hệ thống' },
      {
        href: '/dashboard/system-config/appearance',
        icon: Palette,
        label: 'Tùy chỉnh giao diện',
      },
      { href: '/dashboard/seo-config', icon: Globe, label: 'Quản lý SEO' },
    ],
  },
  {
    id: 'management',
    label: 'QUẢN TRỊ HỆ THỐNG',
    icon: ShieldCheck,
    items: [
      { href: '/dashboard/users', icon: Users, label: 'Tài khoản' },
      { href: '/dashboard/permissions', icon: Lock, label: 'Cấu hình vai trò' },
    ],
  },
];

export function DashboardSidebar({
  isLoggingOut,
  onLogout,
  permissions,
  roleCodes,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const routeSearch = useSearchParams().toString();
  const { closeMobileSidebar, isCollapsed, isMobileOpen, toggleSidebar } = useSidebar();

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
    departments: true,
    configuration: true,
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
      items: group.items
        .map((item) => {
          const itemPath = item.href.split('?')[0];
          if (item.children && item.children.length > 0) {
            const filteredChildren = item.children.filter((child) =>
              canAccessDashboardPath(roleCodes, child.href.split('?')[0], permissions),
            );
            if (filteredChildren.length === 0) {
              return null;
            }
            return {
              ...item,
              children: filteredChildren,
            };
          }
          return canAccessDashboardPath(roleCodes, itemPath, permissions) ? item : null;
        })
        .filter((item): item is NavigationItem => item !== null),
    }))
    .filter((group) => !isStudent && group.items.length > 0);

  return (
    <>
      {/* Desktop Sidebar - Google Drive Material 3 Expressive Style */}
      <aside
        data-appearance-sidebar
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{ fontFamily: 'var(--theme-font-family)' }}
        className={`border-line bg-surface fixed top-0 bottom-0 left-0 z-40 hidden border-r transition-[width,box-shadow] duration-200 ease-in-out select-none lg:flex lg:flex-col lg:justify-between ${
          isSidebarExpanded ? 'w-72' : 'w-16'
        } ${isCollapsed && isHovered ? 'shadow-xl' : ''}`}
      >
        {/* Top Branding Section */}
        <div className="flex h-16 shrink-0 items-center border-b border-slate-200/80 px-3.5 dark:border-slate-800">
          <SidebarBrand homeHref={homeHref} isSidebarExpanded={isSidebarExpanded} />
        </div>

        {/* Scrollable Navigation Area */}
        <nav
          aria-label="Điều hướng chính"
          className={`no-scrollbar flex-1 space-y-2.5 overflow-x-hidden overflow-y-auto py-3 ${
            isSidebarExpanded ? 'pr-3 pl-0' : 'px-2'
          }`}
        >
          {isStudent && filteredGroups.length === 0 ? (
            <div className="space-y-1">
              {permittedStudentItems.map((item) => (
                <StudentNavItem
                  key={item.href}
                  item={item}
                  pathname={pathname}
                  isSidebarExpanded={isSidebarExpanded}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {isStudent ? (
                <div className="space-y-1">
                  {permittedStudentItems.map((item) => (
                    <StudentNavItem
                      key={item.href}
                      item={item}
                      pathname={pathname}
                      isSidebarExpanded={isSidebarExpanded}
                    />
                  ))}
                </div>
              ) : null}
              {filteredGroups.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openGroups[group.id] ?? true;
                const hasActiveChild = group.items.some((item) => {
                  if (item.children && item.children.length > 0) {
                    return item.children.some((child) =>
                      isActivePath(pathname, child.href, routeSearch),
                    );
                  }
                  return isActivePath(pathname, item.href, routeSearch);
                });

                return (
                  <div key={group.id} className="w-full">
                    {!isSidebarExpanded ? (
                      /* Collapsed Rail Item */
                      <div>
                        <div className="flex justify-center py-1">
                          <SimpleTooltip side="right" content={group.label} sideOffset={8}>
                            <Link
                              href={
                                group.items[0]?.children?.[0]?.href ??
                                group.items[0]?.href ??
                                '/dashboard'
                              }
                              aria-label={group.label}
                              className={`focus-visible:ring-accent/40 flex h-8 w-12 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                                hasActiveChild
                                  ? 'bg-accent-soft text-accent font-semibold'
                                  : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                              }`}
                              style={hasActiveChild ? { color: 'var(--color-accent)' } : undefined}
                            >
                              <GroupIcon className="size-5 shrink-0" />
                            </Link>
                          </SimpleTooltip>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <StaffGroupSection
                          group={group}
                          isOpen={isOpen}
                          onToggle={() => toggleGroup(group.id)}
                          pathname={pathname}
                          search={routeSearch}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        {/* Bottom Sidebar Footer with Material 3 Collapse Toggle */}
        <div
          className={`flex h-12 shrink-0 items-center border-t border-slate-200/80 px-3 dark:border-slate-800 ${
            !isSidebarExpanded ? 'justify-center' : 'justify-end'
          }`}
        >
          {!isSidebarExpanded ? (
            <SimpleTooltip side="right" content="Mở rộng menu" sideOffset={8}>
              <button
                type="button"
                onClick={handleToggleSidebar}
                aria-label="Mở rộng & Ghim menu"
                className="focus-visible:ring-accent/40 flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            </SimpleTooltip>
          ) : (
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Thu gọn menu"
              title="Thu gọn menu"
              className="focus-visible:ring-accent/40 flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <PanelLeftClose className="size-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Backdrop & Slide-In Sheet */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 lg:hidden ${
          isMobileOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
        aria-hidden={!isMobileOpen}
      >
        {/* Backdrop */}
        <div
          onClick={closeMobileSidebar}
          className={`absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300 ${
            isMobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Drawer Panel */}
        <div
          data-appearance-sidebar
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng hệ thống"
          style={{ fontFamily: 'var(--theme-font-family)' }}
          className={`absolute top-0 bottom-0 left-0 flex w-[288px] max-w-[85vw] flex-col rounded-r-[28px] border-r border-slate-200/80 bg-white shadow-2xl transition-transform duration-300 ease-out dark:border-slate-800 dark:bg-slate-900 ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800">
            <SidebarBrand
              homeHref="/dashboard"
              isSidebarExpanded={true}
              onItemClick={closeMobileSidebar}
            />
            <button
              type="button"
              onClick={closeMobileSidebar}
              aria-label="Đóng menu"
              className="focus-visible:ring-accent/40 flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Drawer Navigation List */}
          <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto py-3 pr-3 pl-0">
            {isStudent ? (
              <div className="space-y-1">
                {permittedStudentItems.map((item) => (
                  <StudentNavItem
                    key={item.href}
                    item={item}
                    pathname={pathname}
                    isSidebarExpanded
                    onClick={closeMobileSidebar}
                  />
                ))}
              </div>
            ) : null}
            {filteredGroups.map((group) => (
              <div key={group.id}>
                <StaffGroupSection
                  group={group}
                  isOpen={openGroups[group.id] ?? true}
                  onToggle={() => toggleGroup(group.id)}
                  pathname={pathname}
                  search={routeSearch}
                  onItemClick={closeMobileSidebar}
                />
              </div>
            ))}
          </div>

          {/* Drawer Footer */}
          <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
            {onLogout ? (
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => {
                  closeMobileSidebar();
                  void onLogout();
                }}
                style={{
                  fontFamily: 'var(--theme-font-family)',
                  fontSize: 'calc(var(--theme-base-font-size, 16px) * 0.875)',
                }}
                className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-full px-4 font-medium text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-950/40"
              >
                <LogOut className="size-4.5" />
                <span>Đăng xuất</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
