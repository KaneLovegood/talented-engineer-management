import type { Faculty, Major } from '@/features/departments/types/departments.types';

export type FacultySortField = 'code' | 'name' | 'majorCount';

export function getFacultyStatusMeta(isActive: boolean) {
  if (isActive) {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Đang hoạt động',
    };
  }
  return {
    dotClass: 'bg-slate-400',
    label: 'Ngừng hoạt động',
  };
}

export function getFacultySortTooltip(
  field: FacultySortField,
  label: string,
  currentField: FacultySortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}

export interface FacultyMajorsDisplay {
  count: number;
  countLabel: string;
  preview: string;
  tooltipItems: string[];
}

export function formatFacultyMajorsDisplay(majors: readonly Major[]): FacultyMajorsDisplay {
  const count = majors.length;
  const countLabel = `${count} ngành`;

  if (count === 0) {
    return {
      count: 0,
      countLabel: '0 ngành',
      preview: 'Chưa có ngành trực thuộc',
      tooltipItems: ['Chưa có ngành trực thuộc'],
    };
  }

  const previewNames = majors
    .slice(0, 2)
    .map((m) => m.name)
    .join(', ');
  const preview = count > 2 ? `${previewNames} (+${count - 2})` : previewNames;
  const tooltipItems = majors.map((m) => `${m.name} (${m.code})`);

  return {
    count,
    countLabel,
    preview,
    tooltipItems,
  };
}

export function getFacultyMajorCount(
  faculty: Faculty,
  majorsByFaculty: Map<string, Major[]>,
): number {
  return (majorsByFaculty.get(faculty.code) ?? []).length;
}
