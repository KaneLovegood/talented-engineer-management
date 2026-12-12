import type { StudyPlanTemplateConfig } from '@/features/achievements/types/study-plan-template.types';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';

export interface TemplateBuilderDraft {
  admissionBlocks: CanvasDocumentBlock[];
  applicableCohort: string;
  criteria: EvaluationCriterion[];
  description: string;
  majorCode: string;
  managingDepartment: string;
  name: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  scopeValue: string;
  studyPlanConfig: StudyPlanTemplateConfig;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  templateType: TemplateLibraryType;
}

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
  parentFacultyCode?: string;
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

  const canManageSchool =
    isSystemAdmin ||
    roles.includes('SCHOOL_LEADERSHIP') ||
    roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
  const canManageFaculty =
    isSystemAdmin ||
    roles.includes('FACULTY_ADMINISTRATOR') ||
    roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE');
  const canManageMajor =
    isSystemAdmin || roles.includes('MAJOR_HEAD') || roles.includes('KSTN_PROGRAM_COORDINATOR');

  if (canManageSchool) {
    scopes.push({
      publicationScope: 'SCHOOL_WIDE',
      value: 'SCHOOL_WIDE',
      label: 'Toàn trường',
    });
  }

  if (canManageFaculty && !isMajorOnly) {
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

  if (canManageMajor && !isFacultyOnly) {
    const allowedMajors = isSystemAdmin
      ? majors
      : majors.filter((m) => userMajorCodes?.includes(m.code));

    allowedMajors.forEach((m) => {
      const cleanName = m.name.replace(/^Ngành\s+/i, '');
      scopes.push({
        publicationScope: 'SECTOR',
        majorCode: m.code,
        parentFacultyCode: m.facultyCode,
        value: `SECTOR:${m.code}`,
        label: `Ngành ${cleanName}`,
      });
    });
  }

  return scopes;
}

export function canEditTemplateInScopes({
  canUpdateCriteria,
  isSystemAdmin,
  majorCode,
  managingDepartment,
  publicationScope,
  scopes,
}: {
  canUpdateCriteria: boolean;
  isSystemAdmin: boolean;
  majorCode: string;
  managingDepartment: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  scopes: Scope[];
}): boolean {
  if (!canUpdateCriteria) {
    return false;
  }
  if (isSystemAdmin) {
    return true;
  }
  if (publicationScope === 'SCHOOL_WIDE') {
    return scopes.some((s) => s.publicationScope === 'SCHOOL_WIDE');
  }
  if (publicationScope === 'DEPARTMENT') {
    return scopes.some(
      (s) =>
        s.publicationScope === 'DEPARTMENT' &&
        s.facultyCode?.toUpperCase() === managingDepartment.toUpperCase(),
    );
  }
  if (publicationScope === 'SECTOR') {
    return scopes.some(
      (s) =>
        s.publicationScope === 'SECTOR' && s.majorCode?.toUpperCase() === majorCode.toUpperCase(),
    );
  }
  return false;
}
