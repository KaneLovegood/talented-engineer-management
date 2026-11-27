import type {
  CanvasBlockType,
  CanvasDocumentBlock,
} from '@/features/admission-cycles/types/application-form-template.types';
import { CRITERION_ASSIGNABLE_BLOCK_TYPES } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';

export type InsertableBlockGroup = 'INFO_CRITERIA' | 'TEXT_FOOTER';

export type InsertableBlockIconKey =
  | 'award'
  | 'line-1col'
  | 'line-2col'
  | 'text'
  | 'calendar'
  | 'signature'
  | 'divider';

export interface InsertableBlockCatalogItem {
  description: string;
  group: InsertableBlockGroup;
  icon: InsertableBlockIconKey;
  label: string;
  type: CanvasBlockType;
}

export const INSERTABLE_BLOCK_GROUPS: ReadonlyArray<{
  id: InsertableBlockGroup;
  label: string;
}> = [
  { id: 'INFO_CRITERIA', label: 'Thông tin & Tiêu chí' },
  { id: 'TEXT_FOOTER', label: 'Văn bản & Cuối đơn' },
];

export const INSERTABLE_BLOCK_CATALOG: readonly InsertableBlockCatalogItem[] = [
  {
    description: 'Gắn tiêu chí chấm điểm (GPA, tiếng Anh, NCKH...)',
    group: 'INFO_CRITERIA',
    icon: 'award',
    label: 'Mục điểm / Tiêu chí xét duyệt',
    type: 'ACHIEVEMENT_CUSTOM',
  },
  {
    description: 'VD: Họ tên: ........................................',
    group: 'INFO_CRITERIA',
    icon: 'line-1col',
    label: 'Dòng điền thông tin (1 cột)',
    type: 'CUSTOM_LINE_1COL',
  },
  {
    description: 'VD: Ngày sinh: ............ · Nơi sinh: ............',
    group: 'INFO_CRITERIA',
    icon: 'line-2col',
    label: 'Dòng 2 cột song song',
    type: 'CUSTOM_LINE_2COL',
  },
  {
    description: 'Lời mở đầu, nội dung cam đoan hoặc ghi chú',
    group: 'TEXT_FOOTER',
    icon: 'text',
    label: 'Đoạn văn / Cam kết',
    type: 'CUSTOM_TEXT',
  },
  {
    description: 'VD: TP.HCM, ngày ... tháng ... năm 20...',
    group: 'TEXT_FOOTER',
    icon: 'calendar',
    label: 'Ngày tháng & Địa điểm',
    type: 'LOCATION_DATE',
  },
  {
    description: 'Cột chữ ký Khoa/Viện và Sinh viên',
    group: 'TEXT_FOOTER',
    icon: 'signature',
    label: 'Khu vực ký tên (2 bên)',
    type: 'SIGNATURE',
  },
  {
    description: 'Tách rõ các phần nội dung trên tờ đơn',
    group: 'TEXT_FOOTER',
    icon: 'divider',
    label: 'Đường kẻ phân cách',
    type: 'DIVIDER',
  },
];

const BLOCK_DISPLAY_LABELS: Record<CanvasBlockType, string> = {
  ACHIEVEMENT_ACADEMIC: 'Kết quả học tập',
  ACHIEVEMENT_CUSTOM: 'Mục tiêu chí',
  ACHIEVEMENT_LANGUAGE: 'Chứng chỉ ngoại ngữ',
  ACHIEVEMENT_LIST: 'Danh sách thành tích',
  ACHIEVEMENT_RESEARCH: 'Nghiên cứu & Thành tích',
  ACHIEVEMENT_TRAINING: 'Kết quả rèn luyện',
  COMMITMENT: 'Lời cam đoan',
  CUSTOM_LINE_1COL: 'Dòng 1 cột',
  CUSTOM_LINE_2COL: 'Dòng 2 cột',
  CUSTOM_TEXT: 'Đoạn văn',
  DIVIDER: 'Đường kẻ phân cách',
  HEADER_APPENDIX: 'Tiêu đề phụ lục',
  LOCATION_DATE: 'Ngày tháng & Địa điểm',
  PROGRAM_CHOICE: 'Nguyện vọng chương trình',
  RECIPIENT: 'Kính gửi',
  SIGNATURE: 'Khu vực ký tên',
  STUDENT_CODE_CLASS: 'MSSV & Lớp',
  STUDENT_DOB_POB: 'Ngày sinh & Nơi sinh',
  STUDENT_FACULTY: 'Khoa / Viện',
  STUDENT_INFO: 'Thông tin sinh viên',
  STUDENT_MAJOR: 'Chuyên ngành',
  STUDENT_NAME: 'Họ tên sinh viên',
  STUDENT_PHONE: 'Số điện thoại',
  THANKS: 'Lời cảm ơn',
  TITLE: 'Tên đơn',
  TWO_COLUMNS: 'Quốc hiệu & Cơ quan',
};

const CLOSING_BLOCK_TYPES: readonly CanvasBlockType[] = [
  'PROGRAM_CHOICE',
  'COMMITMENT',
  'THANKS',
  'LOCATION_DATE',
  'SIGNATURE',
];

/** Tên tiếng Việt thân thiện cho mọi loại mục trên tờ đơn A4. */
export function getBlockDisplayLabel(type: CanvasBlockType): string {
  return BLOCK_DISPLAY_LABELS[type] ?? 'Mục nội dung';
}

/**
 * Tìm vị trí chèn tự nhiên cho các mục tiêu chí mới:
 * 1. Ngay sau mục thành tích cuối cùng trên đơn;
 * 2. Nếu chưa có mục thành tích nào, chèn trước cụm kết đơn (nguyện vọng / cam đoan / ngày tháng / chữ ký);
 * 3. Fallback: cuối tờ đơn.
 */
export function findAchievementInsertIndex(blocks: readonly CanvasDocumentBlock[]): number {
  for (let idx = blocks.length - 1; idx >= 0; idx -= 1) {
    if (CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(blocks[idx].type)) {
      return idx + 1;
    }
  }
  for (let idx = 0; idx < blocks.length; idx += 1) {
    if (CLOSING_BLOCK_TYPES.includes(blocks[idx].type)) {
      return idx;
    }
  }
  return blocks.length;
}
