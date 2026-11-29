export type CanvasBlockType =
  | 'HEADER_APPENDIX'
  | 'TWO_COLUMNS'
  | 'TITLE'
  | 'RECIPIENT'
  | 'STUDENT_NAME'
  | 'STUDENT_DOB_POB'
  | 'STUDENT_CODE_CLASS'
  | 'STUDENT_MAJOR'
  | 'STUDENT_FACULTY'
  | 'STUDENT_PHONE'
  | 'STUDENT_INFO' // tương thích ngược
  | 'ACHIEVEMENT_ACADEMIC'
  | 'ACHIEVEMENT_LANGUAGE'
  | 'ACHIEVEMENT_TRAINING'
  | 'ACHIEVEMENT_RESEARCH'
  | 'ACHIEVEMENT_CUSTOM' // Khối thành tích / tiêu chí bổ sung tùy chỉnh
  | 'ACHIEVEMENT_LIST' // tương thích ngược
  | 'PROGRAM_CHOICE'
  | 'COMMITMENT'
  | 'THANKS'
  | 'LOCATION_DATE'
  | 'SIGNATURE'
  | 'CUSTOM_LINE_1COL' // Dòng 1 cột (Nhãn + Đường chấm nối)
  | 'CUSTOM_LINE_2COL' // Dòng 2 cột (Song song 2 nhãn + đường chấm)
  | 'CUSTOM_TEXT'
  | 'DIVIDER';

export interface CanvasBlockStyle {
  align: 'left' | 'center' | 'right' | 'justify';
  fontSize: number; // font size tính theo pt (10, 11, 12, 13, 14, 16, 18, 20...)
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
  marginTop?: number; // px
  marginBottom?: number; // px
}

export type CriterionFieldSeparator = 'comma' | 'space' | 'dash' | 'slash';

export interface CanvasDocumentBlock {
  id: string;
  type: CanvasBlockType;
  style: CanvasBlockStyle;
  content?: string;
  subContent?: string;
  /** Custom text labels for structured default blocks (student fields and achievements). */
  labels?: Record<string, string>;
  // Cho loại TWO_COLUMNS / SIGNATURE
  leftTitle?: string;
  leftContent?: string;
  leftSubtitle?: string;
  leftAlign?: 'left' | 'center' | 'right';
  rightTitle?: string;
  rightContent?: string;
  rightSubtitle?: string;
  rightAlign?: 'left' | 'center' | 'right';
  locationPrefix?: string;
  // Cấu hình cụm thông tin sinh viên và thành tích
  metadata?: Record<string, any>;
  /** Field keys whose labels are hidden, grouped by assigned criterion code. */
  hiddenFieldLabels?: Record<string, string[]>;
  /** Separator between rendered field values, grouped by assigned criterion code. */
  fieldSeparators?: Record<string, CriterionFieldSeparator>;
}
