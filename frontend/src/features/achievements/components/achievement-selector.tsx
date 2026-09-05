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
  FileCheck2,
  FileText,
  GraduationCap,
  Info,
  Languages,
  LockKeyhole,
  Newspaper,
  Plus,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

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
import { notification, notifyApiError } from '@/lib/notification';

export const CRITERION_TYPE_MAPPING: Record<string, string[]> = {
  COMPETITION_AWARD: ['COMPETITION_AWARD', 'ACADEMIC_AWARD'],
  CONDUCT_SCORE: ['CONDUCT_SCORE'],
  CREDIT_REGULATION: ['CREDIT_REGULATION', 'ACADEMIC_TRANSCRIPT'],
  EXTRACURRICULAR_ACTIVITY: ['EXTRACURRICULAR_ACTIVITY'],
  FOREIGN_LANGUAGE_CERTIFICATE: [
    'FOREIGN_LANGUAGE_CERTIFICATE',
    'LANGUAGE_CERTIFICATE',
    'CERTIFICATE',
  ],
  GPA: ['GPA', 'ACADEMIC_TRANSCRIPT'],
  PROFESSIONAL_TRAINING: ['PROFESSIONAL_TRAINING'],
  SCIENTIFIC_PUBLICATION: ['SCIENTIFIC_PUBLICATION', 'RESEARCH_PUBLICATION'],
};

