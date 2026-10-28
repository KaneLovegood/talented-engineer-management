'use client';

import {
  AlertCircle,
  Check,
  Eye,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
} from 'lucide-react';
import React from 'react';

import {
  cleanColumnLabel,
  getFieldLabel,
  getMissingRequiredFields,
  isValidIssuer,
  resolveFieldValue,
} from '@/features/achievements/components/achievement-selector-helpers';
import type {
  AchievementAttributeField,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';
import {
  getAchievementScoreValue,
  type getCriterionFloorRule,
  isAchievementBelowFloor,
} from '@/features/achievements/utils/criterion-floor';

interface SelectedAchievementCardProps {
  achievement: StudentAchievement;
  criterion: ActiveCycleCriterion;
  dataFields: AchievementAttributeField[];
  disabled: boolean;
  floorRule: ReturnType<typeof getCriterionFloorRule>;
  isApproved: boolean;
  loadingPreviewId: string | null;
  onDeclareNew: () => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onRechoose: () => void;
}

export function SelectedAchievementCard({
  achievement,
  criterion,
  dataFields,
  disabled,
  floorRule,
  isApproved,
  loadingPreviewId,
  onDeclareNew,
  onPreviewFile,
  onRechoose,
}: SelectedAchievementCardProps) {
  const missingRequiredFields = getMissingRequiredFields(criterion.inputSchema, achievement);
  const floorCheck = isAchievementBelowFloor(achievement, criterion);
  const isBelowFloor = floorCheck.isBelow;
  const effectiveScore =
    achievement.numericValue ?? getAchievementScoreValue(achievement, floorRule?.fieldKey);

  const isFloorField = (field: AchievementAttributeField): boolean => {
    if (!floorRule?.fieldKey) {
      return false;
    }
    const target = floorRule.fieldKey.toUpperCase();
    return Boolean(
      (field.key && field.key.toUpperCase() === target) ||
      (field.mapsTo && field.mapsTo.toUpperCase() === target),
    );
  };

  return (
    <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-b from-blue-50/40 to-white p-3.5 shadow-2xs sm:p-4">
      {/* Card Header: Selected badge + Title + Action icons (Edit & Plus) */}
      <div className="flex items-start justify-between gap-3 border-b border-blue-100/80 pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="shadow-3xs inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <Check className="size-3" strokeWidth={3} /> Đã chọn
            </span>
            {achievement.locked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                <LockKeyhole aria-hidden="true" className="size-2.5" />
                Đang khóa bởi hồ sơ
              </span>
            )}
            {isBelowFloor && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                <AlertCircle className="size-2.5 shrink-0" />
                Không đạt điểm sàn (&lt; {floorCheck.floor})
              </span>
            )}
          </div>

          <h4 className="text-sm font-bold text-slate-900 sm:text-base">
            {cleanAchievementTitle(achievement.title, achievement.numericValue)}
          </h4>
        </div>

        {/* Action icons at top-right: Edit (Chỉnh sửa để chọn lại) & Plus (Thêm thành tích) */}
        {!disabled && !isApproved && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onRechoose}
              title="Chỉnh sửa để chọn lại minh chứng khác"
              aria-label="Chỉnh sửa để chọn lại minh chứng khác"
              className="group/btn shadow-3xs inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
            >
              <Pencil className="size-3.5 text-slate-500 transition group-hover/btn:text-blue-700" />
              <span className="hidden sm:inline">Chọn lại</span>
            </button>

            <button
              type="button"
              onClick={onDeclareNew}
              title="Khai báo thêm thành tích mới"
              aria-label="Khai báo thêm thành tích mới"
              className="group/btn shadow-3xs inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 hover:text-blue-800 active:scale-95"
            >
              <Plus className="size-3.5 transition group-hover/btn:text-blue-800" />
              <span className="hidden sm:inline">Thêm thành tích</span>
            </button>
          </div>
        )}
      </div>

      {/* Attribute Details */}
      <div className="pt-3">
        {dataFields.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {dataFields.map((field) => (
              <div
                key={field.key}
                className="shadow-3xs rounded-xl border border-slate-200/80 bg-white/90 p-2.5"
              >
                <span className="block text-[11px] font-medium text-slate-500">
                  {cleanColumnLabel(field.label || field.key)}
                  {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                </span>
                <div className="mt-1 text-xs font-semibold text-slate-800">
                  {resolveFieldValue(achievement, field, isFloorField(field), isBelowFloor)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {effectiveScore !== null && effectiveScore !== undefined ? (
              <span
                className={`inline-block rounded-lg px-2.5 py-1 font-semibold ${
                  isBelowFloor
                    ? 'border border-rose-200 bg-rose-100/70 text-rose-800'
                    : 'text-accent border border-blue-200 bg-blue-50'
                }`}
              >
                Điểm: {effectiveScore}
              </span>
            ) : achievement.level ? (
              <span className="text-accent inline-block rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-semibold">
                Mức: {achievement.level}
              </span>
            ) : achievement.textValue ? (
              <span className="inline-block rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-slate-700">
                {achievement.textValue}
              </span>
            ) : null}

            {Object.entries(achievement.attributes || {})
              .filter(([_, v]) => {
                if (v === null || v === undefined || v === '' || v === '—') {
                  return false;
                }
                const lower = String(v).trim().toLowerCase();
                return lower !== 'chưa cập nhật' && lower !== 'null' && lower !== 'undefined';
              })
              .map(([k, v]) => (
                <span
                  key={k}
                  className="shadow-3xs inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
                >
                  <span className="font-medium text-slate-500">
                    {getFieldLabel(k, achievement.achievementType)}:
                  </span>{' '}
                  <span className="font-semibold">
                    {typeof v === 'number'
                      ? Number.isInteger(v)
                        ? v
                        : v.toFixed(2)
                      : Array.isArray(v)
                        ? v.join(', ')
                        : String(v)}
                  </span>
                </span>
              ))}

            {isValidIssuer(achievement.issuer) && (
              <span className="shadow-3xs inline-block rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-600">
                <span className="font-medium text-slate-500">Cấp bởi:</span>{' '}
                <span className="font-semibold text-slate-800">{achievement.issuer}</span>
              </span>
            )}
          </div>
        )}

        {/* Evidence files */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2.5">
          <span className="text-xs font-semibold text-slate-600">Tệp minh chứng:</span>
          {achievement.evidence && achievement.evidence.length > 0 ? (
            achievement.evidence.map((ev) => (
              <div
                key={ev.id || ev.fileId}
                role="button"
                tabIndex={0}
                title={`Xem trước tệp: ${ev.originalName}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onPreviewFile({
                    fileId: ev.fileId,
                    originalName: ev.originalName,
                  });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onPreviewFile({
                      fileId: ev.fileId,
                      originalName: ev.originalName,
                    });
                  }
                }}
                className="group/file shadow-3xs inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/60 active:scale-95 sm:max-w-[260px]"
              >
                <FileText className="text-accent size-3.5 shrink-0" />
                <span className="truncate text-xs" title={ev.originalName}>
                  {ev.originalName}
                </span>
                <span className="group-hover/file:text-accent ml-auto inline-flex size-5 shrink-0 items-center justify-center text-slate-400 transition">
                  {loadingPreviewId === ev.fileId ? (
                    <LoaderCircle className="text-accent size-3 animate-spin" />
                  ) : (
                    <Eye className="size-3" />
                  )}
                </span>
              </div>
            ))
          ) : (
            <span className="text-xs text-slate-400 italic">Không có tệp đính kèm</span>
          )}
        </div>

        {/* Missing Required Fields Alert */}
        {missingRequiredFields.length > 0 && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Thiếu thông tin bắt buộc theo tiêu chí: </span>
              <span>{missingRequiredFields.map((f) => f.label || f.key).join(', ')}. </span>
              <span className="text-amber-800">
                Vui lòng cập nhật bổ sung trong Kho thành tích trước khi nộp đơn.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
