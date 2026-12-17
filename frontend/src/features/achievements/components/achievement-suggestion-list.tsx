'use client';

import {
  AlertCircle,
  Archive,
  Check,
  Eye,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Plus,
} from 'lucide-react';
import React from 'react';

import {
  cleanColumnLabel,
  getFieldLabel,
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
import { notification } from '@/lib/notification';

interface AchievementSuggestionListProps {
  criterion: ActiveCycleCriterion;
  dataFields: AchievementAttributeField[];
  disabled: boolean;
  floorRule: ReturnType<typeof getCriterionFloorRule>;
  hasSelectedAchievement: boolean;
  immutableIds?: string[];
  loadingPreviewId: string | null;
  matchingAchievements: StudentAchievement[];
  onDeclareNew: () => void;
  onPickFromWarehouse?: () => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSelect: (id: string) => void;
  selectedIds: string[];
}

function splitFileName(filename: string): { base: string; ext: string } {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex <= 0) {
    return { base: filename, ext: '' };
  }
  return {
    base: filename.substring(0, dotIndex),
    ext: filename.substring(dotIndex),
  };
}

// Điện thoại: thuộc tính hiển thị dạng dòng chữ "nhãn: giá trị" cho dễ đọc.
// sm+: giữ nguyên dạng chip có viền như trên desktop.
const ATTRIBUTE_CHIP =
  'block min-w-0 max-w-full break-words text-[11px] leading-relaxed text-slate-600 sm:inline-flex sm:flex-wrap sm:items-center sm:gap-1 sm:rounded-lg sm:border sm:border-slate-200/80 sm:bg-slate-50/90 sm:px-2 sm:py-0.5 sm:leading-tight sm:text-slate-700';

