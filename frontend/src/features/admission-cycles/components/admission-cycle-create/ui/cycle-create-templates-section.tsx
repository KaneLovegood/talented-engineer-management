'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ExternalLink, FileText, LoaderCircle, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DEFAULT_STUDY_PLAN_TEMPLATE } from '@/features/achievements/types/study-plan-template.types';
import type { CycleCriteriaVersionOption } from '@/features/admission-cycles/types/admission-cycle.types';
import { DEFAULT_CANVAS_BLOCKS } from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { versionFormTemplateQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import { TemplatePreviewLightbox } from '@/features/template-library/components/template-preview-lightbox';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { TemplateDocumentRow } from './template-document-row';

const CRITERIA_VERSION_FORM_PREVIEW_ID = '__criteria_version_form__';

const DEFAULT_ADMISSION_FORM_PREVIEW: TemplateLibraryItem = {
  content: { blocks: DEFAULT_CANVAS_BLOCKS },
  createdAt: '',
  description: 'Biểu mẫu đơn xét tuyển đi kèm phiên bản bộ tiêu chí đã chọn.',
  facultyCode: null,
  id: CRITERIA_VERSION_FORM_PREVIEW_ID,
  isActive: true,
  majorCode: null,
  name: 'Mẫu đơn xét tuyển mặc định',
  ownerId: '',
  publicationScope: 'SCHOOL_WIDE',
  sourceTemplateId: null,
  templateType: 'ADMISSION_FORM',
  updatedAt: '',
};

const DEFAULT_STUDY_PLAN_PREVIEW: TemplateLibraryItem = {
  content: { templateConfig: DEFAULT_STUDY_PLAN_TEMPLATE },
  createdAt: '',
  description: 'Biểu mẫu kế hoạch học tập chuẩn KSTN được áp dụng mặc định cho đợt tuyển sinh.',
  facultyCode: null,
  id: '__default_study_plan__',
  isActive: true,
  majorCode: null,
  name: 'Mẫu kế hoạch học tập mặc định',
  ownerId: '',
  publicationScope: 'SCHOOL_WIDE',
  sourceTemplateId: null,
  templateType: 'STUDENT_DECLARATION',
  updatedAt: '',
};

type TemplateSlotKey = 'admission' | 'studyPlan';

interface CycleCreateTemplatesSectionProps {
  isLoadingTemplates: boolean;
  isTemplatesError: boolean;
  onOpenChildTab: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onRetryTemplates: () => void;
  onStudyPlanTemplateChange: (value: string) => void;
  selectedCriteriaVersion?: CycleCriteriaVersionOption | null;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  templatesErrorMessage: string | null;
}

/**
 * Hai cột giấy tờ đi kèm đợt xét tuyển:
 * 1) Mẫu đơn xét tuyển: gắn trực tiếp với phiên bản bộ tiêu chí đã chọn (Xem / Cấu hình).
 * 2) Mẫu kế hoạch học tập: chọn độc lập từ Thư viện mẫu (Xem / Đổi).
 */
export function CycleCreateTemplatesSection({
  isLoadingTemplates,
  isTemplatesError,
  onOpenChildTab,
  onRetryTemplates,
  onStudyPlanTemplateChange,
  selectedCriteriaVersion = null,
  studyPlanTemplateId,
  studyPlanTemplates,
  templatesErrorMessage,
}: CycleCreateTemplatesSectionProps) {
  const { canCreate } = useRbac();
  const openChildTab = useOpenChildWorkspaceTab();
  const canEditTemplate = canCreate('CRITERIA');
  const [openSlot, setOpenSlot] = useState<TemplateSlotKey | null>(null);
  const [previewState, setPreviewState] = useState<{
    initialTemplateId: string;
    slot: TemplateSlotKey;
  } | null>(null);

  const versionFormQuery = useQuery(
    versionFormTemplateQueryOptions(
      selectedCriteriaVersion?.id ?? '',
      Boolean(selectedCriteriaVersion?.id),
    ),
  );

  const boundAdmissionTemplate = useMemo<TemplateLibraryItem>(() => {
    const blocks =
      versionFormQuery.data?.applicationFormTemplate?.blocks &&
      versionFormQuery.data.applicationFormTemplate.blocks.length > 0
        ? versionFormQuery.data.applicationFormTemplate.blocks
        : DEFAULT_CANVAS_BLOCKS;
    return {
      ...DEFAULT_ADMISSION_FORM_PREVIEW,
      content: { blocks },
      name: selectedCriteriaVersion
        ? `Mẫu đơn · ${selectedCriteriaVersion.name} (v${selectedCriteriaVersion.versionNumber})`
        : DEFAULT_ADMISSION_FORM_PREVIEW.name,
    };
  }, [selectedCriteriaVersion, versionFormQuery.data?.applicationFormTemplate?.blocks]);

  const studyPlanItems = [DEFAULT_STUDY_PLAN_PREVIEW, ...studyPlanTemplates];
  const designerHref = selectedCriteriaVersion
    ? `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(selectedCriteriaVersion.scoringRuleSetId)}&versionId=${encodeURIComponent(selectedCriteriaVersion.id)}&openDesigner=true`
    : null;

  const isDefaultPreviewTemplate = (template: TemplateLibraryItem): boolean =>
    template.id === DEFAULT_STUDY_PLAN_PREVIEW.id;

  const getTemplateEditHref = (template: TemplateLibraryItem): string | null => {
    if (!canEditTemplate) {
      return null;
    }
    if (template.id === CRITERIA_VERSION_FORM_PREVIEW_ID) {
      return designerHref;
    }
    const params = new URLSearchParams({ type: template.templateType });
    if (!isDefaultPreviewTemplate(template)) {
      params.set('sourceId', template.id);
    }
    return `/dashboard/templates/new?${params.toString()}`;
  };

  return (
    <div className="space-y-2.5">
      {isTemplatesError && (
        <DismissibleNotice
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <AlertCircle className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{templatesErrorMessage ?? 'Không thể tải thư viện biểu mẫu.'}</span>
          </span>
          <button
            type="button"
            onClick={onRetryTemplates}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-700 shadow-2xs dark:bg-neutral-900 dark:text-rose-300"
          >
            <RefreshCw className="size-3" />
            <span>Thử lại</span>
          </button>
        </DismissibleNotice>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Cột 1: Mẫu đơn xét tuyển đi kèm bộ tiêu chí */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 sm:px-3.5 xl:px-4 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span
              aria-hidden="true"
              className="bg-drive-card flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
            >
              <FileText className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-sm leading-snug font-semibold text-slate-900 dark:text-neutral-100">
                Mẫu đơn xét tuyển
              </span>
              <span
                title={
                  selectedCriteriaVersion
                    ? `Đi kèm: ${selectedCriteriaVersion.name} (v${selectedCriteriaVersion.versionNumber})`
                    : 'Tự động theo bộ tiêu chí áp dụng'
                }
                className={cn(
                  'mt-0.5 block truncate text-xs',
                  selectedCriteriaVersion
                    ? 'font-medium text-slate-700 dark:text-neutral-300'
                    : 'text-slate-500 dark:text-neutral-400',
                )}
              >
                {!selectedCriteriaVersion
                  ? 'Tự động theo bộ tiêu chí áp dụng'
                  : versionFormQuery.isLoading
                    ? 'Đang tải mẫu đơn đi kèm...'
                    : `Đi kèm: ${selectedCriteriaVersion.name} (v${selectedCriteriaVersion.versionNumber})`}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={!selectedCriteriaVersion || versionFormQuery.isLoading}
              title={
                selectedCriteriaVersion
                  ? 'Xem mẫu đơn đi kèm phiên bản bộ tiêu chí đã chọn'
                  : 'Vui lòng chọn bộ tiêu chí áp dụng ở mục trên trước'
              }
              onClick={() =>
                setPreviewState({
                  initialTemplateId: CRITERIA_VERSION_FORM_PREVIEW_ID,
                  slot: 'admission',
                })
              }
              className="text-drive-blue hover:bg-drive-blue/8 inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 dark:text-blue-300 dark:hover:bg-blue-500/15"
            >
              {versionFormQuery.isLoading && selectedCriteriaVersion && (
                <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
              )}
              <span>Xem</span>
            </button>

            {designerHref && canEditTemplate && (
              <Link
                href={designerHref}
                onClick={onOpenChildTab(designerHref)}
                className="inline-flex h-8 min-w-14 items-center justify-center gap-1 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                <span>Cấu hình</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>

        {/* Cột 2: Mẫu kế hoạch học tập */}
        <TemplateDocumentRow
          defaultPreview={DEFAULT_STUDY_PLAN_PREVIEW}
          isLoading={isLoadingTemplates}
          isOpen={openSlot === 'studyPlan'}
          label="Mẫu kế hoạch học tập"
          libraryHref="/dashboard/templates?type=STUDENT_DECLARATION"
          onCloseMenu={() => setOpenSlot((prev) => (prev === 'studyPlan' ? null : prev))}
          onOpenChildTab={onOpenChildTab}
          onPreview={(template) =>
            setPreviewState({ initialTemplateId: template.id, slot: 'studyPlan' })
          }
          onSelect={onStudyPlanTemplateChange}
          onToggleMenu={() => setOpenSlot((prev) => (prev === 'studyPlan' ? null : 'studyPlan'))}
          selectedId={studyPlanTemplateId}
          templates={studyPlanTemplates}
        />
      </div>

      {previewState && (
        <TemplatePreviewLightbox
          appliedTemplateId={
            previewState.slot === 'studyPlan'
              ? studyPlanTemplateId || DEFAULT_STUDY_PLAN_PREVIEW.id
              : undefined
          }
          getEditHref={getTemplateEditHref}
          initialTemplateId={previewState.initialTemplateId}
          isDefaultTemplate={isDefaultPreviewTemplate}
          items={previewState.slot === 'admission' ? [boundAdmissionTemplate] : studyPlanItems}
          onApply={
            previewState.slot === 'studyPlan'
              ? (templateId) => {
                  onStudyPlanTemplateChange(
                    templateId === DEFAULT_STUDY_PLAN_PREVIEW.id ? '' : templateId,
                  );
                }
              : undefined
          }
          onClose={() => setPreviewState(null)}
          onNavigateEdit={(href) => openChildTab(href)}
          onOpenEditLink={onOpenChildTab}
        />
      )}
    </div>
  );
}
