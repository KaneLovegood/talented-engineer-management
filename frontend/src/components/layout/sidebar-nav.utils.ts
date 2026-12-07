import {
  CalendarRange,
  FileBadge,
  FileUser,
  House,
  type LucideIcon,
  UsersRound,
} from 'lucide-react';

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

export function isActivePath(pathname: string, href: string, search = '') {
  const [path, query] = href.split('?');
  const isPathActive =
    path === '/dashboard' || path === '/dashboard/system-config'
      ? pathname === path
      : pathname.startsWith(path);
  if (!isPathActive) {
    return false;
  }

  const currentParams = new URLSearchParams(search);
  const targetParams = new URLSearchParams(query ?? '');
  if (targetParams.size > 0) {
    return [...targetParams].every(([key, value]) => currentParams.get(key) === value);
  }

  return !(pathname === path && currentParams.get('tab') === 'appearance');
}
