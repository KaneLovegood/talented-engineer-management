'use client';

import { Download, Eye, FileText, LoaderCircle, Paperclip, Pencil, X } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import type {
  AchievementEvidence,
  AchievementType,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';

export function formatKstnYear(year?: number | null): string {
  if (year !== null && year !== undefined && year >= 1 && year <= 10) {
    return `Năm ${year}`;
  }
  return 'Năm 1';
}

export function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (Array.isArray(value)) {
    return value.map(formatAttributeValue).join(', ');
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value.trim())) {
    const d = new Date(value.trim());
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('vi-VN').format(d);
    }
  }
  return String(value);
}

export const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_TYPE: 'Loại chứng chỉ',
  COMPETITION_NAME: 'Tên cuộc thi',
  COMPETITION_SCOPE: 'Cấp tổ chức',
  CONDUCT_SCORE: 'Điểm rèn luyện',
  COURSE_NAME: 'Tên khóa học liên quan đến ngành học',
  CREDITS: 'Số tín chỉ',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  DIEM_REN_LUYEN: 'Điểm rèn luyện',
  DOI: 'DOI / Đường dẫn công bố',
  DON_VI_THOI_GIAN: 'Đơn vị thời gian',
  DURATION: 'Thời gian',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  FORMAT: 'Hình thức',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  HINH_THUC: 'Hình thức',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  ORGANIZATION: 'Đơn vị tổ chức',
  ORGANIZER: 'Đơn vị tổ chức',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  PROJECT_NAME: 'Tên dự án',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  ROLE: 'Vai trò tham gia',
  SCORE_AVG_4: 'Điểm GPA hệ 4',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  TEN_CUOC_THI: 'Tên cuộc thi',
  TEN_KHOA_HOC_LIEN_QUAN_DEN_NGANH_HOC: 'Tên khóa học liên quan đến ngành học',
  THOI_GIAN: 'Thời gian',
  TIME_UNIT: 'Đơn vị thời gian',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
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

function MetaField({ label, value }: { label: string; value?: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <div>
      <span className="block text-[10px] font-semibold text-slate-400 uppercase">{label}</span>
      <span className="mt-0.5 block font-medium break-words text-slate-800">{value}</span>
    </div>
  );
}

export interface DetailModalProps {
  achievement: StudentAchievement;
  canEdit: boolean;
  loadingPreviewId: string | null;
  onClose: () => void;
  onDownload: (evidence: AchievementEvidence) => void;
  onEdit: () => void;
  onPreview: (evidence: AchievementEvidence) => void;
}

export function AchievementDetailModal({
  achievement,
  canEdit,
  loadingPreviewId,
  onClose,
  onDownload,
  onEdit,
  onPreview,
}: DetailModalProps) {
  const formattedSubmissionDate =
    achievement.submittedAt || achievement.createdAt
      ? new Intl.DateTimeFormat('vi-VN').format(
          new Date(achievement.submittedAt || achievement.createdAt),
        )
      : '—';

  const schemaFields =
    achievement.achievementType?.attributesSchema ??
    achievement.achievementType?.schemas?.[0]?.fields ??
    [];
  const fieldOrderMap = new Map<string, number>();
  schemaFields.forEach((field, index) => {
    fieldOrderMap.set(field.key.toUpperCase(), index);
  });

  const rawAttributes = Object.entries(achievement.attributes || {}).filter(([, val]) => {
    if (
      val === null ||
      val === undefined ||
      String(val).trim() === '' ||
      String(val).trim() === '—'
    ) {
      return false;
    }
    const strVal = String(val).trim().toLowerCase();
    return (
      strVal !== 'chưa cập nhật' &&
      strVal !== 'chua cap nhat' &&
      strVal !== 'null' &&
      strVal !== 'undefined'
    );
  });

  const sortedAttributes = [...rawAttributes].sort(([keyA], [keyB]) => {
    const orderA = fieldOrderMap.get(keyA.toUpperCase()) ?? 999;
    const orderB = fieldOrderMap.get(keyB.toUpperCase()) ?? 999;
    return orderA - orderB;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-accent text-[11px] font-bold tracking-wider uppercase">
                {achievement.achievementType?.name}
              </span>
            </div>
            <h3 className="mt-1.5 font-[family-name:var(--font-hanken)] text-lg font-bold text-slate-900">
              {cleanAchievementTitle(achievement.title, achievement.numericValue)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Metadata Grid */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            <h4 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
              Thông tin minh chứng
            </h4>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <MetaField label="Loại thành tích" value={achievement.achievementType?.name} />
              <MetaField label="Năm KSTN" value={formatKstnYear(achievement.achievementYear)} />
              <MetaField label="Ngày nộp thành tích" value={formattedSubmissionDate} />
              {sortedAttributes.map(([key, value]) => (
                <MetaField
                  key={key}
                  label={getFieldLabel(key, achievement.achievementType)}
                  value={formatAttributeValue(value)}
                />
              ))}
            </div>
          </div>

          {/* Evidence Files List */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-700 uppercase">
                <Paperclip className="text-accent size-3.5" />
                Tệp minh chứng đính kèm ({achievement.evidence.length})
              </h4>
              <span className="text-[11px] text-slate-400">Tối đa 5 tệp</span>
            </div>

            {achievement.evidence.length === 0 ? (
              <p className="py-2 text-xs text-slate-400 italic">
                Chưa có tệp minh chứng nào được đính kèm.
              </p>
            ) : (
              <ul className="space-y-2">
                {achievement.evidence.map((evidence) => (
                  <li
                    key={evidence.fileId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <FileText className="text-accent size-4 shrink-0" />
                      <span
                        className="min-w-0 truncate font-medium text-slate-800"
                        title={evidence.originalName}
                      >
                        {evidence.originalName}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        ({(evidence.sizeBytes / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={loadingPreviewId === evidence.fileId}
                        onClick={() => onPreview(evidence)}
                        className="h-7 px-2 text-xs"
                        title="Xem trước"
                      >
                        {loadingPreviewId === evidence.fileId ? (
                          <LoaderCircle className="text-accent size-3 animate-spin" />
                        ) : (
                          <Eye className="size-3 text-slate-600" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onDownload(evidence)}
                        className="h-7 px-2 text-xs"
                        title="Tải về"
                      >
                        <Download className="size-3 text-slate-600" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>

          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={onEdit}
              className="bg-accent hover:bg-accent-strong gap-1.5 text-white"
            >
              <Pencil className="size-3.5" />
              <span>Chỉnh sửa thông tin</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
