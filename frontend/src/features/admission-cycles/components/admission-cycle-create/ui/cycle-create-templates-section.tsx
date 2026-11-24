'use client';

import {
  AlertCircle,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { DEFAULT_STUDY_PLAN_TEMPLATE } from '@/features/achievements/types/study-plan-template.types';
import { DEFAULT_CANVAS_BLOCKS } from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { formatTemplateScopeLabel } from '@/features/template-library/components/template-library-view/lib/template-library-constants';
import { TemplatePreviewLightbox } from '@/features/template-library/components/template-preview-lightbox';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

const DEFAULT_ADMISSION_FORM_PREVIEW: TemplateLibraryItem = {
  content: { blocks: DEFAULT_CANVAS_BLOCKS },
  createdAt: '',
  description: 'Biểu mẫu đơn xét tuyển chuẩn KSTN được áp dụng mặc định cho đợt tuyển sinh.',
  facultyCode: null,
  id: '__default_admission_form__',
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

interface TemplateDocumentRowProps {
  defaultPreview: TemplateLibraryItem;
  isLoading: boolean;
  isOpen: boolean;
  label: string;
  libraryHref: string;
  onCloseMenu: () => void;
  onOpenChildTab: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onPreview: (template: TemplateLibraryItem) => void;
  onSelect: (templateId: string) => void;
  onToggleMenu: () => void;
  selectedId: string;
  templates: TemplateLibraryItem[];
}

function TemplateDocumentRow({
  defaultPreview,
  isLoading,
  isOpen,
  label,
  libraryHref,
  onCloseMenu,
  onOpenChildTab,
  onPreview,
  onSelect,
  onToggleMenu,
  selectedId,
  templates,
}: TemplateDocumentRowProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedTemplate = templates.find((item) => item.id === selectedId);
  const isCustomSelected = Boolean(selectedTemplate);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onCloseMenu();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMenu();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onCloseMenu]);

  return (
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
            {label}
          </span>
          <span
            title={selectedTemplate?.name ?? 'Dùng mẫu mặc định'}
            className={cn(
              'mt-0.5 block truncate text-xs',
              isCustomSelected
                ? 'font-medium text-slate-700 dark:text-neutral-300'
                : 'text-slate-500 dark:text-neutral-400',
            )}
          >
            {isLoading && selectedId
              ? 'Đang tải mẫu đã chọn...'
              : (selectedTemplate?.name ?? 'Dùng mẫu mặc định')}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          disabled={Boolean(isLoading && selectedId)}
          onClick={() => onPreview(selectedTemplate ?? defaultPreview)}
          aria-label={`Xem trước ${label.toLowerCase()}`}
          className="text-drive-blue hover:bg-drive-blue/8 inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap transition-colors disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-500/15"
        >
          {isLoading && selectedId && (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          )}
          <span>Xem</span>
        </button>

        <div ref={menuRef} className="relative flex items-center">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-label={`Đổi ${label.toLowerCase()}`}
            onClick={onToggleMenu}
            className="inline-flex h-8 min-w-14 cursor-pointer items-center justify-center gap-0.5 rounded-lg px-2.5 text-xs leading-none font-semibold whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <span>Đổi</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-3.5 transition-transform', isOpen && 'rotate-180')}
            />
          </button>

          {isOpen && (
            <div
              role="listbox"
              aria-label={`Chọn ${label.toLowerCase()}`}
              className="animate-in fade-in-0 zoom-in-95 absolute top-full right-0 z-30 mt-2 w-[min(calc(100vw-2.5rem),21rem)] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.12)] duration-100 dark:border-neutral-700 dark:bg-neutral-900"
            >
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500 dark:text-neutral-400">
                  <LoaderCircle className="text-drive-blue size-3.5 animate-spin" />
                  <span>Đang tải thư viện biểu mẫu...</span>
                </div>
              ) : (
                <div className="max-h-60 space-y-0.5 overflow-y-auto">
                  {/* Option mặc định hệ thống */}
                  <div
                    role="option"
                    aria-selected={!selectedId}
                    tabIndex={0}
                    onClick={() => {
                      onSelect('');
                      onCloseMenu();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelect('');
                        onCloseMenu();
                      }
                    }}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors outline-none',
                      !selectedId
                        ? 'bg-drive-blue-container/35 dark:bg-drive-blue-container/35'
                        : 'hover:bg-slate-50 dark:hover:bg-neutral-800/70',
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex size-3.5 shrink-0 items-center justify-center">
                        {!selectedId && (
                          <Check className="text-drive-blue size-3.5 stroke-[2.5] dark:text-blue-300" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={cn(
                            'block truncate text-xs text-slate-900 dark:text-neutral-100',
                            !selectedId ? 'font-semibold' : 'font-medium',
                          )}
                        >
                          Dùng mẫu mặc định
                        </span>
                        <span className="block truncate text-[11px] text-slate-500 dark:text-neutral-400">
                          Chuẩn KSTN hệ thống
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onCloseMenu();
                        onPreview(defaultPreview);
                      }}
                      className="text-drive-blue shrink-0 cursor-pointer text-xs font-semibold hover:underline dark:text-blue-300"
                    >
                      Xem
                    </button>
                  </div>

                  {/* Các mẫu trong thư viện */}
                  {templates.map((template) => {
                    const isSelected = selectedId === template.id;
                    const scopeLabel = formatTemplateScopeLabel(template);
                    const updatedDate = template.updatedAt
                      ? new Date(template.updatedAt).toLocaleDateString('vi-VN')
                      : null;

                    return (
                      <div
                        key={template.id}
                        role="option"
                        aria-selected={isSelected}
                        tabIndex={0}
                        onClick={() => {
                          onSelect(template.id);
                          onCloseMenu();
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onSelect(template.id);
                            onCloseMenu();
                          }
                        }}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition-colors outline-none',
                          isSelected
                            ? 'bg-drive-blue-container/35 dark:bg-drive-blue-container/35'
                            : 'hover:bg-slate-50 dark:hover:bg-neutral-800/70',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex size-3.5 shrink-0 items-center justify-center">
                            {isSelected && (
                              <Check className="text-drive-blue size-3.5 stroke-[2.5] dark:text-blue-300" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <span
                              title={template.name}
                              className={cn(
                                'block truncate text-xs text-slate-900 dark:text-neutral-100',
                                isSelected ? 'font-semibold' : 'font-medium',
                              )}
                            >
                              {template.name}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 tabular-nums dark:text-neutral-400">
                              {scopeLabel}
                              {updatedDate ? ` · ${updatedDate}` : ''}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onCloseMenu();
                            onPreview(template);
                          }}
                          className="text-drive-blue shrink-0 cursor-pointer text-xs font-semibold hover:underline dark:text-blue-300"
                        >
                          Xem
                        </button>
                      </div>
                    );
                  })}

                  {templates.length === 0 && (
                    <p className="px-2.5 py-2 text-[11px] text-slate-400 dark:text-neutral-500">
                      Chưa có mẫu tùy chỉnh trong thư viện.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-neutral-800">
                <Link
                  href={libraryHref}
                  onClick={(event) => {
                    onCloseMenu();
                    onOpenChildTab(libraryHref)(event);
                  }}
                  className="text-drive-blue flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-slate-50 hover:underline dark:text-blue-300 dark:hover:bg-neutral-800/70"
                >
                  <span>Quản lý tại thư viện mẫu</span>
                  <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface CycleCreateTemplatesSectionProps {
  admissionFormTemplates: TemplateLibraryItem[];
  applicationFormTemplateId: string;
  isLoadingTemplates: boolean;
  isTemplatesError: boolean;
  onApplicationFormTemplateChange: (value: string) => void;
  onOpenChildTab: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onRetryTemplates: () => void;
  onStudyPlanTemplateChange: (value: string) => void;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  templatesErrorMessage: string | null;
}

/**
 * Clean two-column document cards (`Xem · Đổi ▾`) paired with `CycleCriteriaRadioTable`,
 * with inline popover selection + modal preview for both library and default KSTN templates.
 */
export function CycleCreateTemplatesSection({
  admissionFormTemplates,
  applicationFormTemplateId,
  isLoadingTemplates,
  isTemplatesError,
  onApplicationFormTemplateChange,
  onOpenChildTab,
  onRetryTemplates,
  onStudyPlanTemplateChange,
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

  const admissionItems = [DEFAULT_ADMISSION_FORM_PREVIEW, ...admissionFormTemplates];
  const studyPlanItems = [DEFAULT_STUDY_PLAN_PREVIEW, ...studyPlanTemplates];

  const isDefaultPreviewTemplate = (template: TemplateLibraryItem): boolean =>
    template.id === DEFAULT_ADMISSION_FORM_PREVIEW.id ||
    template.id === DEFAULT_STUDY_PLAN_PREVIEW.id;

  const getTemplateEditHref = (template: TemplateLibraryItem): string | null => {
    if (!canEditTemplate) {
      return null;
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
        <div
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
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TemplateDocumentRow
          defaultPreview={DEFAULT_ADMISSION_FORM_PREVIEW}
          isLoading={isLoadingTemplates}
          isOpen={openSlot === 'admission'}
          label="Mẫu đơn xét tuyển"
          libraryHref="/dashboard/templates?type=ADMISSION_FORM"
          onCloseMenu={() => setOpenSlot((prev) => (prev === 'admission' ? null : prev))}
          onOpenChildTab={onOpenChildTab}
          onPreview={(template) =>
            setPreviewState({ initialTemplateId: template.id, slot: 'admission' })
          }
          onSelect={onApplicationFormTemplateChange}
          onToggleMenu={() => setOpenSlot((prev) => (prev === 'admission' ? null : 'admission'))}
          selectedId={applicationFormTemplateId}
          templates={admissionFormTemplates}
        />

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
            previewState.slot === 'admission'
              ? applicationFormTemplateId || DEFAULT_ADMISSION_FORM_PREVIEW.id
              : studyPlanTemplateId || DEFAULT_STUDY_PLAN_PREVIEW.id
          }
          getEditHref={getTemplateEditHref}
          initialTemplateId={previewState.initialTemplateId}
          isDefaultTemplate={isDefaultPreviewTemplate}
          items={previewState.slot === 'admission' ? admissionItems : studyPlanItems}
          onApply={(templateId) => {
            if (previewState.slot === 'admission') {
              onApplicationFormTemplateChange(
                templateId === DEFAULT_ADMISSION_FORM_PREVIEW.id ? '' : templateId,
              );
            } else {
              onStudyPlanTemplateChange(
                templateId === DEFAULT_STUDY_PLAN_PREVIEW.id ? '' : templateId,
              );
            }
          }}
          onClose={() => setPreviewState(null)}
          onNavigateEdit={(href) => openChildTab(href)}
          onOpenEditLink={onOpenChildTab}
        />
      )}
    </div>
  );
}
