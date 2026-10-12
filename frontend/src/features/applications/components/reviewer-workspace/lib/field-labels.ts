'use client';

import type { AchievementType } from '@/features/achievements/types/achievement.types';

export const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  SCORE_AVG_4: 'Điểm trung bình hệ 4 (GPA)',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  CREDITS: 'Số tín chỉ',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  ORGANIZER: 'Đơn vị tổ chức',
  PROJECT_NAME: 'Tên dự án',
  ROLE: 'Vai trò tham gia',
  CONDUCT_SCORE: 'Điểm rèn luyện',
  SO_TIN_CHI: 'Số tín chỉ',
  SO_TIN_CHI_TICH_LUY: 'Số tín chỉ tích lũy',
  HINH_THUC: 'Hình thức',
  DON_VI_THOI_GIAN: 'Đơn vị thời gian',
  SO_GIO_HOAN_THANH: 'Số giờ hoàn thành',
  SO_GIO: 'Số giờ',
  TEN_KHOA_HOC: 'Tên khóa học',
};

export function getFieldLabel(key: string, typeDefinitions?: AchievementType[]): string {
  const upper = key.trim().toUpperCase();
  if (typeDefinitions) {
    for (const t of typeDefinitions) {
      const field = t.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
      if (field?.label) {
        return field.label;
      }
      if (t.schemas) {
        for (const s of t.schemas) {
          const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
          if (sf?.label) {
            return sf.label;
          }
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  const cleanKey = upper.replace(/^NHAP_/, '').replace(/^TEN_CAC_/, '');
  if (standardFieldLabels[cleanKey]) {
    return standardFieldLabels[cleanKey];
  }
  if (upper.includes('KHOA_HOC')) {
    return 'Khóa học chuyên môn';
  }
  if (upper.includes('CONDUCT')) {
    return 'Điểm rèn luyện';
  }
  if (upper.includes('TIN_CHI')) {
    return 'Số tín chỉ';
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
