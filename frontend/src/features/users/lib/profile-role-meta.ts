import type { RoleCode } from '@/features/auth/types/auth.types';

export const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export const ROLE_COLORS: Record<RoleCode, { bg: string; border: string; text: string }> = {
  STUDENT: {
    bg: 'bg-surface-2',
    border: 'border-line',
    text: 'text-fg',
  },
  MAJOR_HEAD: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    border: 'border-emerald-200/80 dark:border-emerald-800/60',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  KSTN_PROGRAM_COORDINATOR: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    border: 'border-emerald-200/80 dark:border-emerald-800/60',
    text: 'text-emerald-700 dark:text-emerald-300',
  },
  FACULTY_ADMINISTRATOR: {
    bg: 'bg-accent-soft/70',
    border: 'border-accent/25',
    text: 'text-accent',
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    bg: 'bg-accent-soft/70',
    border: 'border-accent/25',
    text: 'text-accent',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    border: 'border-indigo-200/80 dark:border-indigo-800/60',
    text: 'text-indigo-700 dark:text-indigo-300',
  },
  SCHOOL_LEADERSHIP: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    border: 'border-indigo-200/80 dark:border-indigo-800/60',
    text: 'text-indigo-700 dark:text-indigo-300',
  },
  SYSTEM_ADMINISTRATOR: {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    border: 'border-rose-200/80 dark:border-rose-800/60',
    text: 'text-rose-700 dark:text-rose-300',
  },
};

export const isUniversityLevelRole = (role: RoleCode) =>
  role === 'SYSTEM_ADMINISTRATOR' ||
  role === 'SCHOOL_LEADERSHIP' ||
  role === 'ACADEMIC_AFFAIRS_REPRESENTATIVE';

export const isFacultyLevelRole = (role: RoleCode) =>
  role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE';
