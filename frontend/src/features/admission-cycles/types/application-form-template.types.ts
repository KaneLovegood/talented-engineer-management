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

export interface CanvasDocumentBlock {
  id: string;
  type: CanvasBlockType;
  style: CanvasBlockStyle;
  content?: string;
  subContent?: string;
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
}

export interface ApplicationFormTemplateConfig {
  blocks?: CanvasDocumentBlock[];
  header: {
    appendixText: string;
    decisionReference: string;
    ministryName: string;
    universityName: string;
    nationalTitle: string;
    nationalMotto: string;
  };
  title: {
    mainTitle: string;
    subTitle: string;
  };
  recipient: {
    primaryRecipient: string;
    departmentRecipient: string;
  };
  studentFields: {
    showDateOfBirth: boolean;
    showPlaceOfBirth: boolean;
    showStudentCode: boolean;
    showClass: boolean;
    showCohort: boolean;
    showMajor: boolean;
    showSpecialization: boolean;
    showFaculty: boolean;
    showPhone: boolean;
  };
  achievementSections: Array<{
    id: string;
    label: string;
    categoryMatcher: 'ACADEMIC' | 'LANGUAGE' | 'TRAINING' | 'RESEARCH' | 'OTHER';
    fallbackText: string;
    enabled: boolean;
  }>;
  programChoiceText: string;
  commitmentText: string;
  thanksText: string;
  signature: {
    locationPrefix: string;
    leftTitle: string;
    leftSubtitle: string;
    rightTitle: string;
    rightSubtitle: string;
  };
}

