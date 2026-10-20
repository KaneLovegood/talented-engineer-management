import type { RoleCode } from '@/features/auth/types/auth.types';

export const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Trưởng Ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export const ROLE_COLORS: Record<RoleCode, { bg: string; border: string; text: string }> = {
  STUDENT: { bg: 'bg-slate-100', border: 'border-slate-200', text: 'text-slate-700' },
  MAJOR_HEAD: { bg: 'bg-emerald-50', border: 'border-emerald-200/80', text: 'text-emerald-700' },
  KSTN_PROGRAM_COORDINATOR: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200/80',
    text: 'text-emerald-700',
  },
  FACULTY_ADMINISTRATOR: { bg: 'bg-blue-50', border: 'border-blue-200/80', text: 'text-blue-700' },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    bg: 'bg-blue-50',
    border: 'border-blue-200/80',
    text: 'text-blue-700',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    bg: 'bg-purple-50',
    border: 'border-purple-200/80',
    text: 'text-purple-700',
  },
  SCHOOL_LEADERSHIP: {
    bg: 'bg-purple-50',
    border: 'border-purple-200/80',
    text: 'text-purple-700',
  },
  SYSTEM_ADMINISTRATOR: { bg: 'bg-rose-50', border: 'border-rose-200/80', text: 'text-rose-700' },
};
