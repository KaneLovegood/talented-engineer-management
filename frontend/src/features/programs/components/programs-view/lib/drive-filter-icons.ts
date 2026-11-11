import {
  BookOpen,
  Building2,
  CalendarDays,
  Code2,
  Cpu,
  Database,
  GraduationCap,
  type LucideIcon,
  Monitor,
  Network,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export interface FilterIconConfig {
  color: string;
  icon: LucideIcon;
}

export function getMajorIconConfig(name: string): FilterIconConfig {
  const lower = name.toLowerCase();
  if (lower.includes('phần mềm') || lower.includes('software')) {
    return { color: 'text-blue-500', icon: Code2 };
  }
  if (lower.includes('hệ thống') || lower.includes('system')) {
    return { color: 'text-emerald-500', icon: Database };
  }
  if (lower.includes('máy tính') || lower.includes('computer') || lower.includes('khoa học')) {
    return { color: 'text-violet-500', icon: Cpu };
  }
  if (lower.includes('an toàn') || lower.includes('bảo mật') || lower.includes('security')) {
    return { color: 'text-rose-500', icon: ShieldCheck };
  }
  if (lower.includes('mạng') || lower.includes('network') || lower.includes('truyền thông')) {
    return { color: 'text-amber-500', icon: Network };
  }
  if (lower.includes('trí tuệ') || lower.includes('ai') || lower.includes('data')) {
    return { color: 'text-indigo-500', icon: Sparkles };
  }
  return { color: 'text-cyan-600', icon: BookOpen };
}

export function getFacultyIconConfig(name: string): FilterIconConfig {
  const lower = name.toLowerCase();
  if (lower.includes('thông tin') || lower.includes('cntt') || lower.includes('fit')) {
    return { color: 'text-blue-600', icon: Monitor };
  }
  return { color: 'text-indigo-600', icon: Building2 };
}

export function getCohortIconConfig(_name: string): FilterIconConfig {
  return { color: 'text-purple-500', icon: GraduationCap };
}

export function getYearIconConfig(_name: string): FilterIconConfig {
  return { color: 'text-teal-600', icon: CalendarDays };
}
