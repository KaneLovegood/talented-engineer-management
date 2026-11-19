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