export function isAchievementMatchingCriterion(
  criterionCode: string,
  achievement: StudentAchievement,
  achievementTypeId?: string | null,
): boolean {
  if (
    achievementTypeId &&
    (achievement.achievementType?.id === achievementTypeId ||
      (achievement as { achievementTypeId?: string }).achievementTypeId === achievementTypeId)
  ) {
    return true;
  }
  const normCrit = (criterionCode || '').trim().toUpperCase();
  const typeCode = (achievement.achievementType?.code || '').trim().toUpperCase();
  const typeName = (achievement.achievementType?.name || '').toLowerCase();
  const title = (achievement.title || '').toLowerCase();

  // 1. GPA Criterion
  if (normCrit === 'GPA') {
    if (
      typeCode === 'GPA' ||
      typeCode === 'ACADEMIC_TRANSCRIPT' ||
      typeCode === 'CREDIT_REGULATION'
    ) {
      return true;
    }
    if (
      title.includes('gpa') ||
      title.includes('học tập') ||
      title.includes('bảng điểm') ||
      title.includes('tín chỉ')
    ) {
      return true;
    }
    if (
      typeName.includes('học tập') ||
      typeName.includes('bảng điểm') ||
      typeName.includes('gpa')
    ) {
      return true;
    }
    return false;
  }

  // 2. Credit Regulation Criterion (Quy định về tín chỉ)
  if (normCrit === 'CREDIT_REGULATION') {
    if (
      typeCode === 'CREDIT_REGULATION' ||
      typeCode === 'ACADEMIC_TRANSCRIPT' ||
      typeCode === 'GPA'
    ) {
      return true;
    }
    if (
      title.includes('tín chỉ') ||
      title.includes('credit') ||
      title.includes('bảng điểm') ||
      title.includes('học tập') ||
      title.includes('gpa')
    ) {
      return true;
    }
    if (
      typeName.includes('tín chỉ') ||
      typeName.includes('bảng điểm') ||
      typeName.includes('học tập')
    ) {
      return true;
    }
    const attrs = achievement.attributes || {};
    const hasCreditAttr = Object.keys(attrs).some((k) =>
      /credit|tinchi|monhoc|hocphan|gpa|score/i.test(k),
    );
    if (hasCreditAttr) {
      return true;
    }
    return false;
  }

  // 3. Conduct Score (Điểm rèn luyện)
  if (normCrit === 'CONDUCT_SCORE') {
    if (typeCode === 'CONDUCT_SCORE') {
      return true;
    }
    if (title.includes('rèn luyện') || title.includes('đrl') || title.includes('drl')) {
      return true;
    }
    if (typeName.includes('rèn luyện') || typeName.includes('đrl')) {
      return true;
    }
    return false;
  }

  // 4. Foreign Language Certificate (Chứng chỉ ngoại ngữ)
  if (normCrit === 'FOREIGN_LANGUAGE_CERTIFICATE') {
    if (
      typeCode === 'FOREIGN_LANGUAGE_CERTIFICATE' ||
      typeCode === 'LANGUAGE_CERTIFICATE' ||
      typeCode === 'CERTIFICATE'
    ) {
      return true;
    }
    const langKeywords = [
      'ngoại ngữ',
      'tiếng anh',
      'ielts',
      'toeic',
      'toefl',
      'vstep',
      'cambridge',
      'hsk',
      'jlpt',
      'topik',
      'chứng chỉ',
    ];
    if (langKeywords.some((k) => title.includes(k) || typeName.includes(k))) {
      return true;
    }
    return false;
  }

  // 5. Scientific Publication (Bài báo khoa học)
  if (normCrit === 'SCIENTIFIC_PUBLICATION') {
    if (typeCode === 'SCIENTIFIC_PUBLICATION' || typeCode === 'RESEARCH_PUBLICATION') {
      return true;
    }
    const pubKeywords = [
      'bài báo',
      'nghiên cứu',
      'khoa học',
      'scopus',
      'isi',
      'tạp chí',
      'hội thảo',
    ];
    if (pubKeywords.some((k) => title.includes(k) || typeName.includes(k))) {
      return true;
    }
    return false;
  }

  // 6. Competition Award (Giải thưởng cuộc thi)
  if (normCrit === 'COMPETITION_AWARD') {
    if (typeCode === 'COMPETITION_AWARD' || typeCode === 'ACADEMIC_AWARD') {
      return true;
    }
    const awardKeywords = [
      'giải thưởng',
      'cuộc thi',
      'olympic',
      'huy chương',
      'giải nhất',
      'giải nhì',
      'giải ba',
      'khen thưởng',
    ];
    if (awardKeywords.some((k) => title.includes(k) || typeName.includes(k))) {
      return true;
    }
    return false;
  }

  // 7. Professional Training (Bồi dưỡng chuyên môn)
  if (normCrit === 'PROFESSIONAL_TRAINING') {
    if (typeCode === 'PROFESSIONAL_TRAINING') {
      return true;
    }
    const trainKeywords = ['bồi dưỡng', 'đào tạo', 'chuyên môn', 'tập huấn', 'khóa học'];
    if (trainKeywords.some((k) => title.includes(k) || typeName.includes(k))) {
      return true;
    }
    return false;
  }

  // 8. Extracurricular Activity (Hoạt động ngoại khóa)
  if (normCrit === 'EXTRACURRICULAR_ACTIVITY') {
    if (typeCode === 'EXTRACURRICULAR_ACTIVITY') {
      return true;
    }
    const actKeywords = [
      'ngoại khóa',
      'tình nguyện',
      'mùa hè xanh',
      'hiến máu',
      'đoàn',
      'hội',
      'hoạt động',
    ];
    if (actKeywords.some((k) => title.includes(k) || typeName.includes(k))) {
      return true;
    }
    return false;
  }

  return normCrit === typeCode;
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

  const defaultTypeId = useMemo(() => {
    if (criterion.achievementTypeId) {
      return criterion.achievementTypeId;
    }
    if (!achievementTypes.length) {
      return '';
    }
    const normCrit = (criterion.code || '').trim().toUpperCase();

    if (normCrit === 'GPA' || normCrit === 'CREDIT_REGULATION') {
      const transcript = achievementTypes.find((t) => t.code === 'ACADEMIC_TRANSCRIPT');
      if (transcript) {
        return transcript.id;
      }
    }
    if (normCrit === 'FOREIGN_LANGUAGE_CERTIFICATE') {
      const lang = achievementTypes.find(
        (t) => t.code === 'FOREIGN_LANGUAGE_CERTIFICATE' || t.code === 'LANGUAGE_CERTIFICATE',
      );
      if (lang) {
        return lang.id;
      }
    }
    if (normCrit === 'SCIENTIFIC_PUBLICATION') {
      const pub = achievementTypes.find((t) => t.code === 'SCIENTIFIC_PUBLICATION');
      if (pub) {
        return pub.id;
      }
    }
    if (normCrit === 'COMPETITION_AWARD') {
      const comp = achievementTypes.find((t) => t.code === 'COMPETITION_AWARD');
      if (comp) {
        return comp.id;
      }
    }
    if (normCrit === 'PROFESSIONAL_TRAINING') {
      const train = achievementTypes.find((t) => t.code === 'PROFESSIONAL_TRAINING');
      if (train) {
        return train.id;
      }
    }
    if (normCrit === 'CONDUCT_SCORE') {
      const conduct = achievementTypes.find((t) => t.code === 'CONDUCT_SCORE');
      if (conduct) {
        return conduct.id;
      }
    }
    if (normCrit === 'EXTRACURRICULAR_ACTIVITY') {
      const act = achievementTypes.find((t) => t.code === 'EXTRACURRICULAR_ACTIVITY');
      if (act) {
        return act.id;
      }
    }

    const exact = achievementTypes.find((t) => t.code.toUpperCase() === normCrit);
    if (exact) {
      return exact.id;
    }

    return achievementTypes[0]?.id || '';
  }, [criterion.code, achievementTypes]);
    return '';
  }, [criterion.code, criterion.achievementTypeId, achievementTypes]);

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
      (ach) => isAchievementMatchingCriterion(criterion.code, ach) || selectedIds.includes(ach.id),
      (ach) =>
        isAchievementMatchingCriterion(criterion.code, ach, criterion.achievementTypeId) ||
        selectedIds.includes(ach.id),
    );
  }, [achievements, criterion.code, selectedIds, disabled]);
  }, [achievements, criterion.code, criterion.achievementTypeId, selectedIds, disabled]);

  const selectedAchievements = useMemo(() => {
    return achievements.filter((ach) => selectedIds.includes(ach.id));
  }, [achievements, selectedIds]);

  const isSelected = selectedIds.length > 0;
  const isFulfilled = !criterion.isMandatory || isSelected;
  const CriterionIcon = getCriterionIcon(criterion.code);

  const toggleSelect = (id: string) => {
    if (disabled) {
      return;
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
          ? 'border-[#002b6b]/30 bg-white ring-1 ring-[#002b6b]/20'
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
                ? 'bg-[#002b6b] text-white shadow-xs'
                : criterion.isMandatory
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            <CriterionIcon className="size-5" />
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
                {criterion.isMandatory ? '★ Bắt buộc' : 'Tự chọn'}
              </span>
            </div>

            {/* Quick Preview Subtitle */}
            {!isExpanded ? (
              <div className="max-w-lg truncate text-xs text-slate-500">
                {isSelected ? (
                  <span className="flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    Đã chọn:{' '}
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
                    {criterion.isMandatory
                      ? 'Chưa đính kèm minh chứng'
                      : 'Không có minh chứng đính kèm'}
                  </span>
                ) : (
                  <span>Nhấn để xem chi tiết và chọn minh chứng</span>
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#002b6b] px-3 py-1 text-xs font-semibold text-white shadow-xs">
              <Check className="size-3.5" />{' '}
              {disabled ? `Đã đính kèm (${selectedIds.length})` : `Đã chọn (${selectedIds.length})`}
            </span>
          ) : disabled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
              {criterion.isMandatory ? 'Thiếu minh chứng' : 'Không có minh chứng'}
            </span>
          ) : criterion.isMandatory ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <AlertCircle className="size-3.5" /> Chưa chọn
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Chưa chọn
            </span>
          )}

          <div className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700">
            <ChevronDown
              className={`size-5 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-[#002b6b]' : ''}`}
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
          ) : matchingAchievements.length === 0 ? (
            /* Empty State */
            <div className="space-y-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
              <div className="mx-auto grid size-10 place-items-center rounded-full bg-slate-100 text-slate-400">
                <CriterionIcon className="size-5" />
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
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#1a428a]"
                  >
                    <Plus className="size-3.5" /> Khai báo thành tích ngay
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* List of Matching Achievements */
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {disabled
                    ? `Minh chứng đã đính kèm trong hồ sơ (${matchingAchievements.length}):`
                    : 'Chọn minh chứng của bạn để đối chiếu cho tiêu chí này:'}
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeclareMode('MANUAL');
                      setIsDeclaring(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#002b6b] hover:text-[#1a428a] hover:underline"
                  >
                    <Plus className="size-3.5" /> Khai báo thêm thành tích
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {matchingAchievements.map((achievement) => {
                  const selected = selectedIds.includes(achievement.id);
                  const missingRequiredFields = selected
                    ? getMissingRequiredFields(criterion.inputSchema, achievement)
                    : [];
                  return (
                    <div
                      key={achievement.id}
                      onClick={() => toggleSelect(achievement.id)}
                      className={`group relative flex items-start gap-3 rounded-xl border p-4 transition-all ${
                        disabled
                          ? 'cursor-default border-[#002b6b]/30 bg-[#f8faff]'
                          : selected
                            ? 'cursor-pointer border-[#002b6b] bg-[#f0f4ff]/80 shadow-xs ring-1 ring-[#002b6b]'
                            : 'cursor-pointer border-slate-200 bg-white hover:border-[#002b6b]/40 hover:bg-slate-50/70'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={selected}
                        onChange={() => toggleSelect(achievement.id)}
                        onClick={(e) => e.stopPropagation()}
                        className={`mt-1 size-4 rounded accent-[#002b6b] ${
                          disabled ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      />

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-sm font-semibold text-slate-900">
                            {achievement.title}
                          </span>
                          {achievement.status === 'APPROVED' && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              <Check className="size-2.5" /> Đã duyệt
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                          {achievement.level && (
                            <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-[#002b6b]">
                              Mức: {achievement.level}
                            </span>
                          )}
                          {achievement.numericValue !== null &&
                            achievement.numericValue !== undefined && (
                              <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-[#002b6b]">
                                Điểm: {achievement.numericValue}
                              </span>
                            )}
                          {achievement.textValue && !achievement.level && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                              {achievement.textValue}
                            </span>
                          )}
                          {achievement.issuer && (
                            <span className="max-w-[160px] truncate text-slate-500">
                              Cấp bởi: {achievement.issuer}
                            </span>
                          )}
                        </div>

                        {/* Evidence Files info */}
                        <div className="flex items-center gap-2 pt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            <FileCheck2 className="size-3 text-[#002b6b]" />
                            {achievement.evidence.length > 0
                              ? `${achievement.evidence.length} tệp minh chứng`
                              : 'Không có tệp'}
                          </span>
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
                              <span className="font-semibold">Thiếu thông tin bắt buộc theo tiêu chí: </span>
                              <span>{missingRequiredFields.map((f) => f.label || f.key).join(', ')}. </span>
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
            </div>
          )}
        </div>
      )}

      {/* In-Place Declaration Modal */}
      {isDeclaring && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs duration-200 sm:p-6">
          <div className="animate-in zoom-in-95 relative my-auto flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-[#e9efff] text-[#002b6b]">
                  <CriterionIcon className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Khai báo minh chứng: {criterion.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Khai báo thông tin và đính kèm tệp minh chứng để hoàn thiện hồ sơ xét tuyển.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDeclaring(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Mode Switch Tabs */}
            <div className="flex gap-2 border-b border-slate-200 bg-white px-6 pt-3">
              <button
                type="button"
                onClick={() => setDeclareMode('MANUAL')}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition ${
                  declareMode === 'MANUAL'
                    ? 'border-[#002b6b] text-[#002b6b]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="size-4" /> Nhập thông tin & Tải file
              </button>
              <button
                type="button"
                onClick={() => setDeclareMode('AI')}
                className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition ${
                  declareMode === 'AI'
                    ? 'border-[#002b6b] text-[#002b6b]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Sparkles className="size-4 text-amber-500" /> AI hỗ trợ đọc từ minh chứng ✨
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto bg-[#f8fafc] p-6">
              {declareMode === 'MANUAL' ? (
                <AchievementForm
                  achievement={null}
                  achievementTypes={achievementTypes}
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
                        onChange([...selectedIds, created.id]);
                      }
                      setIsDeclaring(false);
                      notification.success('Đã khai báo thành tích và tự động chọn vào hồ sơ!');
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
                <AiAchievementIntakePanel
                  achievementTypes={achievementTypes}
                  onClose={() => setIsDeclaring(false)}
                  onManualFallback={() => setDeclareMode('MANUAL')}
                  onAchievementsCreated={async (newAchievements) => {
                    await queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
                    if (newAchievements?.length) {
                      const newIds = newAchievements.map((a) => a.id);
                      onChange([...selectedIds, ...newIds]);
                    }
                    setIsDeclaring(false);
                    notification.success('Đã nộp thành tích qua AI thành công!');
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
