import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';

export const TYPE_INFO: Record<TemplateLibraryType, { title: string; description: string }> = {
  CRITERIA: {
    title: 'Mẫu bộ tiêu chí đánh giá',
    description: 'Thiết lập bộ tiêu chí, thang điểm và phạm vi áp dụng để lưu trữ dùng lại.',
  },
  ADMISSION_FORM: {
    title: 'Mẫu đơn xét tuyển',
    description: 'Thiết kế nội dung và bố cục đơn xét tuyển chuẩn của chương trình.',
  },
  STUDENT_DECLARATION: {
    title: 'Mẫu kế hoạch học tập',
    description: 'Thiết kế văn bản kế hoạch học tập và phát triển năng lực sinh viên sẽ điền.',
  },
};

export interface Scope {
  value: string;
  label: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  facultyCode?: string;
  majorCode?: string;
}

export function buildTemplateScopes({
  isSystemAdmin,
  roles,
  isMajorOnly,
  isFacultyOnly,
  faculties,
  majors,
  userFacultyCodes,
  userMajorCodes,
}: {
  isSystemAdmin: boolean;
  roles: string[];
  isMajorOnly: boolean;
  isFacultyOnly: boolean;
  faculties: Array<{ code: string; name: string }>;
  majors: Array<{ code: string; name: string; facultyCode?: string }>;
  userFacultyCodes?: string[];
  userMajorCodes?: string[];
}): Scope[] {
  const scopes: Scope[] = [];

  if (
    isSystemAdmin ||
    roles.includes('SCHOOL_LEADERSHIP') ||
    roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')
  ) {
    scopes.push({
      publicationScope: 'SCHOOL_WIDE',
      value: 'SCHOOL_WIDE',
      label: 'Toàn trường',
    });
  }

  if (!isMajorOnly) {
    const allowedFaculties = isSystemAdmin
      ? faculties
      : faculties.filter((f) => userFacultyCodes?.includes(f.code));

    allowedFaculties.forEach((f) => {
      const cleanName = f.name.replace(/^Khoa\s+/i, '');
      scopes.push({
        publicationScope: 'DEPARTMENT',
        facultyCode: f.code,
        value: `DEPARTMENT:${f.code}`,
        label: `Khoa ${cleanName}`,
      });
    });
  }

  if (!isFacultyOnly) {
    const allowedMajors = isSystemAdmin
      ? majors
      : majors.filter((m) => userMajorCodes?.includes(m.code));

    allowedMajors.forEach((m) => {
      const cleanName = m.name.replace(/^Ngành\s+/i, '');
      scopes.push({
        publicationScope: 'SECTOR',
        majorCode: m.code,
        value: `SECTOR:${m.code}`,
        label: `Ngành ${cleanName}`,
      });
    });
  }

  return scopes;
}
