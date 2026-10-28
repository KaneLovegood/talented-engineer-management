'use client';

import { AlertCircle, Check, CheckCircle2, ChevronDown, Info, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import {
  CriterionIcon,
  type CriterionSupplementInfo,
  getAchievementAttributeSummary,
  isAchievementMatchingCriterion,
} from '@/features/achievements/components/achievement-selector-helpers';
import { AchievementSuggestionList } from '@/features/achievements/components/achievement-suggestion-list';
import { CriterionEmptyState } from '@/features/achievements/components/criterion-empty-state';
import { CriterionStatusBadge } from '@/features/achievements/components/criterion-status-badge';
import { APPROVED_DECLARATION_MESSAGE } from '@/features/achievements/lib/criterion-declaration-limit';
import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import {
  getCriterionFloorRule,
  isAchievementBelowFloor,
} from '@/features/achievements/utils/criterion-floor';
import { apiClient } from '@/features/auth/api/auth.api';
import { openOfficialCriterionForm } from '@/features/scoring/utils/criterion-preview';
import { notification } from '@/lib/notification';

export {
  CriterionIcon,
  type CriterionSupplementInfo,
  getAchievementAttributeSummary,
  getMissingRequiredFields,
  isAchievementMatchingCriterion,
} from '@/features/achievements/components/achievement-selector-helpers';

export function AchievementSelector({
  achievements,
  criterion,
  cycleId,
  disabled,
  immutableIds = [],
  selectedIds,
  onChange,
  isExpanded: isExpandedProp,
  onToggleExpand,
  supplement,
}: {
  achievements: StudentAchievement[];
  criterion: ActiveCycleCriterion;
  cycleId: string;
  disabled: boolean;
  immutableIds?: string[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  /**
   * Thông tin bổ sung do giảng viên yêu cầu. Khi có, header hiện nhãn
   * "Cần bổ sung", trỏ/chạm vào nhãn sẽ hiện nhận xét của giảng viên.
   */
  supplement?: CriterionSupplementInfo | null;
}) {
  const router = useRouter();
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  // Reuse the criterion form in this tab and return to the current application.
  const openDeclarePage = () => {
    if (selectedIds.some((id) => immutableIds.includes(id))) {
      notification.error(APPROVED_DECLARATION_MESSAGE);
      return;
    }
    openOfficialCriterionForm({
      criterion,
      cycleId,
      returnHref: `${window.location.pathname}${window.location.search}`,
      navigate: (href) => router.push(href),
    });
  };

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
    if (isApproved) {
      return;
    }
    if (onToggleExpand) {
      onToggleExpand();
    } else {
      setInternalExpanded(!internalExpanded);
    }
  };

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

  // Id đã chọn nhưng không còn trong danh sách (xóa / lệch snapshot) phải bị
  // coi như chưa chọn: tránh badge ma "Đã khai báo (1)" trong khi không có
  // dòng nào được tick.
  const validSelectedIds = useMemo(() => {
    if (achievements.length === 0) {
      return selectedIds;
    }
    const knownIds = new Set(achievements.map((ach) => ach.id));
    return selectedIds.filter((id) => knownIds.has(id));
  }, [achievements, selectedIds]);

  const isSelected = validSelectedIds.length > 0;
  // Tiêu chí đã duyệt đạt: khóa mở rộng + nộp lại để tránh lỗi.
  const isApproved = selectedIds.some((id) => immutableIds.includes(id));
  const floorRule = useMemo(() => getCriterionFloorRule(criterion), [criterion]);

  const dataFields = useMemo(() => {
    if (!criterion.inputSchema || !Array.isArray(criterion.inputSchema)) {
      return [];
    }
    return criterion.inputSchema.filter((f) => f.type !== 'file');
  }, [criterion.inputSchema]);

  const toggleSelect = (id: string) => {
    if (disabled) {
      return;
    }
    // Thành tích đã duyệt đạt bị khóa: không bỏ chọn, không thay bằng id khác.
    if (
      immutableIds.includes(id) ||
      selectedIds.some((selectedId) => immutableIds.includes(selectedId))
    ) {
      notification.error('Thành tích đã duyệt đạt không thể thay đổi.');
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
    // Mỗi tiêu chí chỉ giữ đúng 1 thành tích: bấm minh chứng khác để thay thế,
    // bấm minh chứng đang chọn để bỏ khai báo.
    if (selectedIds.includes(id)) {
      if (supplement) {
        return;
      }
      onChange(selectedIds.filter((item) => item !== id));
      return;
    }
    onChange([id]);
  };

  return (
    <div
      className={`w-full max-w-full min-w-0 overflow-hidden rounded-2xl border shadow-2xs transition-all duration-200 ${
        isSelected
          ? 'border-accent/30 ring-accent/20 bg-white ring-1'
          : criterion.isMandatory
            ? 'border-rose-200/90 bg-white'
            : 'border-slate-200 bg-white'
      }`}
    >
      {/* Clickable Header */}
      <div
        role={isApproved ? undefined : 'button'}
        tabIndex={isApproved ? undefined : 0}
        onClick={handleToggleExpand}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggleExpand();
          }
        }}
        className={`flex items-start justify-between gap-2.5 p-3.5 transition-colors select-none sm:items-center sm:gap-3 sm:p-5 ${
          isApproved
            ? 'cursor-default'
            : 'cursor-pointer hover:bg-slate-50/80 active:bg-slate-100/50'
        } ${isExpanded ? 'border-b border-slate-100 bg-slate-50/30' : ''}`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3.5">
          <div className="relative mt-0.5 shrink-0 sm:mt-0">
            <div
              className={`grid size-9 place-items-center rounded-xl font-bold transition sm:size-10 ${
                isSelected
                  ? 'bg-accent text-white shadow-xs'
                  : criterion.isMandatory
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              <CriterionIcon code={criterion.code} className="size-4.5 sm:size-5" />
            </div>
            {isSelected && (
              <span
                aria-hidden="true"
                className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full border-2 border-white bg-emerald-500 text-white shadow-xs sm:size-5"
              >
                <Check className="size-2.5 sm:size-3" strokeWidth={3.5} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            {/* Title row */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h3 className="line-clamp-2 text-sm leading-snug font-bold text-slate-900 sm:line-clamp-1 sm:text-base">
                {criterion.name}
              </h3>

              {/* Desktop Tag: Mandatory / Optional */}
              <span
                className={`hidden items-center rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap sm:inline-flex ${
                  criterion.isMandatory
                    ? 'border border-rose-200 bg-rose-50 text-rose-700'
                    : 'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {criterion.isMandatory ? 'Bắt buộc' : 'Không bắt buộc'}
              </span>

              {isApproved && (
                <span className="hidden items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 sm:inline-flex">
                  <Check className="size-3" strokeWidth={3.5} />
                  Đạt
                </span>
              )}
              {supplement && !disabled && (
                <span
                  tabIndex={0}
                  role="note"
                  aria-label={`Tiêu chí cần bổ sung ${supplement.evidenceCount} minh chứng. ${
                    supplement.comments.length > 0
                      ? `Nhận xét của giảng viên: ${supplement.comments.join('; ')}`
                      : 'Giảng viên yêu cầu nộp lại minh chứng mới.'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.stopPropagation();
                    }
                  }}
                  className="group/supplement relative inline-flex cursor-help items-center gap-1 rounded border border-orange-300 bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold text-orange-800 outline-none focus-visible:ring-2 focus-visible:ring-orange-400 sm:rounded-full sm:px-2.5 sm:text-[11px]"
                >
                  <AlertCircle className="size-2.5 sm:size-3" />
                  Cần bổ sung
                  {supplement.evidenceCount > 0 ? ` (${supplement.evidenceCount})` : ''}
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute top-full left-0 z-20 mt-1.5 w-64 rounded-lg border border-orange-200 bg-white p-2.5 text-left font-normal whitespace-normal opacity-0 shadow-lg transition-opacity duration-150 group-focus-within/supplement:opacity-100 group-hover/supplement:opacity-100"
                  >
                    <span className="block text-[11px] font-bold text-orange-900">
                      Nhận xét của giảng viên:
                    </span>
                    {supplement.comments.length > 0 ? (
                      <span className="mt-1 block space-y-1">
                        {supplement.comments.map((comment, index) => (
                          <span
                            key={`${criterion.code}-supplement-tip-${index}`}
                            className="block rounded-md bg-orange-50 p-1.5 text-xs leading-relaxed text-orange-950"
                          >
                            {comment}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="mt-1 block text-xs leading-relaxed text-orange-900">
                        Giảng viên yêu cầu nộp lại minh chứng mới cho tiêu chí này.
                      </span>
                    )}
                  </span>
                </span>
              )}
            </div>

            {/* Mobile Micro-Tags Row */}
            <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
              <span
                className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] leading-none font-medium whitespace-nowrap ${
                  criterion.isMandatory
                    ? 'border border-rose-200 bg-rose-50 text-rose-700'
                    : 'border border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                {criterion.isMandatory ? 'Bắt buộc' : 'Không bắt buộc'}
              </span>
              <CriterionStatusBadge
                criterion={criterion}
                disabled={disabled}
                isSelected={isSelected}
                selectedCount={validSelectedIds.length}
                isMobile
              />
              {isApproved && (
                <span className="inline-flex items-center gap-0.5 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-800">
                  <Check className="size-2.5" strokeWidth={3} />
                  Đạt
                </span>
              )}
            </div>

            {/* Quick Preview Subtitle */}
            {!isExpanded ? (
              <div className="line-clamp-2 text-xs leading-relaxed text-slate-500 sm:line-clamp-1">
                {isSelected ? (
                  <span className="flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="size-3.5 shrink-0" />
                    {getAchievementAttributeSummary(selectedAchievements, dataFields)}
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

        {/* Status Badge & Chevron (Trailing) */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center sm:flex">
            <CriterionStatusBadge
              criterion={criterion}
              disabled={disabled}
              isSelected={isSelected}
              selectedCount={validSelectedIds.length}
            />
          </div>

          {isApproved ? (
            <div title="Đã duyệt đạt, không thể thay đổi" className="rounded-lg p-1 text-slate-400">
              <LockKeyhole className="size-5" />
            </div>
          ) : (
            <div className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700">
              <ChevronDown
                className={`size-5 transition-transform duration-200 ${isExpanded ? 'text-accent rotate-180' : ''}`}
              />
            </div>
          )}
        </div>
      </div>

      {/* Body: Matching Achievements (Only visible when expanded) */}
      {isExpanded && !isApproved && (
        <div className="animate-in fade-in max-w-full min-w-0 overflow-hidden p-4 duration-150 sm:p-5">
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
            <CriterionEmptyState
              criterion={criterion}
              disabled={disabled}
              onDeclareNew={openDeclarePage}
            />
          ) : (
            /* Suggestion list of matching achievements (Select/unselect via radio tick directly) */
            <AchievementSuggestionList
              criterion={criterion}
              dataFields={dataFields}
              disabled={disabled}
              floorRule={floorRule}
              hasSelectedAchievement={selectedAchievements.length > 0}
              immutableIds={immutableIds}
              loadingPreviewId={loadingPreviewId}
              matchingAchievements={matchingAchievements}
              onDeclareNew={openDeclarePage}
              onPreviewFile={handlePreviewFile}
              onSelect={(id) => toggleSelect(id)}
              selectedIds={selectedIds}
            />
          )}
        </div>
      )}

      {/* File Preview Modal */}
      <FilePreviewModal file={previewFile} onClose={closePreview} />
    </div>
  );
}
