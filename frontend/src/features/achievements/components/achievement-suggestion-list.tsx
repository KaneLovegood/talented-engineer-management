'use client';

import {
  AlertCircle,
  Check,
  Eye,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Plus,
  Undo2,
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
  onCancelRechoose?: () => void;
  onDeclareNew: () => void;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
  onSelect: (id: string) => void;
  selectedIds: string[];
}

export function AchievementSuggestionList({
  criterion,
  dataFields,
  disabled,
  floorRule,
  hasSelectedAchievement,
  immutableIds = [],
  loadingPreviewId,
  matchingAchievements,
  onCancelRechoose,
  onDeclareNew,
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
    const floorCheck = isAchievementBelowFloor(achievement, criterion);
    if (floorCheck.isBelow) {
      const effectiveScore =
        achievement.numericValue ?? getAchievementScoreValue(achievement, floorRule?.fieldKey);
      notification.warning(
        `Thành tích "${achievement.title}" có điểm (${effectiveScore ?? 'chưa đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}) của tiêu chí "${criterion.name}". Không thể chọn vào hồ sơ.`,
      );
      return;
    }
    onSelect(achievement.id);
  };

  return (
    <div className="space-y-3">
      {/* Suggestions Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">
            {`Gợi ý minh chứng phù hợp (${matchingAchievements.length} khả dụng):`}
          </span>
          {hasSelectedAchievement && onCancelRechoose && (
            <button
              type="button"
              onClick={onCancelRechoose}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <Undo2 className="size-3" /> Hủy chọn lại
            </button>
          )}
        </div>

        {!disabled && (
          <button
            type="button"
            onClick={onDeclareNew}
            className="border-accent/20 bg-accent/5 text-accent hover:bg-accent/15 hover:text-accent-strong shadow-3xs inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
          >
            <Plus className="size-3.5" /> Khai báo thêm
          </button>
        )}
      </div>

      {/* Suggestion Cards list */}
      <div className="grid gap-2.5">
        {matchingAchievements.map((achievement) => {
          const isSelected = selectedIds.includes(achievement.id);
          const floorCheck = isAchievementBelowFloor(achievement, criterion);
          const isBelowFloor = floorCheck.isBelow;
          const isLocked = achievement.locked;
          const isImmutable = immutableIds.includes(achievement.id);
          const canSelect = !disabled && !isBelowFloor && !isImmutable;

          const effectiveScore =
            achievement.numericValue ?? getAchievementScoreValue(achievement, floorRule?.fieldKey);

          return (
            <div
              key={achievement.id}
              role="button"
              tabIndex={canSelect ? 0 : undefined}
              onClick={() => handleSelect(achievement)}
              onKeyDown={(e) => {
                if (canSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handleSelect(achievement);
                }
              }}
              className={`flex flex-col gap-3 rounded-xl border p-3.5 transition-all sm:flex-row sm:items-center sm:justify-between ${
                disabled
                  ? 'cursor-default bg-slate-50/40 text-slate-500'
                  : isBelowFloor
                    ? 'cursor-not-allowed border-rose-200 bg-rose-50/20 text-slate-500'
                    : isSelected
                      ? 'border-accent bg-accent-soft/70 ring-accent/30 cursor-pointer shadow-xs ring-1'
                      : 'cursor-pointer border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/30 hover:shadow-2xs'
              }`}
            >
              {/* Left Column: Radio indicator + Details */}
              <div className="flex min-w-0 items-start gap-3">
                <div
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                    isSelected ? 'border-accent bg-accent text-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="size-3" strokeWidth={3.5} />}
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 sm:text-sm">
                      {cleanAchievementTitle(achievement.title, achievement.numericValue)}
                    </span>
                    {isBelowFloor && (
                      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <AlertCircle className="size-2.5 shrink-0" />
                        Không đạt điểm sàn (&lt; {floorCheck.floor})
                      </span>
                    )}
                    {isLocked && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        <LockKeyhole aria-hidden="true" className="size-2.5" />
                        Đang được khóa bởi hồ sơ
                      </span>
                    )}
                  </div>

                  {/* Attributes Badges / Preview */}
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {dataFields.length > 0 ? (
                      dataFields.map((field) => {
                        const val = resolveFieldValue(
                          achievement,
                          field,
                          isFloorField(field),
                          isBelowFloor,
                        );
                        return (
                          <span
                            key={field.key}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            <span className="font-medium text-slate-500">
                              {cleanColumnLabel(field.label || field.key)}:
                            </span>
                            <span className="font-semibold">{val}</span>
                          </span>
                        );
                      })
                    ) : (
                      <>
                        {effectiveScore !== null && effectiveScore !== undefined ? (
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                              isBelowFloor
                                ? 'border border-rose-200 bg-rose-100/70 text-rose-800'
                                : 'text-accent bg-blue-50'
                            }`}
                          >
                            Điểm: {effectiveScore}
                          </span>
                        ) : achievement.level ? (
                          <span className="text-accent inline-block rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold">
                            Mức: {achievement.level}
                          </span>
                        ) : achievement.textValue ? (
                          <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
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
                            <span
                              key={k}
                              className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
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
                          <span className="text-[11px] text-slate-500">
                            Cấp bởi: {achievement.issuer}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {/* Evidence Files pill */}
                  {achievement.evidence && achievement.evidence.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {achievement.evidence.map((ev) => (
                        <div
                          key={ev.id || ev.fileId}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex max-w-[200px] items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                        >
                          <FileText className="text-accent size-3 shrink-0" />
                          <span className="truncate" title={ev.originalName}>
                            {ev.originalName}
                          </span>
                          <button
                            type="button"
                            title="Xem trước tệp"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewFile({
                                fileId: ev.fileId,
                                originalName: ev.originalName,
                              });
                            }}
                            disabled={loadingPreviewId === ev.fileId}
                            className="hover:text-accent ml-0.5 text-slate-400"
                          >
                            {loadingPreviewId === ev.fileId ? (
                              <LoaderCircle className="text-accent size-2.5 animate-spin" />
                            ) : (
                              <Eye className="size-2.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Select button */}
              <div className="flex shrink-0 items-center justify-end sm:self-center">
                <button
                  type="button"
                  disabled={!canSelect}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect(achievement);
                  }}
                  className={`shadow-3xs inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : canSelect
                        ? 'bg-accent hover:bg-accent-strong cursor-pointer text-white'
                        : 'cursor-not-allowed bg-slate-100 text-slate-400'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="size-3.5" strokeWidth={3} /> Đã chọn
                    </>
                  ) : (
                    'Chọn'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
