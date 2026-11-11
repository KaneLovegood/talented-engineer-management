import type { StudyPlanTemplateConfig } from '@/features/achievements/types/study-plan-template.types';

import type { CanvasDocumentBlock } from './canvas-block.types';

export interface ApplicationFormTemplateConfig {
  studyPlanTemplate?: StudyPlanTemplateConfig;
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
