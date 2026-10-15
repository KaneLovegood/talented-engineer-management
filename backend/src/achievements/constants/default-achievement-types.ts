import type { AchievementAttributeField } from '../achievement.types';

export interface DefaultAchievementTypeSeed {
  code: string;
  name: string;
  description: string;
  configurationType?: string;
  classificationAliases: string[];
  attributesSchema: AchievementAttributeField[];
}

export const DEFAULT_ACHIEVEMENT_TYPES: DefaultAchievementTypeSeed[] = [
  {
    // criterionTypeCode: 'SCIENTIFIC_PUBLICATION'
    code: 'SCIENTIFIC_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Công bố khoa học trên tạp chí hoặc hội nghị trong nước và quốc tế.',
    classificationAliases: [
      'Công bố khoa học',
      'Bài báo khoa học',
      'Research paper',
      'Journal article',
      'Conference paper',
      'Scientific publication',
    ],
    attributesSchema: [
      { key: 'publicationName', label: 'Tên tạp chí / hội nghị', required: true, type: 'text' },
      {
        key: 'publicationScope',
        label: 'Phạm vi công bố',
        options: ['Trong nước', 'Quốc tế', 'Scopus Q1/Q2'],
        required: true,
        type: 'select',
      },
      {
        key: 'authorRole',
        label: 'Vai trò tác giả',
        options: ['Tác giả thứ nhất', 'Đồng tác giả', 'Tác giả liên hệ'],
        type: 'select',
      },
      { key: 'doi', label: 'DOI hoặc đường dẫn công bố', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'COMPETITION_AWARD'
    code: 'COMPETITION_AWARD',
    name: 'Giải thưởng cuộc thi',
    description: 'Giải thưởng từ cuộc thi học thuật, nghiên cứu, kỹ năng hoặc đổi mới sáng tạo.',
    classificationAliases: [
      'Giấy chứng nhận đạt giải',
      'Giải nghiên cứu khoa học',
      'Giải thưởng cuộc thi',
      'Academic award',
      'Competition award',
      'Research award',
    ],
    attributesSchema: [
      {
        key: 'awardRank',
        label: 'Hạng giải',
        options: ['Nhất', 'Nhì', 'Ba', 'Khuyến khích', 'Khác'],
        required: true,
        type: 'select',
      },
      {
        key: 'competitionScope',
        label: 'Cấp tổ chức',
        options: ['Trường', 'Thành phố', 'Quốc gia', 'Quốc tế'],
        required: true,
        type: 'select',
      },
      { key: 'competitionName', label: 'Tên cuộc thi', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'FOREIGN_LANGUAGE_CERTIFICATE'
    code: 'FOREIGN_LANGUAGE_CERTIFICATE',
    name: 'Chứng chỉ ngoại ngữ',
    description:
      'Chứng chỉ ngoại ngữ quốc tế hoặc trong nước còn hiệu lực (IELTS, TOEIC, VSTEP, HSK, JLPT, ...).',
    configurationType: 'LANGUAGE_CERTIFICATE',
    classificationAliases: [
      'Chứng chỉ ngoại ngữ',
      'Phiếu điểm ngoại ngữ',
      'Score report',
      'Certificate of proficiency',
      'Language certificate',
      'IELTS',
      'TOEIC',
      'TOEFL',
      'VSTEP',
      'HSK',
      'JLPT',
      'TOPIK',
      'Cambridge English',
    ],
    attributesSchema: [
      {
        key: 'certificateCode',
        label: 'Mã chứng chỉ / Loại chứng chỉ',
        required: true,
        type: 'text',
      },
      { key: 'score', label: 'Điểm', type: 'number' },
      { key: 'certificateLevel', label: 'Cấp độ (Bậc / Band)', type: 'text' },
      { key: 'expiryDate', label: 'Ngày hết hạn', type: 'date' },
    ],
  },
  {
    // criterionTypeCode: 'GPA' and 'CREDIT_REGULATION' (shared type — same document source)
    code: 'ACADEMIC_TRANSCRIPT',
    name: 'Bảng điểm học tập',
    description:
      'Bảng điểm, phiếu điểm học kỳ hoặc kết quả học tập của sinh viên (GPA, số tín chỉ).',
    classificationAliases: [
      'Phiếu điểm học kỳ',
      'Bảng điểm',
      'Kết quả học tập',
      'Academic transcript',
      'Grade report',
      'GPA report',
      'Statement of results',
      'Semester grade report',
    ],
    attributesSchema: [
      { key: 'semesterAverage', label: 'TB các môn', type: 'number' },
      { key: 'gradePointAverage', label: 'Điểm trung bình tích lũy (GPA)', type: 'number' },
      { key: 'creditsCompleted', label: 'Tín chỉ đã đạt', type: 'number' },
      { key: 'creditsFailedOrInProgress', label: 'Tín chỉ không đạt / đang học', type: 'number' },
      { key: 'academicClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'CONDUCT_SCORE'
    code: 'CONDUCT_SCORE',
    name: 'Điểm rèn luyện',
    description: 'Kết quả đánh giá điểm rèn luyện của sinh viên do nhà trường cấp.',
    classificationAliases: [
      'Kết quả rèn luyện',
      'Phiếu đánh giá kết quả rèn luyện',
      'Conduct score',
      'Student conduct assessment',
    ],
    attributesSchema: [
      { key: 'conductScore', label: 'Điểm rèn luyện', required: true, type: 'number' },
      { key: 'conductClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'PROFESSIONAL_TRAINING'
    code: 'PROFESSIONAL_TRAINING',
    name: 'Bồi dưỡng chuyên môn',
    description: 'Chứng chỉ, bằng cấp hoặc xác nhận hoàn thành khóa bồi dưỡng chuyên môn, kỹ năng.',
    classificationAliases: [
      'Chứng nhận bồi dưỡng',
      'Chứng chỉ kỹ năng',
      'Chứng chỉ chuyên môn',
      'Training certificate',
      'Professional development certificate',
      'Skill certificate',
    ],
    attributesSchema: [
      { key: 'trainingName', label: 'Tên khóa bồi dưỡng', required: true, type: 'text' },
      {
        key: 'trainingType',
        label: 'Hình thức',
        options: ['Trực tiếp', 'Trực tuyến', 'Kết hợp'],
        type: 'select',
      },
      { key: 'durationHours', label: 'Thời lượng (giờ)', type: 'number' },
      { key: 'organizer', label: 'Đơn vị tổ chức', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'EXTRACURRICULAR_ACTIVITY'
    code: 'EXTRACURRICULAR_ACTIVITY',
    name: 'Hoạt động ngoại khóa',
    description:
      'Xác nhận tham gia hoạt động ngoại khóa, phong trào sinh viên, tình nguyện, câu lạc bộ.',
    classificationAliases: [
      'Giấy xác nhận hoạt động',
      'Hoạt động ngoại khóa',
      'Hoạt động tình nguyện',
      'Extracurricular activity',
      'Student activities',
      'Volunteer certificate',
      'Club membership',
    ],
    attributesSchema: [
      { key: 'activityName', label: 'Tên hoạt động', required: true, type: 'text' },
      {
        key: 'activityType',
        label: 'Loại hoạt động',
        options: ['Tình nguyện', 'Câu lạc bộ', 'Phong trào sinh viên', 'Sự kiện trường', 'Khác'],
        type: 'select',
      },
      { key: 'role', label: 'Vai trò', type: 'text' },
      { key: 'organization', label: 'Đơn vị / Tổ chức', type: 'text' },
    ],
  },
];
