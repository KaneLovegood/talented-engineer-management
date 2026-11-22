import {
  Award,
  BookOpen,
  GraduationCap,
  type LucideIcon,
  TrendingUp,
  UserPlus,
} from 'lucide-react';

export interface FilterIconConfig {
  color: string;
  icon: LucideIcon;
}

export function getCycleTypeIconConfig(type: string): FilterIconConfig {
  switch (type) {
    case 'ADMISSION':
    case 'SUPPLEMENTARY_RECRUITMENT':
      return { color: 'text-blue-500', icon: UserPlus };
    case 'PROMOTION':
      return { color: 'text-emerald-500', icon: TrendingUp };
    case 'COMPLETION':
      return { color: 'text-purple-500', icon: Award };
    default:
      return { color: 'text-cyan-600', icon: BookOpen };
  }
}

export function getCohortIconConfig(_name: string): FilterIconConfig {
  return { color: 'text-purple-500', icon: GraduationCap };
}

export function getProgramIconConfig(_name: string): FilterIconConfig {
  return { color: 'text-blue-500', icon: BookOpen };
}
