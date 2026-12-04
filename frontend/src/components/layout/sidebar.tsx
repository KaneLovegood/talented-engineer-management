'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  FileBadge,
  FileCheck2,
  FileUser,
  Globe,
  GraduationCap,
  House,
  Info,
  LayoutGrid,
  Lock,
  LogOut,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { SidebarBrand } from '@/components/layout/sidebar-brand';
import { useSidebar } from '@/components/layout/sidebar-context';
import { proposalQueueQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

import {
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
  { href: '/dashboard/achievements', icon: FileBadge, label: 'Thành tích cá nhân' },
  { href: '/dashboard/my-class', icon: UsersRound, label: 'Lớp của tôi' },
];

const staffNavigationGroups: NavigationGroup[] = [
  {
    id: 'programs',
    label: 'CHƯƠNG TRÌNH',
    icon: GraduationCap,
    items: [
      { href: '/dashboard/programs', icon: LayoutGrid, label: 'Danh sách chương trình' },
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
      {
        href: '/dashboard/departments/students',
        icon: UsersRound,
        label: 'Quản lý sinh viên',
      },
    ],
  },
  {
    id: 'configuration',
    label: 'CẤU HÌNH HỆ THỐNG',
    icon: Settings,
    items: [
      { href: '/dashboard/system-config', icon: Info, label: 'Thông tin hệ thống' },
      { href: '/dashboard/seo-config', icon: Globe, label: 'Quản lý SEO' },
      {
        href: '/dashboard/system-config/assistant',
        icon: Bot,
        label: 'Cấu hình trợ lý ảo',
      },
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
  const { closeMobileSidebar, isCollapsed, isMobileOpen } = useSidebar();

  // Automatically reset mobile sidebar when navigating to a new page
  useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);

  const isSidebarExpanded = !isCollapsed;

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    programs: true,
    departments: true,
    configuration: true,
    management: true,
  });

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const isStudent = roleCodes.includes('STUDENT');
  const isApproverLead =
    !isStudent &&
    (roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      roleCodes.includes('SCHOOL_LEADERSHIP')) &&
    !roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const canAccessProposals =
    !isStudent && canAccessDashboardPath(roleCodes, '/dashboard/final-results', permissions);

  const proposalQueueQuery = useQuery(proposalQueueQueryOptions(canAccessProposals));
  const pendingProposalCount = proposalQueueQuery.data?.pendingActionCount ?? 0;

  const permittedStudentItems = studentNavigationItems.filter((item) =>
    canAccessDashboardPath(roleCodes, item.href, permissions),
  );

  const proposalNavItem: NavigationItem = {
    badgeCount: pendingProposalCount,
    href: '/dashboard/final-results',
    icon: FileCheck2,
    label: 'Phê duyệt',
  };

  // Filter groups and their permitted items for staff
  const filteredGroups = staffNavigationGroups
    .map((group) => {
      const baseItems =
        group.id === 'programs'
          ? isApproverLead
            ? [proposalNavItem, ...group.items]
            : [
                group.items[0],
                group.items[1],
                proposalNavItem,
                ...group.items.slice(2),
              ]
          : group.items;

      return {
        ...group,
        items: baseItems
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
      };
    })
    .filter((group) => !isStudent && group.items.length > 0);

  return (
    <>
      {/* Desktop Sidebar - Google Drive Material 3 Expressive Style */}
      <aside
        data-appearance-sidebar
        style={{ fontFamily: 'var(--theme-font-family)' }}
        className="bg-surface fixed top-16 bottom-0 left-0 z-30 hidden w-(--sidebar-width) transition-[width] duration-200 ease-in-out select-none lg:flex lg:flex-col"
      >
        {/* Scrollable Navigation Area */}
        <nav
          aria-label="Điều hướng chính"
          className={`sidebar-scroll min-h-0 flex-1 space-y-1 overflow-x-hidden overflow-y-auto pt-2 ${
            isSidebarExpanded ? 'pr-2 pb-6 pl-3' : 'px-2 pb-4'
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
            <div className="space-y-1">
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
              {filteredGroups.map((group, idx) => (
                <div key={group.id} className={`w-full ${idx > 0 ? 'pt-2.5' : ''}`}>
                  <StaffGroupSection
                    group={group}
                    isOpen={openGroups[group.id] ?? true}
                    onToggle={() => toggleGroup(group.id)}
                    isSidebarExpanded={isSidebarExpanded}
                    pathname={pathname}
                    search={routeSearch}
                  />
                </div>
              ))}
            </div>
          )}
        </nav>
      </aside>

      {/* Mobile Drawer Backdrop & Slide-In Sheet */}
      <div
        data-appearance-sidebar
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
          role={isMobileOpen ? 'dialog' : undefined}
          aria-modal={isMobileOpen ? true : undefined}
          aria-label="Menu điều hướng hệ thống"
          style={{ fontFamily: 'var(--theme-font-family)' }}
          className={`absolute top-0 bottom-0 left-0 flex w-[max(18rem,288px)] max-w-[85vw] flex-col rounded-r-[28px] border-r border-slate-200/80 bg-white shadow-2xl transition-transform duration-300 ease-out dark:border-slate-800 dark:bg-slate-900 ${
            isMobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800">
            <SidebarBrand
              homeHref="/dashboard"
              isSidebarExpanded={true}
              compactOnMobile={false}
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
          <div className="sidebar-scroll min-h-0 flex-1 space-y-1 overflow-x-hidden overflow-y-auto py-3 pr-2 pl-3">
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
            {filteredGroups.map((group, idx) => (
              <div key={group.id} className={`w-full ${idx > 0 ? 'pt-2.5' : ''}`}>
                <StaffGroupSection
                  group={group}
                  isOpen={openGroups[group.id] ?? true}
                  onToggle={() => toggleGroup(group.id)}
                  isSidebarExpanded={true}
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
