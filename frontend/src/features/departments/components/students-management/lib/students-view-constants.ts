import type { Student } from '@/features/departments/types/departments.types';

export type MajorStudentSortField = 'studentCode' | 'fullName' | 'cohort' | 'major' | 'dateOfBirth';

export const DEFAULT_COHORT_OPTIONS = ['K22', 'K21', 'K20', 'K19', 'K18', 'K17', 'K16'] as const;

export const STUDENT_GENDER_OPTIONS = ['Nam', 'Nữ', 'Khác'] as const;

export function getStudentStatusMeta(status?: 'ACTIVE' | 'DISABLED') {
  if (status === 'DISABLED') {
    return { dotClass: 'bg-slate-400', label: 'Tạm khóa' };
  }
  return { dotClass: 'bg-emerald-500', label: 'Đang hoạt động' };
}

export function formatStudentDob(raw?: string | null): string {
  if (!raw?.trim()) {
    return '—';
  }
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return `${day}/${month}/${year}`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

export function getStudentSortTooltip(
  field: MajorStudentSortField,
  label: string,
  activeField: MajorStudentSortField,
  direction: 'asc' | 'desc',
): string {
  if (activeField !== field) {
    return `Sắp xếp theo ${label}`;
  }
  return direction === 'asc'
    ? `Đang sắp xếp ${label} tăng dần — nhấn để đổi chiều`
    : `Đang sắp xếp ${label} giảm dần — nhấn để đổi chiều`;
}

export function resolveStudentUnitDisplay(
  student: Student,
  facultyNameMap: Map<string, string>,
  majorNameMap: Map<string, string>,
): { primary: string; secondary: string } {
  const primary =
    student.majorName || majorNameMap.get(student.majorCode) || student.majorCode || '—';
  const facultyLabel =
    student.facultyName ||
    (student.facultyCode ? facultyNameMap.get(student.facultyCode) : '') ||
    student.facultyCode ||
    '';
  return {
    primary,
    secondary: facultyLabel,
  };
}
