export interface StudyPlanColumnConfig {
  id: string;
  label: string;
  fieldKey: string;
  type: 'dateRange' | 'text' | 'textarea';
  placeholder?: string;
  minWidth?: string;
  required?: boolean;
}

export interface StudyPlanTemplateConfig {
  // National Header
  countryHeader?: string;
  mottoHeader?: string;

  // Title & Subtitle
  documentTitle: string;
  documentSubtitle: string;

  // General labels
  programLabel: string;
  academicYearLabel: string;
  cohortLabel: string;
  studentNameLabel: string;
  studentCodeLabel: string;

  // Goals section
  goalsHeading: string;
  goalsPlaceholder?: string;

  // Plan Table section
  planHeading: string;
  indexColumnLabel?: string;
  emptyTableHint?: string;

  // Dynamic columns
  columns?: StudyPlanColumnConfig[];

  // Legacy Column Labels (maintained for backward compatibility)
  dateColumnLabel: string;
  planColumnLabel: string;
  outcomeColumnLabel: string;

  // Commitment & Signature
  commitment: string;
  locationDatePrefix?: string;
  signerLabel: string;
  signerHint: string;
}

export const DEFAULT_STUDY_PLAN_COLUMNS: StudyPlanColumnConfig[] = [
  {
    id: 'date',
    label: 'Thời gian thực hiện',
    fieldKey: 'dateRange',
    type: 'dateRange',
    minWidth: '170px',
    required: true,
  },
  {
    id: 'plan',
    label: 'Kế hoạch / Nội dung học tập',
    fieldKey: 'title_description',
    type: 'textarea',
    minWidth: '220px',
    placeholder: 'Nhập kế hoạch, nội dung chi tiết...',
    required: true,
  },
  {
    id: 'outcome',
    label: 'Kết quả dự kiến',
    fieldKey: 'expectedOutcome',
    type: 'textarea',
    minWidth: '180px',
    placeholder: 'Kết quả dự kiến...',
    required: false,
  },
];

export const DEFAULT_STUDY_PLAN_TEMPLATE: StudyPlanTemplateConfig = {
  countryHeader: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
  mottoHeader: 'Độc lập – Tự do – Hạnh phúc',
  documentTitle: 'BẢN KẾ HOẠCH HỌC TẬP',
  documentSubtitle: '(Đính kèm Đơn xin xét tuyển chương trình Kỹ sư Tài năng)',
  programLabel: 'Chương trình đào tạo:',
  academicYearLabel: 'Năm học:',
  cohortLabel: 'Khóa học / Niên khóa:',
  studentNameLabel: 'Sinh viên lập kế hoạch:',
  studentCodeLabel: 'MSSV:',
  goalsHeading: '1. Mục tiêu học thuật & định hướng phát triển (tùy chọn):',
  goalsPlaceholder: 'Mục tiêu học tập do sinh viên điền tại đây.',
  planHeading: '2. Kế hoạch học tập chi tiết theo từng giai đoạn / học kỳ:',
  indexColumnLabel: 'STT',
  emptyTableHint: 'Chưa có thông tin kế hoạch học tập.',
  dateColumnLabel: 'Thời gian thực hiện',
  planColumnLabel: 'Kế hoạch / Nội dung học tập',
  outcomeColumnLabel: 'Kết quả dự kiến',
  columns: DEFAULT_STUDY_PLAN_COLUMNS,
  commitment:
    'Tôi xin cam kết sẽ chủ động thực hiện đúng kế hoạch học tập đã đăng ký nếu được trúng tuyển vào chương trình Kỹ sư Tài năng.',
  locationDatePrefix: 'Ngày',
  signerLabel: 'Người lập kế hoạch',
  signerHint: '(Ký và ghi rõ họ tên)',
};

export function resolveStudyPlanColumns(
  template?: StudyPlanTemplateConfig | null,
): StudyPlanColumnConfig[] {
  if (template?.columns && Array.isArray(template.columns) && template.columns.length > 0) {
    return template.columns;
  }
  return [
    {
      id: 'date',
      label: template?.dateColumnLabel || DEFAULT_STUDY_PLAN_TEMPLATE.dateColumnLabel,
      fieldKey: 'dateRange',
      type: 'dateRange',
      minWidth: '170px',
      required: true,
    },
    {
      id: 'plan',
      label: template?.planColumnLabel || DEFAULT_STUDY_PLAN_TEMPLATE.planColumnLabel,
      fieldKey: 'title_description',
      type: 'textarea',
      minWidth: '220px',
      placeholder: 'Nhập kế hoạch, nội dung chi tiết...',
      required: true,
    },
    {
      id: 'outcome',
      label: template?.outcomeColumnLabel || DEFAULT_STUDY_PLAN_TEMPLATE.outcomeColumnLabel,
      fieldKey: 'expectedOutcome',
      type: 'textarea',
      minWidth: '180px',
      placeholder: 'Kết quả dự kiến...',
      required: false,
    },
  ];
}
