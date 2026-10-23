'use client';

import {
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
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { useSidebar } from '@/components/layout/sidebar-context';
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
    id: 'departments',
    label: 'KHOA & NGÀNH',
    icon: Building2,
    items: [
      { href: '/dashboard/departments/faculties', icon: Building2, label: 'Quản lý khoa' },
      { href: '/dashboard/departments/majors', icon: GraduationCap, label: 'Quản lý ngành' },
    ],
  },
  {
    id: 'configuration',
    label: 'CẤU HÌNH HỆ THỐNG',
    icon: Settings,
    items: [
      { href: '/dashboard/system-config', icon: Info, label: 'Thông tin hệ thống' },
      { href: '/dashboard/seo-config', icon: Globe, label: 'Quản lý SEO' },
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

export function DashboardSidebar({
  isLoggingOut,
  onLogout,
  permissions,
  roleCodes,
}: DashboardSidebarProps) {
  const pathname = usePathname();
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
          if (item.children && item.children.length > 0) {
            const filteredChildren = item.children.filter((child) =>
              canAccessDashboardPath(roleCodes, child.href, permissions),
            );
            if (filteredChildren.length === 0) {
              return null;
            }
            return {
              ...item,
              children: filteredChildren,
            };
          }
          return canAccessDashboardPath(roleCodes, item.href, permissions) ? item : null;
        })
        .filter((item): item is NavigationItem => item !== null),
    }))
    .filter((group) => group.items.length > 0);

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
            <>
              {/* Group Sections (MongoDB Atlas Hierarchical Accordion) */}
              {filteredGroups.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openGroups[group.id] ?? true;
                const hasActiveChild = group.items.some((item) => {
                  if (item.children && item.children.length > 0) {
                    return item.children.some((child) => isActivePath(pathname, child.href));
                  }
                  return isActivePath(pathname, item.href);
                });

                return (
                  <div key={group.id} className="w-full">
                    {!isSidebarExpanded ? (
                      /* Collapsed Rail Item */
                      <div className="group relative flex justify-center py-1">
                        <Link
                          href={
                            group.items[0]?.children?.[0]?.href ||
                            group.items[0]?.href ||
                            '/dashboard'
                          }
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
                      <StaffGroupSection
                        group={group}
                        isOpen={isOpen}
                        onToggle={() => toggleGroup(group.id)}
                        pathname={pathname}
                      />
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
                {permittedStudentItems.map((item) => (
                  <StudentNavItem
                    key={item.href}
                    item={item}
                    pathname={pathname}
                    isSidebarExpanded={true}
                    onClick={closeMobileSidebar}
                  />
                ))}
              </div>
            ) : (
              <>
                {filteredGroups.map((group) => (
                  <StaffGroupSection
                    key={group.id}
                    group={group}
                    isOpen={openGroups[group.id] ?? true}
                    onToggle={() => toggleGroup(group.id)}
                    pathname={pathname}
                    onItemClick={closeMobileSidebar}
                  />
                ))}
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
    </>
  );
}
