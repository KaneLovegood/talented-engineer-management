import type {
  ClassStudent,
  ProgramClass,
} from '@/features/programs/types/programs.types';

export interface AppendixStudentRow {
  academicScore: string;
  className: string;
  conductScore: string;
  id: string;
  languageCert: string;
  major: string;
  name: string;
  note: string;
  researchAchievements: string;
  stt: number;
  studentCode: string;
}

export function buildAppendixRows(
  students: ClassStudent[],
  currentClass: ProgramClass,
  programMajorName?: string,
): AppendixStudentRow[] {
  return students.map((s, idx) => ({
    academicScore: '',
    className: s.className ?? currentClass.name ?? currentClass.code,
    conductScore: '',
    id: s.id || s.studentCode || `${idx}`,
    languageCert: '',
    major: s.specialization ?? programMajorName ?? '',
    name: s.name,
    note: '',
    researchAchievements: '',
    stt: idx + 1,
    studentCode: s.studentCode,
  }));
}

export function chunkAppendixRows(
  studentRows: AppendixStudentRow[],
  rowsPerPage: number,
): AppendixStudentRow[][] {
  const pages: AppendixStudentRow[][] = [];
  const limit = Math.max(5, rowsPerPage);
  for (let i = 0; i < studentRows.length; i += limit) {
    pages.push(studentRows.slice(i, i + limit));
  }
  return pages.length > 0 ? pages : [[]];
}

export function buildDefaultFacultyName(facultyName?: string): string {
  if (facultyName) {
    return facultyName.toUpperCase().startsWith('KHOA')
      ? facultyName.toUpperCase()
      : `KHOA ${facultyName.toUpperCase()}`;
  }
  return 'KHOA CÔNG NGHỆ THÔNG TIN';
}

export function buildAppendixFileName(currentClass: ProgramClass): string {
  return `Phu_luc_2_Danh_sach_sinh_vien_${currentClass.code || currentClass.name}.pdf`;
}