export const DEFAULT_CANVAS_BLOCKS: CanvasDocumentBlock[] = [
  {
    id: 'blk-appendix',
    type: 'HEADER_APPENDIX',
    content: '<strong>PHỤ LỤC 1</strong>',
    subContent:
      '<em>(Kèm theo Quyết định số 242/QĐ-ĐHCN ngày 24 tháng 7 năm 2025 của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)</em>',
    style: {
      align: 'center',
      fontSize: 11,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 0,
      marginBottom: 10,
    },
  },
  {
    id: 'blk-header-split',
    type: 'TWO_COLUMNS',
    leftTitle: '<strong>BỘ CÔNG THƯƠNG</strong>',
    leftContent: '<strong>TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP<br/>THÀNH PHỐ HỒ CHÍ MINH</strong>',
    leftAlign: 'center',
    rightTitle: '<strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>',
    rightContent: '<strong>Độc lập - Tự do - Hạnh phúc</strong>',
    rightAlign: 'center',
    style: {
      align: 'center',
      fontSize: 10,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 0,
      marginBottom: 16,
    },
  },
  {
    id: 'blk-title',
    type: 'TITLE',
    content: '<strong style="font-size: 15pt;">ĐƠN XIN XÉT TUYỂN</strong>',
    subContent: '<strong style="font-size: 13pt;">CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG</strong>',
    style: {
      align: 'center',
      fontSize: 14,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 8,
      marginBottom: 16,
    },
  },
  {
    id: 'blk-recipient',
    type: 'RECIPIENT',
    content:
      '<strong>Kính gửi:</strong> Ban Giám hiệu Trường Đại học Công nghiệp Thành phố Hồ Chí Minh.',
    subContent: 'Phòng Đào tạo; Khoa/Viện: <strong>{{facultyName}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 4,
      marginBottom: 14,
    },
  },
  // CÁC TRƯỜNG THÔNG TIN SINH VIÊN CHUẨN PHỤ LỤC 1 (TỰ ĐỘNG CÂN BỐ CỤC ĐƯỜNG CHẤM VÀ CỘT)
  {
    id: 'blk-student-name',
    type: 'STUDENT_NAME',
    content: 'Tôi tên là: <strong>{{fullName}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 4,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-student-dob-pob',
    type: 'STUDENT_DOB_POB',
    content:
      'Ngày tháng năm sinh: <strong>{{dateOfBirth}}</strong>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Nơi sinh: <strong>{{placeOfBirth}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-student-code-class',
    type: 'STUDENT_CODE_CLASS',
    content:
      'Mã số sinh viên: <strong>{{studentCode}}</strong>&nbsp;&nbsp;&nbsp;&nbsp;Lớp: <strong>{{className}}</strong>&nbsp;&nbsp;&nbsp;&nbsp;Khóa học: <strong>{{cohortCode}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-student-major',
    type: 'STUDENT_MAJOR',
    content:
      'Ngành: <strong>{{majorName}}</strong>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Chuyên ngành: <strong>{{specialization}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-student-faculty',
    type: 'STUDENT_FACULTY',
    content: 'Khoa/Viện: <strong>{{facultyName}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-student-phone',
    type: 'STUDENT_PHONE',
    content: 'Điện thoại liên hệ: <strong>{{phone}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 8,
    },
  },
  // TÁCH TỪNG DÒNG THÀNH TÍCH
  {
    id: 'blk-ach-academic',
    type: 'ACHIEVEMENT_ACADEMIC',
    content: 'Kết quả học tập: <strong>{{academicResult}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-ach-language',
    type: 'ACHIEVEMENT_LANGUAGE',
    content: 'Chứng chỉ ngoại ngữ: <strong>{{languageResult}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-ach-training',
    type: 'ACHIEVEMENT_TRAINING',
    content: 'Kết quả rèn luyện sinh viên: <strong>{{trainingResult}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 4,
    },
  },
  {
    id: 'blk-ach-research',
    type: 'ACHIEVEMENT_RESEARCH',
    content: 'Thành tích học thuật, nghiên cứu: <strong>{{researchResult}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 2,
      marginBottom: 8,
    },
  },
  // CÁC KHỐI XÉT TUYỂN & CAM KẾT
  {
    id: 'blk-program-choice',
    type: 'PROGRAM_CHOICE',
    content: 'Tôi làm đơn này xin xét tuyển vào (Chương trình Cử nhân/Kỹ sư tài năng, ngành):',
    subContent: '<strong>{{majorName}}</strong>',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 6,
      marginBottom: 8,
    },
  },
  {
    id: 'blk-commitment',
    type: 'COMMITMENT',
    content:
      'Nếu trúng tuyển, tôi cam kết sẽ thực hiện nghiêm túc các nội quy, quy định, quy chế đào tạo hiện hành của Chương trình Cử nhân/Kỹ sư tài năng và của Nhà trường.',
    style: {
      align: 'justify',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 6,
      marginBottom: 6,
    },
  },
  {
    id: 'blk-thanks',
    type: 'THANKS',
    content: 'Tôi xin trân trọng cảm ơn.',
    style: {
      align: 'left',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 4,
      marginBottom: 12,
    },
  },
  {
    id: 'blk-location-date',
    type: 'LOCATION_DATE',
    content: 'Thành phố Hồ Chí Minh, ngày ..... tháng ..... năm 20...',
    style: {
      align: 'right',
      fontSize: 11,
      fontWeight: 'normal',
      fontStyle: 'italic',
      textDecoration: 'none',
      marginTop: 8,
      marginBottom: 8,
    },
  },
  {
    id: 'blk-signature',
    type: 'SIGNATURE',
    leftTitle: '<strong>Ý kiến của Ban Lãnh đạo Khoa/Viện</strong>',
    leftSubtitle: '<em>(Ký và ghi rõ họ tên)</em>',
    leftAlign: 'center',
    rightTitle: '<strong>Kính đơn</strong>',
    rightSubtitle: '<em>(Sinh viên ký và ghi rõ họ tên)</em>',
    rightAlign: 'center',
    style: {
      align: 'center',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      marginTop: 4,
      marginBottom: 10,
    },
  },
];

