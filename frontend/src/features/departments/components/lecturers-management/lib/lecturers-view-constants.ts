import type { Lecturer } from '@/features/departments/types/departments.types';

export type LecturerSortField = 'code' | 'name' | 'email' | 'faculty' | 'major' | 'role' | 'status';

export const DEFAULT_ROLE_LABELS: Record<string, string> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export function getLecturerStatusMeta(status: Lecturer['status']) {
  if (status === 'ACTIVE') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Đang hoạt động',
    };
  }
  return {
    dotClass: 'bg-slate-400',
    label: 'Đã khóa',
  };
}

export function getLecturerSortTooltip(
  field: LecturerSortField,
  label: string,
  currentField: LecturerSortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}

export interface LecturerUnitDisplay {
  isUnassigned: boolean;
  primary: string;
  secondary: string | null;
  summary: string;
  tooltipItems: string[];
}

export function formatLecturerUnitDisplay(
  lecturer: Lecturer,
  facultyNameMap: Map<string, string>,
  majorNameMap: Map<string, string>,
): LecturerUnitDisplay {
  const faculties = (lecturer.facultyCodes ?? []).map((code) => {
    const name = facultyNameMap.get(code);
    if (!name) {
      return `Khoa ${code}`;
    }
    return name.startsWith('Khoa') ? name : `Khoa ${name}`;
  });

  const majors = (lecturer.majorCodes ?? []).map((code) => {
    const name = majorNameMap.get(code);
    return name ?? `Ngành ${code}`;
  });

  const tooltipItems = [...faculties, ...majors];

  if (faculties.length === 0 && majors.length === 0) {
    return {
      isUnassigned: true,
      primary: 'Chưa gán đơn vị',
      secondary: null,
      summary: 'Chưa gán đơn vị',
      tooltipItems: ['Chưa gán đơn vị'],
    };
  }

  let primary = 'Chưa gán đơn vị';
  let secondary: string | null = null;

  if (majors.length > 0) {
    primary = majors.length > 1 ? `${majors[0]} (+${majors.length - 1})` : majors[0];
    if (faculties.length > 1) {
      secondary = `${faculties[0]} (+${faculties.length - 1})`;
    } else {
      secondary = faculties[0] ?? null;
    }
  } else if (faculties.length > 0) {
    primary = faculties.length > 1 ? `${faculties[0]} (+${faculties.length - 1})` : faculties[0];
  }

  return {
    isUnassigned: false,
    primary,
    secondary,
    summary: secondary ? `${primary} · ${secondary}` : primary,
    tooltipItems,
  };
}
