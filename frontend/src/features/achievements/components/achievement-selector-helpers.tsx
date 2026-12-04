import {
  Activity,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  FileText,
  GraduationCap,
  Languages,
  Newspaper,
  Trophy,
} from 'lucide-react';
import React from 'react';

import type {
  AchievementAttributeField,
  AchievementType,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

export interface CriterionSupplementInfo {
  evidenceCount: number;
  comments: string[];
  returnedIds: string[];
}

export function isAchievementMatchingCriterion(
  _criterionCode: string,
  achievement: StudentAchievement,
  achievementTypeId?: string | null,
): boolean {
  if (achievementTypeId) {
    return (
      achievement.achievementType?.id === achievementTypeId ||
      (achievement as { achievementTypeId?: string }).achievementTypeId === achievementTypeId
    );
  }
  return false;
}

export function getMissingRequiredFields(
  schema: AchievementAttributeField[] | undefined,
  achievement: StudentAchievement,
): AchievementAttributeField[] {
  if (!schema || schema.length === 0) {
    return [];
  }
  const attrs = (achievement.attributes as Record<string, unknown>) ?? {};
  return schema.filter((field) => {
    if (!field.required) {
      return false;
    }
    // Câu hỏi loại file không lưu trong attributes (tệp đi đường upload
    // riêng vào achievement.evidence), nên có tệp đính kèm là đủ.
    if (field.type === 'file' && achievement.evidence && achievement.evidence.length > 0) {
      return false;
    }
    const valByKey = attrs[field.key];
    if (valByKey !== undefined && valByKey !== null && valByKey !== '') {
      return false;
    }
    if (
      field.mapsTo &&
      attrs[field.mapsTo] !== undefined &&
      attrs[field.mapsTo] !== null &&
      attrs[field.mapsTo] !== ''
    ) {
      return false;
    }
    if (
      (field.mapsTo === 'GPA' ||
        field.mapsTo === 'CONDUCT_SCORE' ||
        field.key === 'GPA' ||
        field.key === 'CONDUCT_SCORE') &&
      achievement.numericValue !== null &&
      achievement.numericValue !== undefined
    ) {
      return false;
    }
    if (
      (field.mapsTo === 'CERTIFICATE_TYPE' || field.mapsTo === 'AWARD_RANK') &&
      achievement.level
    ) {
      return false;
    }
    return true;
  });
}

export function getCriterionIcon(code: string) {
  const norm = (code || '').toUpperCase();
  if (norm.includes('GPA')) {
    return GraduationCap;
  }
  if (norm.includes('CREDIT')) {
    return BookOpen;
  }
  if (norm.includes('CONDUCT')) {
    return Award;
  }
  if (norm.includes('LANGUAGE')) {
    return Languages;
  }
  if (norm.includes('PUBLICATION')) {
    return Newspaper;
  }
  if (norm.includes('COMPETITION') || norm.includes('AWARD')) {
    return Trophy;
  }
  if (norm.includes('TRAINING')) {
    return Briefcase;
  }
  if (norm.includes('ACTIVITY')) {
    return Activity;
  }
  return FileText;
}

export function cleanColumnLabel(label?: string | null): string {
  if (!label) {
    return '';
  }
  return label
    .replace(/\s*\(\*\)\s*/g, '')
    .replace(/\s*\*\s*/g, '')
    .trim();
}

export function isValidIssuer(issuer?: string | null): boolean {
  if (!issuer) {
    return false;
  }
  const trimmed = issuer.trim();
  if (!trimmed) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return (
    lower !== 'chưa cập nhật' &&
    lower !== 'chua cap nhat' &&
    lower !== '—' &&
    lower !== '-' &&
    lower !== 'null' &&
    lower !== 'undefined' &&
    lower !== 'trường đại học công nghiệp tp.hcm'
  );
}

export const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_TYPE: 'Loại chứng chỉ',
  CERTIFICATE_SCORE: 'Điểm chứng chỉ / bậc VSTEP',
  COMPETITION_NAME: 'Tên cuộc thi',
  COMPETITION_SCOPE: 'Cấp tổ chức',
  CONDUCT_SCORE: 'Điểm rèn luyện',
  COURSE_NAME: 'Tên khóa học liên quan đến ngành học',
  CREDITS: 'Số tín chỉ',
  CREDITS_PASSED: 'Số tín chỉ đạt (tích lũy)',
  CREDITS_FAILED: 'Số tín chỉ nợ / không đạt',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  DIEM_REN_LUYEN: 'Điểm rèn luyện',
  DOI: 'DOI / Đường dẫn công bố',
  DURATION: 'Thời gian',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  FORMAT: 'Hình thức',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  ORGANIZER: 'Đơn vị tổ chức',
  ORGANIZATION: 'Đơn vị tổ chức',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  PROJECT_NAME: 'Tên dự án',
  PUBLICATION_RANK: 'Xếp hạng bài báo / tạp chí',
  AUTHOR_ROLE: 'Vai trò tác giả',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  ROLE: 'Vai trò tham gia',
  SCORE_AVG_4: 'Điểm GPA hệ 4',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  TRAINING_TYPE: 'Hình thức bồi dưỡng',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
};