export const DEFAULT_KSTN_TEMPLATE_CONFIG: ApplicationFormTemplateConfig = {
  blocks: DEFAULT_CANVAS_BLOCKS,
  header: {
    appendixText: 'PHỤ LỤC 1',
    decisionReference:
      '(Kèm theo Quyết định số 242/QĐ-ĐHCN ngày 24 tháng 7 năm 2025 của Hiệu trưởng Trường Đại học Công nghiệp Thành phố Hồ Chí Minh)',
    ministryName: 'BỘ CÔNG THƯƠNG',
    universityName: 'TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP THÀNH PHỐ HỒ CHÍ MINH',
    nationalTitle: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM',
    nationalMotto: 'Độc lập - Tự do - Hạnh phúc',
  },
  title: {
    mainTitle: 'ĐƠN XIN XÉT TUYỂN',
    subTitle: 'CHƯƠNG TRÌNH CỬ NHÂN/KỸ SƯ TÀI NĂNG',
  },
  recipient: {
    primaryRecipient: 'Ban Giám hiệu Trường Đại học Công nghiệp Thành phố Hồ Chí Minh.',
    departmentRecipient: 'Phòng Đào tạo; Khoa/Viện:',
  },
  studentFields: {
    showDateOfBirth: true,
    showPlaceOfBirth: true,
    showStudentCode: true,
    showClass: true,
    showCohort: true,
    showMajor: true,
    showSpecialization: true,
    showFaculty: true,
    showPhone: true,
  },
  achievementSections: [
    {
      id: 'academic',
      label: 'Kết quả học tập',
      categoryMatcher: 'ACADEMIC',
      fallbackText: 'Theo dữ liệu kết quả học vụ tích lũy tại Trường.',
      enabled: true,
    },
    {
      id: 'language',
      label: 'Chứng chỉ ngoại ngữ',
      categoryMatcher: 'LANGUAGE',
      fallbackText: 'Chưa nộp chứng chỉ ngoại ngữ.',
      enabled: true,
    },
    {
      id: 'training',
      label: 'Kết quả rèn luyện sinh viên',
      categoryMatcher: 'TRAINING',
      fallbackText: 'Theo dữ liệu điểm rèn luyện tại Trường.',
      enabled: true,
    },
    {
      id: 'research',
      label: 'Thành tích học thuật, nghiên cứu',
      categoryMatcher: 'RESEARCH',
      fallbackText: 'Không có / Chưa có thành tích NCKH.',
      enabled: true,
    },
  ],
  programChoiceText:
    'Tôi làm đơn này xin xét tuyển vào (Chương trình Cử nhân/Kỹ sư tài năng, ngành):',
  commitmentText:
    'Nếu trúng tuyển, tôi cam kết sẽ thực hiện nghiêm túc các nội quy, quy định, quy chế đào tạo hiện hành của Chương trình Cử nhân/Kỹ sư tài năng và của Nhà trường.',
  thanksText: 'Tôi xin trân trọng cảm ơn.',
  signature: {
    locationPrefix: 'Thành phố Hồ Chí Minh',
    leftTitle: 'Ý kiến của Ban Lãnh đạo Khoa/Viện',
    leftSubtitle: '(Ký và ghi rõ họ tên)',
    rightTitle: 'Kính đơn',
    rightSubtitle: '(Sinh viên ký và ghi rõ họ tên)',
  },
};

export interface FormVariableItem {
  key: string;
  label: string;
  category: 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
  description?: string;
  sample?: string;
}

