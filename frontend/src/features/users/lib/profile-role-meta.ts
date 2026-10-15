import type { RoleCode } from '@/features/auth/types/auth.types';

export const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách KSTN',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export const ROLE_COLORS: Record<RoleCode, { bg: string; border: string; text: string }> = {
  STUDENT: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
  MAJOR_HEAD: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-700' },
  KSTN_PROGRAM_COORDINATOR: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
  },
  FACULTY_ADMINISTRATOR: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    bg: 'bg-cyan-50',
    border: 'border-cyan-200',
    text: 'text-cyan-700',
  },
  SCHOOL_LEADERSHIP: { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700' },
  SYSTEM_ADMINISTRATOR: { bg: 'bg-slate-900', border: 'border-slate-800', text: 'text-white' },
};