export function getFieldLabel(key: string, type?: AchievementType): string {
  const upper = key.trim().toUpperCase();
  if (type) {
    const field = type.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
    if (field?.label) {
      return field.label;
    }
    if (type.schemas) {
      for (const s of type.schemas) {
        const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
        if (sf?.label) {
          return sf.label;
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function getFieldRawValue(
  achievement: StudentAchievement,
  field: AchievementAttributeField,
): unknown {
  const attrs = (achievement.attributes as Record<string, unknown>) ?? {};
  const fKey = (field.key || '').trim();
  const fMapsTo = (field.mapsTo || '').trim();

  // 1. Direct match by key
  let rawVal = attrs[fKey];

  // 2. Case-insensitive key match
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    const lowerKey = fKey.toLowerCase();
    for (const [k, v] of Object.entries(attrs)) {
      if (k.toLowerCase() === lowerKey && v !== undefined && v !== null && v !== '') {
        rawVal = v;
        break;
      }
    }
  }

  // 3. Match by mapsTo
  if ((rawVal === undefined || rawVal === null || rawVal === '') && fMapsTo) {
    rawVal = attrs[fMapsTo];
    if (rawVal === undefined || rawVal === null || rawVal === '') {
      const lowerMaps = fMapsTo.toLowerCase();
      for (const [k, v] of Object.entries(attrs)) {
        if (k.toLowerCase() === lowerMaps && v !== undefined && v !== null && v !== '') {
          rawVal = v;
          break;
        }
      }
    }
  }

  // 4. Common standard aliases & fallbacks
  const normKey = (fMapsTo || fKey).toUpperCase();
  if (rawVal === undefined || rawVal === null || rawVal === '') {
    if (normKey === 'GPA' || normKey.includes('GPA')) {
      if (achievement.numericValue !== null && achievement.numericValue !== undefined) {
        rawVal = achievement.numericValue;
      } else if (attrs.score !== undefined) {
        rawVal = attrs.score;
      } else if (attrs.gpa !== undefined) {
        rawVal = attrs.gpa;
      }
    } else if (
      normKey === 'CONDUCT_SCORE' ||
      normKey.includes('CONDUCT') ||
      normKey.includes('REN_LUYEN')
    ) {
      if (achievement.numericValue !== null && achievement.numericValue !== undefined) {
        rawVal = achievement.numericValue;
      } else if (attrs.conductScore !== undefined) {
        rawVal = attrs.conductScore;
      }
    } else if (
      normKey === 'CREDITS_PASSED' ||
      normKey === 'TOTAL_CREDITS' ||
      normKey === 'ACCUMULATED_CREDITS' ||
      normKey === 'CREDITS'
    ) {
      if (achievement.numericValue !== null && achievement.numericValue !== undefined) {
        rawVal = achievement.numericValue;
      } else if (attrs.credits !== undefined) {
        rawVal = attrs.credits;
      } else if (attrs.passedCredits !== undefined) {
        rawVal = attrs.passedCredits;
      }
    } else if (normKey === 'CREDITS_FAILED' || normKey === 'OUTSTANDING_CREDITS') {
      if (attrs.failedCredits !== undefined) {
        rawVal = attrs.failedCredits;
      } else if (attrs.creditsFailed !== undefined) {
        rawVal = attrs.creditsFailed;
      } else {
        rawVal = 0;
      }
    } else if (normKey === 'CERTIFICATE_TYPE' || normKey === 'AWARD_LEVEL') {
      if (achievement.level) {
        rawVal = achievement.level;
      } else if (achievement.textValue) {
        rawVal = achievement.textValue;
      }
    } else if (normKey === 'CERTIFICATE_SCORE' || normKey === 'TRAINING_HOURS') {
      if (achievement.numericValue !== null && achievement.numericValue !== undefined) {
        rawVal = achievement.numericValue;
      }
    } else if (normKey === 'AWARD_RANK' || normKey === 'PUBLICATION_RANK') {
      if (achievement.level) {
        rawVal = achievement.level;
      } else if (achievement.textValue) {
        rawVal = achievement.textValue;
      }
    } else if (normKey === 'ISSUER' || normKey === 'ORGANIZATION' || normKey === 'ORGANIZER') {
      if (achievement.issuer && isValidIssuer(achievement.issuer)) {
        rawVal = achievement.issuer;
      }
    }
  }

  // 5. Fallback for number fields if numericValue exists
  if ((rawVal === undefined || rawVal === null || rawVal === '') && field.type === 'number') {
    if (achievement.numericValue !== null && achievement.numericValue !== undefined) {
      rawVal = achievement.numericValue;
    }
  }

  return rawVal;
}

export function formatFieldDisplayValue(
  rawVal: unknown,
  field: AchievementAttributeField,
): string | null {
  if (rawVal === undefined || rawVal === null || rawVal === '' || rawVal === '—') {
    return null;
  }

  // Options matching
  if (field.options && Array.isArray(field.options)) {
    const rawStr = String(rawVal).toLowerCase();
    const matched = field.options.find((opt) => {
      if (typeof opt === 'string') {
        return opt.toLowerCase() === rawStr;
      }
      return String((opt as { value: string }).value ?? '').toLowerCase() === rawStr;
    });
    if (matched) {
      return typeof matched === 'string' ? matched : (matched as { label: string }).label;
    }
  }

  // Format array
  if (Array.isArray(rawVal)) {
    return rawVal.join(', ');
  }

  // Format number
  if (typeof rawVal === 'number') {
    return Number.isInteger(rawVal) ? rawVal.toString() : rawVal.toFixed(2);
  }

  // Format date
  if (field.type === 'date') {
    const d = new Date(String(rawVal));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('vi-VN');
    }
  }

  return String(rawVal);
}

export function getAchievementAttributeSummary(
  achievements: StudentAchievement[],
  dataFields: AchievementAttributeField[],
): string {
  const parts: string[] = [];

  for (const ach of achievements) {
    const achParts: string[] = [];
    if (dataFields.length > 0) {
      for (const field of dataFields) {
        const raw = getFieldRawValue(ach, field);
        const formatted = formatFieldDisplayValue(raw, field);
        if (formatted !== null && formatted !== undefined && formatted !== '') {
          const label = field.label || cleanColumnLabel(field.key);
          achParts.push(`${label}: ${formatted}`);
        }
      }
    }

    if (achParts.length === 0) {
      if (ach.numericValue !== null && ach.numericValue !== undefined) {
        achParts.push(`Điểm: ${ach.numericValue}`);
      } else if (ach.level) {
        achParts.push(`Mức: ${ach.level}`);
      } else if (ach.textValue) {
        achParts.push(ach.textValue);
      } else if (ach.attributes && typeof ach.attributes === 'object') {
        for (const [k, v] of Object.entries(ach.attributes)) {
          if (v !== null && v !== undefined && v !== '' && v !== '—') {
            const lower = String(v).trim().toLowerCase();
            if (lower !== 'chưa cập nhật' && lower !== 'null' && lower !== 'undefined') {
              const label = getFieldLabel(k, ach.achievementType);
              const formattedVal =
                typeof v === 'number' ? (Number.isInteger(v) ? v : v.toFixed(2)) : String(v);
              achParts.push(`${label}: ${formattedVal}`);
            }
          }
        }
      }
    }

    if (achParts.length > 0) {
      parts.push(achParts.join(' • '));
    } else if (ach.title) {
      parts.push(ach.title);
    }
  }

  return parts.join('; ') || 'Đã có minh chứng';
}

export function resolveFieldValue(
  achievement: StudentAchievement,
  field: AchievementAttributeField,
  isFloorField?: boolean,
  isBelowFloor?: boolean,
): React.ReactNode {
  const rawVal = getFieldRawValue(achievement, field);

  if (rawVal === undefined || rawVal === null || rawVal === '' || rawVal === '—') {
    return <span className="text-slate-400">—</span>;
  }

  // Options matching
  if (field.options && Array.isArray(field.options)) {
    const rawStr = String(rawVal).toLowerCase();
    const matched = field.options.find((opt) => {
      if (typeof opt === 'string') {
        return opt.toLowerCase() === rawStr;
      }
      return String((opt as { value: string }).value ?? '').toLowerCase() === rawStr;
    });
    if (matched) {
      const label = typeof matched === 'string' ? matched : (matched as { label: string }).label;
      return <span className="font-semibold text-slate-800">{label}</span>;
    }
  }

  // Format array
  if (Array.isArray(rawVal)) {
    return <span className="font-medium text-slate-800">{rawVal.join(', ')}</span>;
  }

  // Format number
  if (typeof rawVal === 'number') {
    const displayNum = Number.isInteger(rawVal) ? rawVal.toString() : rawVal.toFixed(2);
    if (isFloorField && isBelowFloor) {
      return (
        <span className="inline-block rounded border border-rose-200 bg-rose-100/70 px-2 py-0.5 font-bold text-rose-800">
          {displayNum}
        </span>
      );
    }
    return (
      <span className="text-accent inline-block rounded bg-blue-50/80 px-2 py-0.5 font-bold">
        {displayNum}
      </span>
    );
  }

  // Format date
  if (field.type === 'date') {
    const d = new Date(String(rawVal));
    if (!Number.isNaN(d.getTime())) {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-slate-700">
          <Calendar className="size-3 text-slate-400" />
          {d.toLocaleDateString('vi-VN')}
        </span>
      );
    }
  }

  return <span className="font-medium text-slate-800">{String(rawVal)}</span>;
}

export function CriterionIcon({ code, className }: { code: string; className?: string }) {
  const Icon = getCriterionIcon(code);
  return React.createElement(Icon, { className });
}