export const AVAILABLE_FORM_VARIABLES: FormVariableItem[] = [
  // 1. Hồ sơ sinh viên
  {
    key: '{{fullName}}',
    label: 'Họ và tên',
    category: 'STUDENT',
    description: 'Họ tên đầy đủ của sinh viên',
    sample: 'Nguyễn Văn A',
  },
  {
    key: '{{studentCode}}',
    label: 'MSSV',
    category: 'STUDENT',
    description: 'Mã số sinh viên (8 chữ số)',
    sample: '21000123',
  },
  {
    key: '{{className}}',
    label: 'Lớp sinh hoạt',
    category: 'STUDENT',
    description: 'Lớp chuyên ngành của sinh viên',
    sample: 'DHKTPM17A',
  },
  {
    key: '{{cohortCode}}',
    label: 'Khóa học',
    category: 'STUDENT',
    description: 'Khóa đào tạo (K17, K18...)',
    sample: 'K17',
  },
  {
    key: '{{majorName}}',
    label: 'Ngành học',
    category: 'STUDENT',
    description: 'Ngành đào tạo chính',
    sample: 'Công nghệ thông tin',
  },
  {
    key: '{{specialization}}',
    label: 'Chuyên ngành',
    category: 'STUDENT',
    description: 'Chuyên ngành đăng ký/học',
    sample: 'Kỹ thuật phần mềm',
  },
  {
    key: '{{facultyName}}',
    label: 'Khoa / Viện',
    category: 'STUDENT',
    description: 'Đơn vị quản lý đào tạo',
    sample: 'Khoa Công nghệ thông tin',
  },
  {
    key: '{{dateOfBirth}}',
    label: 'Ngày sinh',
    category: 'STUDENT',
    description: 'Định dạng dd/mm/yyyy',
    sample: '15/05/2005',
  },
  {
    key: '{{placeOfBirth}}',
    label: 'Nơi sinh',
    category: 'STUDENT',
    description: 'Tỉnh/Thành phố nơi sinh',
    sample: 'Thành phố Hồ Chí Minh',
  },
  {
    key: '{{phone}}',
    label: 'Số điện thoại',
    category: 'STUDENT',
    description: 'Số điện thoại liên lạc',
    sample: '0901 234 567',
  },

  // 2. Kết quả học tập & Thành tích
  {
    key: '{{academicResult}}',
    label: 'Điểm học tập (GPA)',
    category: 'ACHIEVEMENT',
    description: 'Điểm trung bình tích lũy thang 4.0',
    sample: '3.6',
  },
  {
    key: '{{languageResult}}',
    label: 'Chứng chỉ ngoại ngữ',
    category: 'ACHIEVEMENT',
    description: 'Chứng chỉ kèm điểm số (IELTS, TOEIC...)',
    sample: '(Tiếng Anh) IELTS 6.0',
  },
  {
    key: '{{trainingResult}}',
    label: 'Điểm rèn luyện',
    category: 'ACHIEVEMENT',
    description: 'Điểm rèn luyện thang 100',
    sample: '79',
  },
  {
    key: '{{researchResult}}',
    label: 'Thành tích NCKH / Cuộc thi',
    category: 'ACHIEVEMENT',
    description: 'Giải thưởng cuộc thi hoặc bài báo khoa học',
    sample:
      'Giải Nhất - Cuộc thi demo (Cấp Trường)<br />&nbsp;&nbsp;&ndash;&nbsp;Bài báo: hội nghị demo (Trong nước)',
  },

  // 3. Thông tin đợt tuyển & Ngày nộp
  {
    key: '{{cycleName}}',
    label: 'Tên đợt tuyển',
    category: 'SYSTEM',
    description: 'Tên đợt xét tuyển KSTN',
    sample: 'Xét tuyển KSTN Năm học 2026 - 2027 (Đợt 1)',
  },
  {
    key: '{{day}}',
    label: 'Ngày nộp (01-31)',
    category: 'SYSTEM',
    description: 'Ngày tự động điền khi nộp đơn',
    sample: '05',
  },
  {
    key: '{{month}}',
    label: 'Tháng nộp (01-12)',
    category: 'SYSTEM',
    description: 'Tháng tự động điền khi nộp đơn',
    sample: '09',
  },
  {
    key: '{{year}}',
    label: 'Năm nộp',
    category: 'SYSTEM',
    description: 'Năm tự động điền khi nộp đơn',
    sample: '2026',
  },
];

