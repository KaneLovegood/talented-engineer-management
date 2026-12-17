'use client';

import { useQuery } from '@tanstack/react-query';
import { Check, CheckCircle2, ChevronDown, Info, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  CriterionIcon,
  type CriterionSupplementInfo,
  isAchievementMatchingCriterion,
} from '@/features/achievements/components/achievement-selector-helpers';
import { AchievementSelectorModals } from '@/features/achievements/components/achievement-selector-modals';
import { AchievementSuggestionList } from '@/features/achievements/components/achievement-suggestion-list';
import { CriterionEmptyState } from '@/features/achievements/components/criterion-empty-state';
import { CriterionStatusBadge } from '@/features/achievements/components/criterion-status-badge';
import { CriterionSupplementBadge } from '@/features/achievements/components/criterion-supplement-badge';
import { achievementByIdQueryOptions } from '@/features/achievements/hooks/achievements.queries';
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
  submittedIds = [],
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
  submittedIds?: string[];
  onChange: (ids: string[]) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  supplement?: CriterionSupplementInfo | null;
}) {
  const router = useRouter();
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [isWarehouseModalOpen, setIsWarehouseModalOpen] = useState(false);
  const [pendingOmissionId, setPendingOmissionId] = useState<string | null>(null);
  const [isMandatoryOmitBlockedOpen, setIsMandatoryOmitBlockedOpen] = useState(false);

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
    isExpandedProp !== undefined ? isExpandedProp : true,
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

  // Bản khai tạo riêng cho đợt không nằm trong danh sách kho, nên phải tải
  // thẳng theo ID đã chọn để vẫn hiển thị được minh chứng.
  const primarySelectedId = selectedIds[0] ?? '';
  const selectedFromList = achievements.find((ach) => ach.id === primarySelectedId) ?? null;
  const shouldFetchSelected = Boolean(primarySelectedId) && !selectedFromList;
  const { data: fetchedSelected } = useQuery({
    ...achievementByIdQueryOptions(primarySelectedId, shouldFetchSelected),
  });

  const returnedIds = supplement?.returnedIds;
  const matchingAchievements = useMemo(() => {
    const list = disabled
      ? achievements.filter((ach) => selectedIds.includes(ach.id))
      : achievements.filter(
          (ach) =>
            selectedIds.includes(ach.id) ||
            (!returnedIds?.includes(ach.id) &&
              (ach.declarationCycleId
                ? ach.declarationCycleId === cycleId &&
                  ach.declarationCriterionCode === criterion.code
                : ach.inWarehouse !== true) &&
              isAchievementMatchingCriterion(criterion.code, ach, criterion.achievementTypeId)),
        );
    if (fetchedSelected && !list.some((a) => a.id === fetchedSelected.id)) {
      return [fetchedSelected, ...list];
    }
    return list;
  }, [
    achievements,
    criterion.code,
    criterion.achievementTypeId,
    cycleId,
    selectedIds,
    disabled,
    fetchedSelected,
    returnedIds,
  ]);

  const selectedAchievements = useMemo(() => {
    return matchingAchievements.filter((ach) => selectedIds.includes(ach.id));
  }, [matchingAchievements, selectedIds]);

  // Minh chứng tải được theo ID vẫn hợp lệ dù không nằm trong danh sách kho.
  const validSelectedIds = useMemo(() => {
    if (achievements.length === 0 && !fetchedSelected) {
      return selectedIds;
    }
    const knownIds = new Set(achievements.map((ach) => ach.id));
    if (fetchedSelected) {
      knownIds.add(fetchedSelected.id);
    }
    return selectedIds.filter((id) => knownIds.has(id));
  }, [achievements, selectedIds, fetchedSelected]);

  const hasReturnedSelection = validSelectedIds.some((id) => returnedIds?.includes(id));
  const isSelected = validSelectedIds.length > 0 && !hasReturnedSelection;
  const isSubmitted = isSelected && validSelectedIds.every((id) => submittedIds.includes(id));
  const needsSupplement = Boolean(
    supplement && (hasReturnedSelection || (criterion.isMandatory && !isSelected)),
  );
  const omitted = Boolean(supplement && !criterion.isMandatory && validSelectedIds.length === 0);
  const showSupplementDetails =
    !disabled && (Boolean(supplement?.comments.length) || needsSupplement);
  // Tiêu chí đã duyệt đạt: khóa mở rộng + nộp lại để tránh lỗi.
  const isApproved = selectedIds.some((id) => immutableIds.includes(id));
  const canOmit = Boolean(supplement) && !criterion.isMandatory && !disabled && !isApproved;
  const floorRule = useMemo(() => getCriterionFloorRule(criterion), [criterion]);

  const dataFields = useMemo(() => {
    if (!criterion.inputSchema || !Array.isArray(criterion.inputSchema)) {
      return [];
    }
    return criterion.inputSchema.filter((f) => f.type !== 'file');
  }, [criterion.inputSchema]);

  const toggleSelect = (id: string) => {
    if (disabled || isApproved) {
      return;
    }
    if (immutableIds.includes(id)) {
      notification.error('Thành tích đã duyệt đạt không thể thay đổi.');
      return;
    }
    const ach = matchingAchievements.find((item) => item.id === id);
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
      if (supplement) {
        if (canOmit) {
          setPendingOmissionId(id);
        } else if (criterion.isMandatory) {
          setIsMandatoryOmitBlockedOpen(true);
        }
        return;
      }
      if (criterion.isMandatory && submittedIds.includes(id)) {
        setIsMandatoryOmitBlockedOpen(true);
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
          : 'border-slate-200/80 bg-white'
      }`}
    >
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
        } ${isExpanded ? 'border-b border-slate-100 bg-slate-50/40' : ''}`}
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
              <h3 className="text-sm leading-snug font-bold text-slate-900 sm:text-base">
                {criterion.name}
              </h3>

              {/* Desktop Tag: Mandatory / Optional */}
              {criterion.isMandatory ? (
                <SimpleTooltip content="Tiêu chí cần nộp để đến bước tiếp theo (yêu cầu minh chứng đạt điểm sàn)">
                  <span className="hidden cursor-help items-center rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-rose-700 transition-colors hover:bg-rose-100 sm:inline-flex">
                    Bắt buộc
                  </span>
                </SimpleTooltip>
              ) : (
                <span className="hidden items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-slate-600 sm:inline-flex">
                  Tùy chọn
                </span>
              )}

              {isApproved && (
                <span className="hidden items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 sm:inline-flex">
                  <Check className="size-3" strokeWidth={3.5} />
                  Đạt
                </span>
              )}
              {supplement && needsSupplement && !disabled && !isApproved && (
                <CriterionSupplementBadge criterionCode={criterion.code} supplement={supplement} />
              )}
            </div>

            {/* Mobile Micro-Tags Row */}
            <div className="flex scrollbar-none flex-nowrap items-center gap-1.5 overflow-x-auto sm:hidden">
              {criterion.isMandatory ? (
                <SimpleTooltip content="Tiêu chí cần nộp để đến bước tiếp theo (yêu cầu minh chứng đạt điểm sàn)">
                  <span className="inline-flex shrink-0 cursor-help items-center rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] leading-none font-medium whitespace-nowrap text-rose-700">
                    Bắt buộc
                  </span>
                </SimpleTooltip>
              ) : (
                <span className="inline-flex shrink-0 items-center rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] leading-none font-medium whitespace-nowrap text-slate-600">
                  Tùy chọn
                </span>
              )}
              <CriterionStatusBadge
                criterion={criterion}
                isSelected={isSelected}
                isSubmitted={isSubmitted}
                omitted={omitted}
                selectedCount={validSelectedIds.length}
                isMobile
                className="shrink-0"
              />
              {isApproved && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-800">
                  <Check className="size-2.5" strokeWidth={3} />
                  Đạt
                </span>
              )}
            </div>

            {/* Quick Preview Subtitle when collapsed, or full condition/evidence when expanded */}
            {!isExpanded ? (
              <div className="line-clamp-2 text-xs leading-relaxed text-slate-500 sm:line-clamp-1">
                {!criterion.requiresStudentSelection ? (
                  <span className="text-slate-500">
                    Tự động đối soát từ dữ liệu học tập và rèn luyện của trường
                  </span>
                ) : criterion.condition ? (
                  <span>ĐK: {criterion.condition}</span>
                ) : disabled ? (
                  <span className="text-slate-400">
                    {criterion.isMandatory ? 'Chưa nộp minh chứng' : 'Chưa nộp'}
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

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden items-center sm:flex">
            <CriterionStatusBadge
              criterion={criterion}
              isSelected={isSelected}
              isSubmitted={isSubmitted}
              omitted={omitted}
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
            <CriterionEmptyState
              criterion={criterion}
              disabled={disabled}
              onDeclareNew={openDeclarePage}
              onPickFromWarehouse={() => setIsWarehouseModalOpen(true)}
            />
          ) : (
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
              onPickFromWarehouse={() => setIsWarehouseModalOpen(true)}
              onPreviewFile={handlePreviewFile}
              onSelect={(id) => toggleSelect(id)}
              selectedIds={selectedIds}
            />
          )}
        </div>
      )}

      <AchievementSelectorModals
        canOmit={canOmit}
        criterion={criterion}
        cycleId={cycleId}
        existingDeclarations={matchingAchievements}
        isMandatoryOmitBlockedOpen={isMandatoryOmitBlockedOpen}
        isWarehouseModalOpen={isWarehouseModalOpen}
        onChange={onChange}
        onCloseMandatoryOmitBlocked={() => setIsMandatoryOmitBlockedOpen(false)}
        onCloseOmission={() => setPendingOmissionId(null)}
        onClosePreview={closePreview}
        onCloseWarehouse={() => setIsWarehouseModalOpen(false)}
        onDeclareNew={openDeclarePage}
        pendingOmissionId={pendingOmissionId}
        previewFile={previewFile}
        selectedIds={selectedIds}
      />
    </div>
  );
}
