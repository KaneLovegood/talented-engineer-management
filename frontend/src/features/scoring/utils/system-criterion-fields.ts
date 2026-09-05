import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

export const SYSTEM_CRITERION_DEFAULT_FIELDS: Record<string, AchievementAttributeField[]> = {
  GPA: [
    {
      key: 'gradePointAverage',
      label: 'Điểm trung bình (GPA)',
      type: 'number',
      required: true,
      mapsTo: 'GPA',
      placeholder: 'Ví dụ: 3.65',
      validation: { min: 0, max: 10, step: 0.01 },
    },
  ],
  CONDUCT_SCORE: [
    {
      key: 'conductScore',
      label: 'Điểm rèn luyện',
      type: 'number',
      required: true,
      mapsTo: 'CONDUCT_SCORE',
      placeholder: 'Ví dụ: 85',
      validation: { min: 0, max: 100, step: 1, integer: true },
    },
  ],
  CREDIT_REGULATION: [
    {
      key: 'creditsCompleted',
      label: 'Số tín chỉ tích lũy',
      type: 'number',
      required: true,
      mapsTo: 'CREDITS_PASSED',
      placeholder: 'Ví dụ: 60',
      validation: { min: 0, integer: true },
    },
    {
      key: 'creditsFailedOrInProgress',
      label: 'Số tín chỉ rớt / chưa hoàn thành',
      type: 'number',
      required: false,
      mapsTo: 'CREDITS_FAILED',
      placeholder: '0',
      validation: { min: 0, integer: true },
    },
  ],
  FOREIGN_LANGUAGE_CERTIFICATE: [
    {
      key: 'certificateLevel',
      label: 'Cấp bậc / Khung năng lực',
      type: 'select',
      required: true,
      mapsTo: 'LANGUAGE_CERTIFICATE_LEVEL',
      options: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
    },
    {
      key: 'score',
      label: 'Điểm chứng chỉ',
      type: 'number',
      required: false,
      mapsTo: 'LANGUAGE_CERTIFICATE_SCORE',
      placeholder: 'Ví dụ: 6.5',
      validation: { min: 0, step: 0.5 },
    },
  ],
  SCIENTIFIC_PUBLICATION: [
    {
      key: 'authorRole',
      label: 'Vai trò tác giả',
      type: 'select',
      required: true,
      mapsTo: 'AUTHOR_ROLE',
      options: [
        'Tác giả chính (First Author)',
        'Đồng tác giả (Co-author)',
        'Tác giả liên hệ (Corresponding)',
      ],
    },
    {
      key: 'publicationScope',
      label: 'Phạm vi công bố / Xếp hạng tạp chí',
      type: 'select',
      required: true,
      mapsTo: 'PUBLICATION_TYPE_STATUS',
      options: [
        'Tạp chí Quốc tế uy tín (ISI/Scopus Q1/Q2)',
        'Tạp chí Quốc tế (Scopus Q3/Q4)',
        'Kỷ yếu Hội nghị Quốc tế',
        'Tạp chí Khoa học trong nước',
        'Hội thảo / Tọa đàm',
      ],
    },
  ],
  COMPETITION_AWARD: [
    {
      key: 'awardRank',
      label: 'Giải thưởng / Thứ hạng',
      type: 'select',
      required: true,
      mapsTo: 'COMPETITION_AWARD_LEVEL',
      options: [
        'Giải Nhất',
        'Giải Nhì',
        'Giải Ba',
        'Giải Khuyến khích',
        'Huy chương Vàng',
        'Huy chương Bạc',
        'Huy chương Đồng',
      ],
    },
  ],
  PROFESSIONAL_TRAINING: [
    {
      key: 'durationHours',
      label: 'Thời lượng đào tạo (giờ)',
      type: 'number',
      required: true,
      mapsTo: 'TRAINING_DURATION_HOURS',
      placeholder: 'Ví dụ: 40',
      validation: { min: 1, integer: true },
    },
    {
      key: 'trainingType',
      label: 'Hình thức đào tạo',
      type: 'select',
      required: true,
      mapsTo: 'TRAINING_TYPE',
      options: ['Trực tiếp (Offline)', 'Trực tuyến (Online)', 'Kết hợp (Hybrid)'],
    },
  ],
  EXTRACURRICULAR_ACTIVITY: [
    {
      key: 'activityType',
      label: 'Hình thức hoạt động ngoại khóa',
      type: 'select',
      required: true,
      mapsTo: 'EXTRACURRICULAR_ACTIVITY_TYPE',
      options: ['Cấp Trường', 'Cấp Khoa', 'Cấp Lớp/CLB', 'Tình nguyện'],
    },
  ],
};

export function getSystemProtectedKeys(typeCode?: string): Set<string> {
  if (!typeCode) {
    return new Set<string>();
  }
  const defaultFields = SYSTEM_CRITERION_DEFAULT_FIELDS[typeCode] ?? [];
  return new Set<string>(defaultFields.map((f) => f.key));
}

