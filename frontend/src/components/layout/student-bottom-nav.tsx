'use client';

import {
  CalendarRange,
  FileBadge,
  FileUser,
  House,
  type LucideIcon,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { useUiStore } from '@/stores/ui.store';

import { isActivePath } from './sidebar-nav-items';

export interface StudentBottomNavItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

export const studentBottomNavItems: StudentBottomNavItem[] = [
  { href: '/dashboard', icon: House, label: 'Trang chủ' },
  { href: '/dashboard/cycles', icon: CalendarRange, label: 'Đợt tuyển' },
  { href: '/dashboard/applications', icon: FileUser, label: 'Hồ sơ' },
  { href: '/dashboard/achievements', icon: FileBadge, label: 'Thành tích' },
  { href: '/dashboard/my-class', icon: UsersRound, label: 'Lớp của tôi' },
];

interface StudentBottomNavProps {
  permissions?: readonly string[];
  roleCodes: readonly RoleCode[];
}

export function StudentBottomNav({ permissions, roleCodes }: StudentBottomNavProps) {
  const pathname = usePathname();

  const permittedItems = studentBottomNavItems.filter((item) =>
    canAccessDashboardPath(roleCodes, item.href, permissions),
  );

  const isBottomNavHidden = useUiStore((s) => s.isBottomNavHidden);

  if (isBottomNavHidden || permittedItems.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Thanh điều hướng sinh viên"
      className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t shadow-[0_-2px_12px_rgba(27,47,79,0.08)] backdrop-blur-md select-none lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2 pb-[env(safe-area-inset-bottom,0px)]">
        {permittedItems.map((item) => {
          const Icon = item.icon;
          const isActive = isActivePath(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
                isActive ? 'text-accent font-semibold' : 'text-fg-subtle hover:text-accent'
              }`}
            >
              <div
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-accent-soft/50 text-accent' : 'bg-transparent'
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`size-[18px] transition-transform ${
                    isActive ? 'scale-110 stroke-[2.2]' : 'stroke-[1.8]'
                  }`}
                />
              </div>
              <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