export function fillFormPlaceholders(
  templateHtml: string,
  variables: Record<string, string | undefined | null>,
): string {
  if (!templateHtml) {
    return '';
  }
  return templateHtml.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? val : match;
  });
}

/**
 * Fill per-criterion values into `{{criterion:CODE}}` placeholders.
 * CODE matches the scoring criterion code case-insensitively.
 */
export function fillCriterionPlaceholders(
  templateHtml: string,
  values: Record<string, string | undefined | null>,
): string {
  if (!templateHtml) {
    return '';
  }
  return templateHtml.replace(/\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, code) => {
    const raw = String(code);
    const val = values[raw] ?? values[raw.toUpperCase()] ?? values[raw.toLowerCase()];
    return val !== undefined && val !== null && val !== '' ? val : match;
  });
}

/** List criterion codes currently assigned in a template (`{{criterion:CODE}}`). */
export function extractCriterionCodes(templateHtml: string): string[] {
  if (!templateHtml) {
    return [];
  }
  const found = new Set<string>();
  const pattern = /\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(templateHtml)) !== null) {
    found.add(m[1].toUpperCase());
  }
  return Array.from(found);
}

export const SAMPLE_STUDENT_DATA: Record<string, string> = {
  fullName: 'Nguyễn Văn A',
  dateOfBirth: '15/05/2005',
  placeOfBirth: 'Thành phố Hồ Chí Minh',
  studentCode: '21000123',
  className: 'DHKTPM17A',
  cohortCode: 'K17',
  majorName: 'Công nghệ thông tin',
  specialization: 'Kỹ thuật phần mềm',
  facultyName: 'Khoa Công nghệ thông tin',
  phone: '0901 234 567',
  academicResult: '3.6',
  languageResult: '(Tiếng Anh) IELTS 6.0',
  trainingResult: '79',
  researchResult:
    'Giải Nhất - Cuộc thi demo (Cấp Trường)<br />&nbsp;&nbsp;&ndash;&nbsp;Bài báo: hội nghị demo (Trong nước)',
  cycleName: 'Xét tuyển KSTN Năm học 2026 - 2027 (Đợt 1)',
  day: '05',
  month: '09',
  year: '2026',
};

export const VARIABLE_FRIENDLY_NAMES: Record<string, string> = {
  fullName: 'Họ và tên thí sinh',
  dateOfBirth: 'Ngày sinh',
  placeOfBirth: 'Nơi sinh',
  studentCode: 'Mã số sinh viên',
  className: 'Lớp sinh hoạt',
  cohortCode: 'Khóa học',
  majorName: 'Ngành học',
  specialization: 'Chuyên ngành',
  facultyName: 'Khoa / Viện',
  phone: 'Điện thoại',
  academicResult: 'Kết quả học tập',
  languageResult: 'Chứng chỉ ngoại ngữ',
  trainingResult: 'Điểm rèn luyện',
  researchResult: 'Thành tích NCKH',
  cycleName: 'Đợt tuyển',
  day: 'Ngày',
  month: 'Tháng',
  year: 'Năm',
};

export function formatHtmlWithBadges(html: string): string {
  if (!html) {
    return '';
  }
  return html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const label = VARIABLE_FRIENDLY_NAMES[key] || key;
    return `<span class="inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-accent border border-blue-200 select-all" contenteditable="false" data-var="${key}">🏷️ ${label}</span>`;
  });
}

export function formatHtmlWithSample(html: string): string {
  if (!html) {
    return '';
  }
  return fillFormPlaceholders(html, SAMPLE_STUDENT_DATA);
}

/** Trường nhập liệu tối thiểu cần để minh họa nội dung bên trong một tiêu chí. */
export interface CriterionInputFieldLike {
  key: string;
  label: string;
  options?: string[];
  placeholder?: string;
  type: string;
  validation?: { max?: number; min?: number } | null;
}

export { illustrateCriterionInput } from '@/features/admission-cycles/lib/application-form-criterion-preview';
