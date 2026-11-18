import { ClipboardList, FileText, GraduationCap } from 'lucide-react';

import type {
  TemplateLibraryItem,
  TemplateLibraryType,
  TemplatePublicationScope,
} from '../../../types/template-library.types';

export const TYPE_LABELS: Record<TemplateLibraryType, string> = {
  CRITERIA: 'Mẫu tiêu chí đánh giá',
  ADMISSION_FORM: 'Mẫu đơn xét tuyển',
  STUDENT_DECLARATION: 'Mẫu kế hoạch học tập',
};

export const TYPE_DESCRIPTIONS: Record<TemplateLibraryType, string> = {
  CRITERIA: 'Bộ tiêu chí, thang điểm và cấu hình đánh giá.',
  ADMISSION_FORM: 'Bố cục và nội dung đơn dùng trong hồ sơ xét tuyển.',
  STUDENT_DECLARATION: 'Bố cục và nội dung kế hoạch học tập sinh viên sẽ hoàn thiện.',
};

export const TYPE_ICONS: Record<TemplateLibraryType, typeof FileText> = {
  CRITERIA: ClipboardList,
  ADMISSION_FORM: FileText,
  STUDENT_DECLARATION: GraduationCap,
};

export const TYPE_KEYS = Object.keys(TYPE_LABELS) as TemplateLibraryType[];

export const TEMPLATE_TABS: Array<{ key: TemplateLibraryType | 'ALL'; label: string }> = [
  { key: 'ALL', label: 'Tất cả mẫu' },
  ...TYPE_KEYS.map((key) => ({ key, label: TYPE_LABELS[key] })),
];

export const SCOPE_FILTER_OPTIONS: Array<{ code: TemplatePublicationScope; name: string }> = [
  { code: 'SCHOOL_WIDE', name: 'Toàn trường' },
  { code: 'DEPARTMENT', name: 'Cấp khoa' },
  { code: 'SECTOR', name: 'Cấp ngành' },
];

export const ITEMS_PER_PAGE = 10;

export type TemplateSortField = 'name' | 'type' | 'scope' | 'updatedAt';

export function formatTemplateScopeLabel(template: TemplateLibraryItem): string {
  if (template.publicationScope === 'SCHOOL_WIDE') {
    return 'Toàn trường';
  }
  if (template.publicationScope === 'DEPARTMENT') {
    return `Khoa ${template.facultyCode ?? ''}`.trim();
  }
  return `Ngành ${template.majorCode ?? ''}`.trim();
}

export function getTemplateScopeCategoryLabel(scope: TemplatePublicationScope): string {
  if (scope === 'SCHOOL_WIDE') {
    return 'Phạm vi toàn trường';
  }
  if (scope === 'DEPARTMENT') {
    return 'Phạm vi cấp khoa';
  }
  return 'Phạm vi cấp ngành';
}

export function getTemplateStatusMeta(isActive: boolean) {
  if (isActive) {
    return {
      badgeClass: 'border-emerald-200/90 bg-emerald-50 text-emerald-800',
      dotClass: 'bg-emerald-500',
      label: 'Đang dùng',
    };
  }
  return {
    badgeClass: 'border-slate-200/90 bg-slate-100 text-slate-700',
    dotClass: 'bg-slate-400',
    label: 'Đã ẩn',
  };
}

export function getTemplateSortTooltip(
  field: TemplateSortField,
  label: string,
  currentField: TemplateSortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}
