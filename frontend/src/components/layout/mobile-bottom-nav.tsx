'use client';

import { CalendarRange, FileBadge, House, type LucideIcon, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { isActivePath } from '@/components/layout/sidebar-nav-items';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { cn } from '@/lib/utils';

export interface MobileBottomNavProps {
  roleCodes?: readonly RoleCode[];
}

interface BottomNavItem {
  href: string;
  icon: LucideIcon;
  label: string;
}

const studentTabs: BottomNavItem[] = [
  { href: '/dashboard', icon: House, label: 'Trang chủ' },
  { href: '/dashboard/cycles', icon: CalendarRange, label: 'Đợt tuyển' },
  { href: '/dashboard/achievements', icon: FileBadge, label: 'Minh chứng' },
  { href: '/dashboard/profile', icon: User, label: 'Cá nhân' },
];

const staffTabs: BottomNavItem[] = [
  { href: '/dashboard/programs', icon: House, label: 'Chương trình' },
  { href: '/dashboard/admission-cycles', icon: CalendarRange, label: 'Đợt duyệt' },
  { href: '/dashboard/scoring', icon: FileBadge, label: 'Đánh giá' },
  { href: '/dashboard/profile', icon: User, label: 'Cá nhân' },
];

export function MobileBottomNav({ roleCodes }: MobileBottomNavProps) {
  const pathname = usePathname();
  const isStudent = roleCodes?.includes('STUDENT');
  const tabs = isStudent ? studentTabs : staffTabs;

  return (
    <nav
      aria-label="Điều hướng chính di động"
      className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t px-2 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-md lg:hidden"
    >
      {tabs.map((tab) => {
        const active = isActivePath(pathname, tab.href);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-1 py-1 text-center transition-colors',
              'focus-visible:ring-accent/40 min-h-[48px] min-w-[48px] rounded-lg outline-none focus-visible:ring-2',
              active ? 'text-accent' : 'text-fg-muted hover:text-fg',
            )}
          >
            <div
              className={cn(
                'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                active && 'bg-accent-soft/70',
              )}
            >
              <Icon
                className={cn('size-5 transition-transform', active && 'scale-110')}
                aria-hidden="true"
              />
            </div>
            <span
              className={cn(
                'text-[11px] leading-tight tracking-tight',
                active ? 'font-semibold' : 'font-normal',
              )}
            >
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
