'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  Info,
  Languages,
  LayoutGrid,
  LoaderCircle,
  LockKeyhole,
  Newspaper,
  Plus,
  TableProperties,
  Trophy,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import {
  createAchievement,
  createSubmittedAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AiAchievementIntakePanel } from '@/features/achievements/components/ai-achievement-intake-panel';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  AchievementAttributeField,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import {
  getAchievementScoreValue,
  getCriterionFloorRule,
  isAchievementBelowFloor,
} from '@/features/achievements/utils/criterion-floor';
import { apiClient } from '@/features/auth/api/auth.api';
import { notification, notifyApiError } from '@/lib/notification';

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

function getCriterionIcon(code: string) {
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

function CriterionIcon({ code, className }: { code: string; className?: string }) {
  const Icon = getCriterionIcon(code);
  return <Icon className={className} />;
}

export function AchievementSelector({
  achievements,
  criterion,
  disabled,
  selectedIds,
  onChange,
  isExpanded: isExpandedProp,
  onToggleExpand,
}: {
  achievements: StudentAchievement[];
  criterion: ActiveCycleCriterion;
  disabled: boolean;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}) {
  const queryClient = useQueryClient();
  const achievementTypesQuery = useQuery(achievementTypesQueryOptions(true));
  const achievementTypes = achievementTypesQuery.data ?? [];

  const [isDeclaring, setIsDeclaring] = useState(false);
  const [declareMode, setDeclareMode] = useState<'MANUAL' | 'AI'>('MANUAL');
  const [viewMode, setViewMode] = useState<'TABLE' | 'GRID'>('TABLE');
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setLoadingPreviewId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId: file.fileId,
        originalName: file.originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const [internalExpanded, setInternalExpanded] = useState(
    isExpandedProp !== undefined ? isExpandedProp : false,
  );

  const isExpanded = isExpandedProp !== undefined ? isExpandedProp : internalExpanded;

  const handleToggleExpand = () => {
    if (onToggleExpand) {
      onToggleExpand();
    } else {
      setInternalExpanded(!internalExpanded);
    }
  };

  const defaultTypeId = criterion.achievementTypeId ?? '';

  const initialManualInput = useMemo(
    () =>
      defaultTypeId
        ? {
            achievementTypeId: defaultTypeId,
            title: '',
            issuer: '',
            issuedDate: new Date().toISOString().slice(0, 10),
            attributes: {},
          }
        : undefined,
    [defaultTypeId],
  );

  const matchingAchievements = useMemo(() => {
    if (disabled) {
      return achievements.filter((ach) => selectedIds.includes(ach.id));
    }
    return achievements.filter(
      (ach) =>
        isAchievementMatchingCriterion(criterion.code, ach, criterion.achievementTypeId) ||
        selectedIds.includes(ach.id),
    );
  }, [achievements, criterion.code, criterion.achievementTypeId, selectedIds, disabled]);

  const selectedAchievements = useMemo(() => {
    return achievements.filter((ach) => selectedIds.includes(ach.id));
  }, [achievements, selectedIds]);

  const isSelected = selectedIds.length > 0;
  const isFulfilled = !criterion.isMandatory || isSelected;
  const floorRule = useMemo(() => getCriterionFloorRule(criterion), [criterion]);

  const toggleSelect = (id: string) => {
    if (disabled) {
      return;
    }
    const ach = achievements.find((item) => item.id === id);
    if (ach && !selectedIds.includes(id)) {
      const check = isAchievementBelowFloor(ach, criterion);
      if (check.isBelow) {
        notification.warning(
          `Thành tích "${ach.title}" có điểm (${check.score ?? 'chưa đạt'}) dưới điểm sàn tối thiểu (${check.floor}) của tiêu chí "${criterion.name}". Không thể chọn vào hồ sơ.`,
        );
        return;
      }
    }
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border shadow-2xs transition-all duration-200 ${
        isSelected
          ? 'border-accent/30 ring-accent/20 bg-white ring-1'
          : criterion.isMandatory
            ? 'border-amber-200/80 bg-white'
            : 'border-slate-200 bg-white'
      }`}
    >
      {/* Clickable Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggleExpand();
          }
        }}
        className={`flex cursor-pointer flex-col gap-3 p-4 transition-colors select-none hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${
          isExpanded ? 'border-b border-slate-100 bg-slate-50/30' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div
            className={`grid size-10 shrink-0 place-items-center rounded-xl font-bold transition ${
              isSelected
                ? 'bg-accent text-white shadow-xs'
                : criterion.isMandatory
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            <CriterionIcon code={criterion.code} className="size-5" />
          </div>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {criterion.name}
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  criterion.isMandatory
                    ? 'border border-rose-200 bg-rose-50 text-rose-700'
                    : 'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {criterion.isMandatory ? '★ Bắt buộc khai báo' : 'Tùy chọn khai báo'}
              </span>
            </div>

            {/* Quick Preview Subtitle */}
            {!isExpanded ? (
              <div className="max-w-lg truncate text-xs text-slate-500">
                {isSelected ? (
                  <span className="flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    Đã khai báo:{' '}
                    {selectedAchievements.map((a) => a.title).join('; ') ||
                      `${selectedIds.length} minh chứng`}
                  </span>
                ) : !criterion.requiresStudentSelection ? (
                  <span className="text-slate-500">
                    Tự động đối soát từ dữ liệu học tập và rèn luyện của trường
                  </span>
                ) : criterion.condition ? (
                  <span>ĐK: {criterion.condition}</span>
                ) : disabled ? (
                  <span className="text-slate-400">
                    {criterion.isMandatory ? 'Chưa khai báo minh chứng' : 'Chưa khai báo'}
                  </span>
                ) : (
                  <span>Nhấn để xem chi tiết và khai báo minh chứng</span>
                )}
              </div>
            ) : (
              <div className="space-y-1 pt-1">
                {criterion.condition && (
                  <p className="text-xs text-slate-600">
                    <strong className="font-semibold text-slate-700">Điều kiện: </strong>
                    {criterion.condition}
                  </p>
                )}
                {criterion.evidence && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Info className="size-3.5 shrink-0 text-slate-400" />
                    <span>Minh chứng yêu cầu: {criterion.evidence}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Status Badge & Chevron */}
        <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
          {!criterion.requiresStudentSelection ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="size-3.5" /> Dữ liệu từ IUH
            </span>
          ) : isSelected ? (
            <span className="bg-accent inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white shadow-xs">
              <Check className="size-3.5" />{' '}
              {disabled
                ? `Đã đính kèm (${selectedIds.length})`
                : `Đã khai báo (${selectedIds.length})`}
            </span>
          ) : disabled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
              {criterion.isMandatory ? 'Chưa khai báo (bắt buộc)' : 'Chưa khai báo'}
            </span>
          ) : criterion.isMandatory ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <AlertCircle className="size-3.5" /> Chưa khai báo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Chưa khai báo
            </span>
          )}

          <div className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700">
            <ChevronDown
              className={`size-5 transition-transform duration-200 ${isExpanded ? 'text-accent rotate-180' : ''}`}
            />
          </div>
        </div>
      </div>

      {/* Body: Matching Achievements (Only visible when expanded) */}
      {isExpanded && (
        <div className="animate-in fade-in p-4 duration-150 sm:p-5">
          {!criterion.requiresStudentSelection ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-800">
              <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
              <span>
                Tiêu chí này được hệ thống tự động đối soát từ kết quả học tập và rèn luyện của
                trường, bạn không cần phải đính kèm minh chứng thủ công.
              </span>
            </div>
          ) : isDeclaring ? (
            /* Inline Declaration Panel directly inside the card */
            <div className="animate-in fade-in zoom-in-[0.99] space-y-3 duration-200">
              {declareMode === 'MANUAL' ? (
                <AchievementForm
                  achievement={null}
                  achievementTypes={achievementTypes}
                  criterion={criterion}
                  directSubmission={true}
                  initialInput={initialManualInput}
                  onCancel={() => setIsDeclaring(false)}
                  onSave={async (input, _id, evidence) => {
                    try {
                      let created: StudentAchievement;
                      if (evidence?.attachmentId) {
                        created = await createSubmittedAchievement({
                          ...input,
                          attachmentId: evidence.attachmentId,
                        });
                      } else {
                        created = await createAchievement(input);
                      }
                      await queryClient.invalidateQueries({
                        queryKey: achievementQueryKeys.mine(),
                      });
                      if (created?.id) {
                        const check = isAchievementBelowFloor(created, criterion);
                        if (!check.isBelow) {
                          onChange([...selectedIds, created.id]);
                          notification.success('Đã khai báo thành tích và tự động chọn vào hồ sơ!');
                        } else {
                          notification.warning(
                            `Đã tạo thành tích nhưng điểm (${check.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${check.floor}) của tiêu chí "${criterion.name}". Không thể tự động chọn vào hồ sơ.`,
                          );
                        }
                      }
                      setIsDeclaring(false);
                    } catch (error) {
                      notifyApiError(error, {
                        fallback: 'Không thể tạo thành tích. Vui lòng thử lại.',
                        id: 'create-achievement-selector-error',
                      });
                      throw error;
                    }
                  }}
                  onUploadAttachment={(file, onProgress) =>
                    uploadAchievementAttachment(file, { onProgress })
                  }
                />
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <AiAchievementIntakePanel
                    achievementTypes={achievementTypes}
                    onClose={() => setIsDeclaring(false)}
                    onManualFallback={() => setDeclareMode('MANUAL')}
                    onAchievementsCreated={async (newAchievements) => {
                      await queryClient.invalidateQueries({
                        queryKey: achievementQueryKeys.mine(),
                      });
                      if (newAchievements?.length) {
                        const newIds = newAchievements.map((a) => a.id);
                        onChange([...selectedIds, ...newIds]);
                      }
                      setIsDeclaring(false);
                      notification.success('Đã nộp thành tích qua AI thành công!');
                    }}
                  />
                </div>
              )}
            </div>
          ) : matchingAchievements.length === 0 ? (
            /* Empty State */
            <div className="space-y-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
              <div className="mx-auto grid size-10 place-items-center rounded-full bg-slate-100 text-slate-400">
                <CriterionIcon code={criterion.code} className="size-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {disabled
                    ? `Không có minh chứng nào được gắn cho tiêu chí "${criterion.name}"`
                    : `Chưa có thành tích phù hợp cho tiêu chí "${criterion.name}"`}
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  {disabled
                    ? criterion.isMandatory
                      ? 'Hồ sơ đã nộp không có minh chứng được đính kèm cho tiêu chí bắt buộc này.'
                      : 'Tiêu chí này là tự chọn và không có minh chứng nào được đính kèm trong hồ sơ đã nộp.'
                    : criterion.isMandatory
                      ? 'Đây là tiêu chí bắt buộc. Hãy khai báo thông tin và tải tệp minh chứng trong Kho thành tích để hoàn thiện hồ sơ.'
                      : 'Tiêu chí này là tự chọn. Bạn có thể bỏ qua nếu không có minh chứng hoặc khai báo thêm để được cộng điểm.'}
                </p>
              </div>
              {!disabled && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDeclareMode('MANUAL');
                      setIsDeclaring(true);
                    }}
                    className="bg-accent hover:bg-accent-strong inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-2xs transition"
                  >
                    <Plus className="size-3.5" /> Khai báo thành tích ngay
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* List of Matching Achievements */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-xs font-semibold text-slate-600">
                  {disabled
                    ? `Minh chứng đã đính kèm trong hồ sơ (${matchingAchievements.length}):`
                    : `Chọn minh chứng phù hợp (${matchingAchievements.length} khả dụng):`}
                </span>
                <div className="flex items-center gap-2">
                  {/* View Mode Toggle */}
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('TABLE')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                        viewMode === 'TABLE'
                          ? 'text-accent bg-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="Hiển thị dạng bảng (Tabular)"
                    >
                      <TableProperties className="size-3.5" />
                      <span>Dạng bảng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('GRID')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
                        viewMode === 'GRID'
                          ? 'text-accent bg-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="Hiển thị dạng thẻ (Grid)"
                    >
                      <LayoutGrid className="size-3.5" />
                      <span>Dạng thẻ</span>
                    </button>
                  </div>

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeclareMode('MANUAL');
                        setIsDeclaring(true);
                      }}
                      className="border-accent/20 bg-accent/5 text-accent hover:bg-accent/10 hover:text-accent-strong inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
                    >
                      <Plus className="size-3.5" /> Khai báo thêm
                    </button>
                  )}
                </div>
              </div>

              {viewMode === 'TABLE' ? (
                /* Tabular Table View */
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                        <th scope="col" className="w-10 px-3 py-2.5 text-center">
                          <span className="sr-only">Chọn</span>
                        </th>
                        <th scope="col" className="min-w-[200px] px-3 py-2.5">
                          Tên thành tích & Phân loại
                        </th>
                        <th scope="col" className="min-w-[120px] px-3 py-2.5">
                          Mức / Điểm
                        </th>
                        <th scope="col" className="min-w-[140px] px-3 py-2.5">
                          Đơn vị cấp & Ngày
                        </th>
                        <th scope="col" className="min-w-[160px] px-3 py-2.5">
                          Tệp minh chứng
                        </th>
                        <th scope="col" className="min-w-[110px] px-3 py-2.5 text-right">
                          Trạng thái
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {matchingAchievements.map((achievement) => {
                        const selected = selectedIds.includes(achievement.id);
                        const missingRequiredFields = selected
                          ? getMissingRequiredFields(criterion.inputSchema, achievement)
                          : [];
                        const floorCheck = isAchievementBelowFloor(achievement, criterion);
                        const isBelowFloor = floorCheck.isBelow;
                        const effectiveScore =
                          achievement.numericValue ??
                          getAchievementScoreValue(achievement, floorRule?.fieldKey);

                        return (
                          <React.Fragment key={achievement.id}>
                            <tr
                              onClick={() => {
                                if (isBelowFloor) {
                                  notification.warning(
                                    `Thành tích "${achievement.title}" có điểm (${effectiveScore ?? 'chưa đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}) của tiêu chí "${criterion.name}". Không thể chọn vào hồ sơ.`,
                                  );
                                  return;
                                }
                                toggleSelect(achievement.id);
                              }}
                              className={`transition-colors ${
                                disabled
                                  ? 'cursor-default bg-slate-50/40'
                                  : isBelowFloor
                                    ? 'cursor-not-allowed bg-rose-50/30 text-slate-500 hover:bg-rose-50/50'
                                    : selected
                                      ? 'bg-accent-soft/70 cursor-pointer font-medium'
                                      : 'cursor-pointer hover:bg-slate-50/70'
                              }`}
                            >
                              {/* Checkbox */}
                              <td
                                className="px-3 py-3 text-center align-top"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  disabled={disabled || isBelowFloor}
                                  checked={selected && !isBelowFloor}
                                  onChange={() => {
                                    if (isBelowFloor) {
                                      return;
                                    }
                                    toggleSelect(achievement.id);
                                  }}
                                  className={`accent-accent size-4 rounded ${
                                    disabled || isBelowFloor
                                      ? 'cursor-not-allowed opacity-40'
                                      : 'cursor-pointer'
                                  }`}
                                />
                              </td>

                              {/* Title & Type */}
                              <td className="px-3 py-3 align-top">
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="leading-snug font-semibold text-slate-900">
                                      {achievement.title}
                                    </span>
                                    {isBelowFloor && (
                                      <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                        <AlertCircle className="size-2.5 shrink-0" />
                                        Không đạt điểm sàn (&lt; {floorCheck.floor})
                                      </span>
                                    )}
                                  </div>
                                  {achievement.achievementType?.name && (
                                    <div className="text-[11px] text-slate-500">
                                      {achievement.achievementType.name}
                                    </div>
                                  )}
                                  {achievement.locked && (
                                    <div className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                      <LockKeyhole aria-hidden="true" className="size-2.5" />
                                      Đang được khóa bởi hồ sơ
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Level / Score / Text value */}
                              <td className="px-3 py-3 align-top">
                                <div className="space-y-1">
                                  {effectiveScore !== null && effectiveScore !== undefined ? (
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 font-semibold ${
                                        isBelowFloor
                                          ? 'border border-rose-200 bg-rose-100/70 text-rose-800'
                                          : 'text-accent bg-blue-50'
                                      }`}
                                    >
                                      Điểm: {effectiveScore}
                                    </span>
                                  ) : achievement.level ? (
                                    <span className="text-accent inline-block rounded bg-blue-50 px-2 py-0.5 font-semibold">
                                      Mức: {achievement.level}
                                    </span>
                                  ) : achievement.textValue ? (
                                    <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                                      {achievement.textValue}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </div>
                              </td>

                              {/* Issuer & Issued Date */}
                              <td className="px-3 py-3 align-top">
                                <div className="space-y-1 text-slate-600">
                                  {achievement.issuer ? (
                                    <div className="line-clamp-2">{achievement.issuer}</div>
                                  ) : (
                                    <div className="text-slate-400">—</div>
                                  )}
                                  {achievement.issuedDate && (
                                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                                      <Calendar className="size-3 shrink-0" />
                                      {new Date(achievement.issuedDate).toLocaleDateString('vi-VN')}
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Evidence Files & Preview */}
                              <td className="px-3 py-3 align-top">
                                {achievement.evidence && achievement.evidence.length > 0 ? (
                                  <div className="flex flex-col gap-1.5">
                                    {achievement.evidence.map((ev) => (
                                      <div
                                        key={ev.id || ev.fileId}
                                        className="group/file hover:border-accent inline-flex max-w-[220px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-slate-700 hover:bg-blue-50/40"
                                      >
                                        <FileText className="text-accent size-3.5 shrink-0" />
                                        <span
                                          className="truncate text-[11px]"
                                          title={ev.originalName}
                                        >
                                          {ev.originalName}
                                        </span>
                                        <button
                                          type="button"
                                          title="Xem trước tệp"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void handlePreviewFile({
                                              fileId: ev.fileId,
                                              originalName: ev.originalName,
                                            });
                                          }}
                                          disabled={loadingPreviewId === ev.fileId}
                                          className="hover:bg-accent/10 hover:text-accent ml-auto inline-flex size-5 shrink-0 items-center justify-center rounded text-slate-400"
                                        >
                                          {loadingPreviewId === ev.fileId ? (
                                            <LoaderCircle className="text-accent size-3 animate-spin" />
                                          ) : (
                                            <Eye className="size-3" />
                                          )}
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 italic">Không có tệp</span>
                                )}
                              </td>

                              {/* Status */}
                              <td className="px-3 py-3 text-right align-top">
                                {achievement.status === 'APPROVED' && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                    <Check className="size-3" /> Đã duyệt
                                  </span>
                                )}
                                {achievement.status === 'PENDING' && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                                    Chờ duyệt
                                  </span>
                                )}
                                {achievement.status === 'REJECTED' && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                    Từ chối
                                  </span>
                                )}
                                {achievement.status === 'NEEDS_SUPPLEMENT' && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                                    Bổ sung
                                  </span>
                                )}
                                {achievement.status === 'DRAFT' && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                    Bản nháp
                                  </span>
                                )}
                              </td>
                            </tr>

                            {/* Missing required fields alert sub-row */}
                            {selected && missingRequiredFields.length > 0 && (
                              <tr className="bg-amber-50/70">
                                <td colSpan={6} className="px-4 py-2">
                                  <div className="flex items-start gap-2 text-xs text-amber-900">
                                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                                    <div>
                                      <span className="font-semibold">
                                        Thiếu thông tin bắt buộc theo tiêu chí:{' '}
                                      </span>
                                      <span>
                                        {missingRequiredFields
                                          .map((f) => f.label || f.key)
                                          .join(', ')}
                                        .{' '}
                                      </span>
                                      <span className="text-[11px] text-amber-800">
                                        Vui lòng cập nhật bổ sung trong Kho thành tích trước khi nộp
                                        đơn.
                                      </span>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Card Grid View (Fallback) */
                <div className="grid gap-3 sm:grid-cols-2">
                  {matchingAchievements.map((achievement) => {
                    const selected = selectedIds.includes(achievement.id);
                    const missingRequiredFields = selected
                      ? getMissingRequiredFields(criterion.inputSchema, achievement)
                      : [];
                    const floorCheck = isAchievementBelowFloor(achievement, criterion);
                    const isBelowFloor = floorCheck.isBelow;
                    const effectiveScore =
                      achievement.numericValue ??
                      getAchievementScoreValue(achievement, floorRule?.fieldKey);

                    return (
                      <div
                        key={achievement.id}
                        onClick={() => {
                          if (isBelowFloor) {
                            notification.warning(
                              `Thành tích "${achievement.title}" có điểm (${effectiveScore ?? 'chưa đạt'}) dưới điểm sàn tối thiểu (${floorCheck.floor}) của tiêu chí "${criterion.name}". Không thể chọn vào hồ sơ.`,
                            );
                            return;
                          }
                          toggleSelect(achievement.id);
                        }}
                        className={`group relative flex items-start gap-3 rounded-xl border p-4 transition-all ${
                          disabled
                            ? 'border-accent/30 bg-bg cursor-default'
                            : isBelowFloor
                              ? 'cursor-not-allowed border-rose-200 bg-rose-50/20 text-slate-500 hover:bg-rose-50/30'
                              : selected
                                ? 'border-accent bg-accent-soft/80 ring-accent cursor-pointer shadow-xs ring-1'
                                : 'hover:border-accent/40 cursor-pointer border-slate-200 bg-white hover:bg-slate-50/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={disabled || isBelowFloor}
                          checked={selected && !isBelowFloor}
                          onChange={() => {
                            if (isBelowFloor) {
                              return;
                            }
                            toggleSelect(achievement.id);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className={`accent-accent mt-1 size-4 rounded ${
                            disabled || isBelowFloor
                              ? 'cursor-not-allowed opacity-40'
                              : 'cursor-pointer'
                          }`}
                        />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <span className="line-clamp-1 text-sm font-semibold text-slate-900">
                                {achievement.title}
                              </span>
                              {isBelowFloor && (
                                <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                  <AlertCircle className="size-2.5 shrink-0" />
                                  Không đạt điểm sàn (&lt; {floorCheck.floor})
                                </span>
                              )}
                            </div>
                            {achievement.status === 'APPROVED' && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                <Check className="size-2.5" /> Đã duyệt
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                            {effectiveScore !== null && effectiveScore !== undefined ? (
                              <span
                                className={`rounded px-2 py-0.5 font-semibold ${
                                  isBelowFloor
                                    ? 'border border-rose-200 bg-rose-100/70 text-rose-800'
                                    : 'text-accent bg-blue-50'
                                }`}
                              >
                                Điểm: {effectiveScore}
                              </span>
                            ) : achievement.level ? (
                              <span className="text-accent rounded bg-blue-50 px-2 py-0.5 font-semibold">
                                Mức: {achievement.level}
                              </span>
                            ) : achievement.textValue ? (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                                {achievement.textValue}
                              </span>
                            ) : null}
                            {achievement.issuer && (
                              <span className="max-w-[160px] truncate text-slate-500">
                                Cấp bởi: {achievement.issuer}
                              </span>
                            )}
                          </div>

                          {/* Evidence Files info & preview */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
                            {achievement.evidence.length > 0 ? (
                              achievement.evidence.map((ev) => (
                                <span
                                  key={ev.id || ev.fileId}
                                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  <FileCheck2 className="text-accent size-3" />
                                  <span className="max-w-[120px] truncate">{ev.originalName}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handlePreviewFile({
                                        fileId: ev.fileId,
                                        originalName: ev.originalName,
                                      });
                                    }}
                                    disabled={loadingPreviewId === ev.fileId}
                                    className="hover:text-accent text-slate-400"
                                  >
                                    {loadingPreviewId === ev.fileId ? (
                                      <LoaderCircle className="text-accent size-2.5 animate-spin" />
                                    ) : (
                                      <Eye className="size-2.5" />
                                    )}
                                  </button>
                                </span>
                              ))
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                                Không có tệp
                              </span>
                            )}
                            {achievement.issuedDate && (
                              <span className="flex items-center gap-1 text-[11px] text-slate-400">
                                <Calendar className="size-3" />
                                {new Date(achievement.issuedDate).toLocaleDateString('vi-VN')}
                              </span>
                            )}
                          </div>

                          {achievement.locked && (
                            <div className="mt-1 flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              <LockKeyhole aria-hidden="true" className="size-3" />
                              Đang được khóa bởi hồ sơ
                            </div>
                          )}

                          {selected && missingRequiredFields.length > 0 && (
                            <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
                              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold">
                                  Thiếu thông tin bắt buộc theo tiêu chí:{' '}
                                </span>
                                <span>
                                  {missingRequiredFields.map((f) => f.label || f.key).join(', ')}
                                  .{' '}
                                </span>
                                <p className="mt-0.5 text-[11px] text-amber-800">
                                  Vui lòng cập nhật bổ sung trong Kho thành tích trước khi nộp đơn.
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* File Preview Modal */}
      <FilePreviewModal file={previewFile} onClose={closePreview} />
    </div>
  );
}