export function AchievementSuggestionList({
  criterion,
  dataFields,
  disabled,
  floorRule,
  hasSelectedAchievement,
  immutableIds = [],
  loadingPreviewId,
  matchingAchievements,
  onDeclareNew,
  onPickFromWarehouse,
  onPreviewFile,
  onSelect,
  selectedIds,
}: AchievementSuggestionListProps) {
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

  const handleSelect = (achievement: StudentAchievement) => {
    if (disabled) {
      return;
    }
    if (
      immutableIds.includes(achievement.id) ||
      selectedIds.some((id) => immutableIds.includes(id))
    ) {
      notification.error('Thành tích đã duyệt đạt không thể thay đổi.');
      return;
    }
    const isCurrentlySelected = selectedIds.includes(achievement.id);
    if (!isCurrentlySelected) {
      const floorCheck = isAchievementBelowFloor(achievement, criterion);
      if (floorCheck.isBelow) {
        const effectiveScore =
          achievement.numericValue ?? getAchievementScoreValue(achievement, floorRule?.fieldKey);
        notification.warning(
          `Thành tích "${achievement.title}" có điểm (${effectiveScore ?? 'chưa đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}) của tiêu chí "${criterion.name}". Không thể chọn vào hồ sơ.`,
        );
        return;
      }
    }
    onSelect(achievement.id);
  };

  const selectedAchievements = matchingAchievements.filter((achievement) =>
    selectedIds.includes(achievement.id),
  );
  // Khi tiêu chí đã có thành tích đang chọn (Sẽ nộp / Đã nộp), chỉ hiển thị duy nhất thành tích đang dùng.
  const displayedAchievements =
    hasSelectedAchievement && selectedAchievements.length > 0
      ? selectedAchievements
      : matchingAchievements;

  return (
    <div className="w-full max-w-full min-w-0 space-y-3">
      {/* Suggestions Header toolbar */}
      {!disabled && (
        <div className="flex w-full flex-wrap items-center justify-end gap-2 border-b border-slate-100 pb-2.5">
          {onPickFromWarehouse && (
            <button
              type="button"
              onClick={onPickFromWarehouse}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none active:scale-95"
            >
              <Archive className="size-3.5 text-slate-500" />
              <span>Chọn từ kho</span>
            </button>
          )}
          <button
            type="button"
            onClick={onDeclareNew}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-blue-700 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none active:scale-95 active:bg-blue-800"
          >
            <Plus className="size-3.5" strokeWidth={2.5} />
            <span>Nộp minh chứng mới</span>
          </button>
        </div>
      )}

      {/* Suggestion Cards list */}
      <div className="grid w-full max-w-full min-w-0 grid-cols-1 gap-2.5">
        {displayedAchievements.map((achievement) => {
          const isSelected = selectedIds.includes(achievement.id);
          const floorCheck = isAchievementBelowFloor(achievement, criterion);
          const isBelowFloor = floorCheck.isBelow;
          const isLocked = achievement.locked;
          const isImmutable = immutableIds.includes(achievement.id);
          const canSelect = !disabled && (!isBelowFloor || isSelected) && !isImmutable;

          const effectiveScore =
            achievement.numericValue ?? getAchievementScoreValue(achievement, floorRule?.fieldKey);

          return (
            <div
              key={achievement.id}
              role="checkbox"
              aria-checked={isSelected}
              aria-label={
                isSelected
                  ? `Bỏ chọn minh chứng ${achievement.title}`
                  : `Chọn minh chứng ${achievement.title}`
              }
              tabIndex={canSelect ? 0 : undefined}
              onClick={() => handleSelect(achievement)}
              onKeyDown={(e) => {
                if (canSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handleSelect(achievement);
                }
              }}
              className={`group relative flex w-full max-w-full min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border p-3 transition-all duration-150 sm:p-3.5 ${
                disabled
                  ? 'cursor-default border-slate-200 bg-slate-50/50 text-slate-500'
                  : isBelowFloor && !isSelected
                    ? 'cursor-not-allowed border-rose-200/80 bg-rose-50/20 text-slate-500'
                    : isSelected
                      ? 'border-accent ring-accent/30 cursor-pointer bg-blue-50/40 shadow-xs ring-1'
                      : 'cursor-pointer border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/20 hover:shadow-2xs active:scale-[0.995]'
              }`}
            >
              {/* Header row: Checkbox indicator + Title & Badges */}
              <div className="flex w-full max-w-full min-w-0 items-start gap-2.5">
                <div
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-all ${
                    isSelected
                      ? 'border-accent bg-accent shadow-3xs text-white'
                      : 'border-slate-300 bg-white group-hover:border-blue-400'
                  }`}
                >
                  {isSelected && <Check className="size-3" strokeWidth={3.5} />}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs leading-snug font-bold text-slate-900 sm:text-sm">
                      {cleanAchievementTitle(achievement.title, achievement.numericValue)}
                    </span>
                    {isBelowFloor && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <AlertCircle className="size-2.5 shrink-0" />
                        Không đạt điểm sàn (&lt; {floorCheck.floor})
                      </span>
                    )}
                    {isLocked && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        <LockKeyhole aria-hidden="true" className="size-2.5" />
                        Đang khóa bởi hồ sơ
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-content row: Attributes Badges & Evidence file pills */}
              <div className="w-full max-w-full min-w-0 space-y-2 pl-[30px]">
                {/* Attributes Badges */}
                <div className="flex w-full max-w-full min-w-0 flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-1.5 sm:text-xs">
                  {dataFields.length > 0 ? (
                    dataFields.map((field) => {
                      const val = resolveFieldValue(
                        achievement,
                        field,
                        isFloorField(field),
                        isBelowFloor,
                      );
                      return (
                        <span key={field.key} className={ATTRIBUTE_CHIP}>
                          <span className="font-medium text-slate-500">
                            {cleanColumnLabel(field.label || field.key)}:
                          </span>
                          <span className="font-semibold text-slate-800">{val}</span>
                        </span>
                      );
                    })
                  ) : (
                    <>
                      {effectiveScore !== null && effectiveScore !== undefined ? (
                        <span
                          className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            isBelowFloor
                              ? 'border border-rose-200 bg-rose-100/70 text-rose-800'
                              : 'text-accent border border-blue-200/50 bg-blue-50'
                          }`}
                        >
                          Điểm: {effectiveScore}
                        </span>
                      ) : achievement.level ? (
                        <span className="text-accent inline-block rounded-lg border border-blue-200/50 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold">
                          Mức: {achievement.level}
                        </span>
                      ) : achievement.textValue ? (
                        <span className="inline-block rounded-lg border border-slate-200/50 bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                          {achievement.textValue}
                        </span>
                      ) : null}

                      {Object.entries(achievement.attributes || {})
                        .filter(([_, v]) => {
                          if (v === null || v === undefined || v === '' || v === '—') {
                            return false;
                          }
                          const lower = String(v).trim().toLowerCase();
                          return (
                            lower !== 'chưa cập nhật' && lower !== 'null' && lower !== 'undefined'
                          );
                        })
                        .slice(0, 2)
                        .map(([k, v]) => (
                          <span key={k} className={ATTRIBUTE_CHIP}>
                            <span className="font-medium text-slate-500">
                              {getFieldLabel(k, achievement.achievementType)}:
                            </span>
                            <span className="font-semibold text-slate-800">{String(v)}</span>
                          </span>
                        ))}

                      {isValidIssuer(achievement.issuer) && (
                        <span className={ATTRIBUTE_CHIP}>
                          <span className="font-medium text-slate-500">Cấp bởi:</span>
                          <span className="font-semibold text-slate-800">{achievement.issuer}</span>
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Evidence Files Preview Row */}
                {achievement.evidence && achievement.evidence.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {achievement.evidence.map((ev) => {
                      const { base, ext } = splitFileName(ev.originalName);
                      return (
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
                          className="group/file shadow-3xs inline-flex max-w-[200px] cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 active:scale-95 sm:max-w-[240px]"
                        >
                          <FileText className="text-accent size-3 shrink-0" />
                          <span className="flex max-w-[140px] min-w-0 items-center text-[11px] sm:max-w-[180px]">
                            <span className="truncate">{base}</span>
                            {ext && <span className="shrink-0 text-slate-400">{ext}</span>}
                          </span>
                          <span className="group-hover/file:text-accent ml-auto inline-flex size-4 shrink-0 items-center justify-center text-slate-400 transition">
                            {loadingPreviewId === ev.fileId ? (
                              <LoaderCircle className="text-accent size-2.5 animate-spin" />
                            ) : (
                              <Eye className="size-2.5" />
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
