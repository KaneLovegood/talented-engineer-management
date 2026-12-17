'use client';

import { AlertCircle, ClipboardList, LoaderCircle, Plus, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useMemo } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { EmptyState } from '@/components/ui/empty-state';
import { CycleCriteriaRadioTable } from '@/features/admission-cycles/components/shared/cycle-criteria-radio-table';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import {
  type AdmissionCycleType,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { CycleCreateTemplatesSection } from './cycle-create-templates-section';

interface CycleCreateDetailsSurfaceProps {
  admissionFormTemplates?: TemplateLibraryItem[];
  applicationFormTemplateId?: string;
  availableVersions: CycleCriteriaVersionOption[];
  criteriaSearch: string;
  description: string;
  filteredVersions: CycleCriteriaVersionOption[];
  isLoadingTemplates: boolean;
  isOptionsError: boolean;
  isRefreshingOptions: boolean;
  isRosterCycle: boolean;
  isTemplatesError: boolean;
  onApplicationFormTemplateChange?: (value: string) => void;
  onCriteriaSearchChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onRefreshOptions: () => void;
  onRetryTemplates: () => void;
  onSelectVersion: (versionId: string) => void;
  onStudyPlanTemplateChange: (value: string) => void;
  optionsErrorMessage: string | null;
  scoringCreateHref: string;
  scoringRuleSetVersionId: string;
  selectedProgram?: CycleCreationOption;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  templatesErrorMessage: string | null;
  type: AdmissionCycleType;
}

/**
 * Concept G Bands 3 & 4 for Create mode:
 * Band 3 pairs shared `EmptyState` (dashed full-width) with Concept 2 Google Admin Radio Table
 * (`CycleCriteriaRadioTable`); Band 4 renders the optional Description textarea.
 */
export function CycleCreateDetailsSurface({
  availableVersions,
  criteriaSearch,
  description,
  filteredVersions,
  isLoadingTemplates,
  isOptionsError,
  isRefreshingOptions,
  isRosterCycle,
  isTemplatesError,
  onCriteriaSearchChange,
  onDescriptionChange,
  onRefreshOptions,
  onRetryTemplates,
  onSelectVersion,
  onStudyPlanTemplateChange,
  optionsErrorMessage,
  scoringCreateHref,
  scoringRuleSetVersionId,
  selectedProgram,
  studyPlanTemplateId,
  studyPlanTemplates,
  templatesErrorMessage,
  type,
}: CycleCreateDetailsSurfaceProps) {
  const openChildTab = useOpenChildWorkspaceTab();

  const handleOpenChildTab =
    (href: string, stopPropagation = false) =>
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (stopPropagation) {
        event.stopPropagation();
      }
      if (!event.ctrlKey && !event.metaKey && event.button === 0) {
        event.preventDefault();
        openChildTab(href);
      }
    };

  const selectedCriteriaVersion = useMemo(
    () =>
      availableVersions.find(
        (version) => version.id === scoringRuleSetVersionId && version.selectable !== false,
      ) ?? null,
    [availableVersions, scoringRuleSetVersionId],
  );
  const selectableCount = useMemo(
    () => availableVersions.filter((version) => version.selectable !== false).length,
    [availableVersions],
  );
  const unselectableCount = availableVersions.length - selectableCount;
  const cycleTypeLabel = REVIEW_CYCLE_TYPE_LABELS[type];

  let criteriaBandCaption: string | undefined;
  if (selectedProgram && availableVersions.length > 0) {
    if (unselectableCount > 0 && selectableCount > 0) {
      criteriaBandCaption = `${selectableCount} khả dụng · ${unselectableCount} bản nháp`;
    } else if (selectableCount === 0) {
      criteriaBandCaption = `${unselectableCount} bản chưa công bố`;
    } else {
      criteriaBandCaption = `${availableVersions.length} bộ phù hợp`;
    }
  }

  let criteriaContent: ReactNode;
  if (isOptionsError) {
    criteriaContent = (
      <DismissibleNotice
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200/90 bg-rose-50/80 px-4 py-3.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <span className="flex items-center gap-2.5 font-medium">
          <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{optionsErrorMessage ?? 'Không thể tải danh sách bộ tiêu chí.'}</span>
        </span>
        <button
          type="button"
          onClick={onRefreshOptions}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-50 dark:bg-neutral-900 dark:text-rose-300"
        >
          <RefreshCw className="size-3.5" />
          <span>Thử lại</span>
        </button>
      </DismissibleNotice>
    );
  } else if (isRefreshingOptions && availableVersions.length === 0) {
    criteriaContent = (
      <div className="bg-drive-card/55 flex items-center gap-2.5 rounded-2xl px-4 py-4 text-xs text-slate-500 dark:bg-neutral-800/50 dark:text-neutral-400">
        <LoaderCircle className="text-drive-blue size-4 shrink-0 animate-spin" />
        <span>Đang tải danh sách bộ tiêu chí phù hợp...</span>
      </div>
    );
  } else if (!selectedProgram) {
    criteriaContent = (
      <EmptyState
        variant="dashed"
        size="sm"
        icon={<ClipboardList />}
        title="Chưa chọn chương trình áp dụng"
        description="Chọn chương trình ở mục trên để hiển thị danh sách bộ tiêu chí phù hợp."
        className="w-full"
      />
    );
  } else if (availableVersions.length === 0) {
    criteriaContent = (
      <EmptyState
        variant="dashed"
        size="sm"
        icon={<ClipboardList />}
        title="Chưa có bộ tiêu chí phù hợp với cấu hình của bạn"
        description={`Bạn cần tạo bộ tiêu chí ${cycleTypeLabel.toLowerCase()} thuộc phạm vi áp dụng của chương trình này.`}
        className="w-full"
        action={
          <>
            <Link
              href={scoringCreateHref}
              onClick={handleOpenChildTab(scoringCreateHref)}
              className={cn(
                buttonVariants({ variant: 'drive-primary', shape: 'pill', size: 'pill-sm' }),
                'min-h-8.5 px-4 text-xs font-semibold shadow-2xs',
              )}
            >
              <Plus className="size-3.5" />
              <span>Tạo bộ tiêu chí</span>
            </Link>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={isRefreshingOptions}
              onClick={onRefreshOptions}
              className="min-h-8.5 px-3.5 text-xs font-semibold"
            >
              <RefreshCw className={cn('size-3.5', isRefreshingOptions && 'animate-spin')} />
              <span>Làm mới</span>
            </Button>
          </>
        }
      />
    );
  } else {
    criteriaContent = (
      <CycleCriteriaRadioTable
        createHref={scoringCreateHref}
        criteriaSearch={criteriaSearch}
        isRefreshing={isRefreshingOptions}
        onCriteriaSearchChange={onCriteriaSearchChange}
        onOpenExternalLink={handleOpenChildTab}
        onRefresh={onRefreshOptions}
        onSelectVersion={onSelectVersion}
        selectedVersionId={scoringRuleSetVersionId}
        totalCount={availableVersions.length}
        versions={filteredVersions}
      />
    );
  }

  return (
    <>
      <CycleFormBand title="Bộ tiêu chí áp dụng" caption={criteriaBandCaption} required>
        {criteriaContent}
      </CycleFormBand>

      {!isRosterCycle && selectedCriteriaVersion && (
        <CycleFormBand
          title="Mẫu giấy tờ"
          className="animate-in fade-in-0 slide-in-from-top-1 duration-200 motion-reduce:animate-none"
        >
          <CycleCreateTemplatesSection
            isLoadingTemplates={isLoadingTemplates}
            isTemplatesError={isTemplatesError}
            onOpenChildTab={(href) => handleOpenChildTab(href)}
            onRetryTemplates={onRetryTemplates}
            onStudyPlanTemplateChange={onStudyPlanTemplateChange}
            selectedCriteriaVersion={selectedCriteriaVersion}
            studyPlanTemplateId={studyPlanTemplateId}
            studyPlanTemplates={studyPlanTemplates}
            templatesErrorMessage={templatesErrorMessage}
          />
        </CycleFormBand>
      )}

      <CycleFormBand title="Mô tả" caption="Không bắt buộc" labelFor="cycle-note">
        <textarea
          id="cycle-note"
          rows={3}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          placeholder="Thêm ghi chú hoặc lưu ý cho sinh viên..."
          className="bg-drive-card/55 focus:border-drive-blue w-full resize-y rounded-xl border border-slate-200/90 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-800/50 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
        />
      </CycleFormBand>
    </>
  );
}
