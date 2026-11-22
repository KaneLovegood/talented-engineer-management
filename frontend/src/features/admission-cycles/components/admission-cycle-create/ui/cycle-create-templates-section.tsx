'use client';

import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';

interface CycleCreateTemplatesSectionProps {
  admissionFormTemplates: TemplateLibraryItem[];
  applicationFormTemplateId: string;
  isLoadingTemplates: boolean;
  isTemplatesError: boolean;
  onApplicationFormTemplateChange: (value: string) => void;
  onExpandTemplates: () => void;
  onOpenChildTab: (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onRetryTemplates: () => void;
  onStudyPlanTemplateChange: (value: string) => void;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  templatesErrorMessage: string | null;
}

/** Compact inline Templates disclosure placed inside Concept G Band 3 ("Bộ tiêu chí & biểu mẫu"). */
export function CycleCreateTemplatesSection({
  admissionFormTemplates,
  applicationFormTemplateId,
  isLoadingTemplates,
  isTemplatesError,
  onApplicationFormTemplateChange,
  onExpandTemplates,
  onOpenChildTab,
  onRetryTemplates,
  onStudyPlanTemplateChange,
  studyPlanTemplateId,
  studyPlanTemplates,
  templatesErrorMessage,
}: CycleCreateTemplatesSectionProps) {
  const [templatesExpanded, setTemplatesExpanded] = useState(
    Boolean(applicationFormTemplateId || studyPlanTemplateId),
  );

  const selectedAdmissionTpl = admissionFormTemplates.find(
    (t) => t.id === applicationFormTemplateId,
  );
  const selectedStudyPlanTpl = studyPlanTemplates.find((t) => t.id === studyPlanTemplateId);
  const templateSummary =
    selectedAdmissionTpl || selectedStudyPlanTpl
      ? [selectedAdmissionTpl?.name, selectedStudyPlanTpl?.name].filter(Boolean).join(' · ')
      : 'Dùng mẫu mặc định';

  return (
    <div className="pt-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm">
        <span className="text-slate-500 dark:text-neutral-400">
          Biểu mẫu đính kèm:{' '}
          <strong className="font-medium text-slate-800 dark:text-neutral-200">
            {templateSummary}
          </strong>
        </span>
        <span aria-hidden="true" className="text-slate-300 dark:text-neutral-600">
          ·
        </span>
        <button
          type="button"
          aria-expanded={templatesExpanded}
          onClick={() => {
            const next = !templatesExpanded;
            setTemplatesExpanded(next);
            if (next) {
              onExpandTemplates();
            }
          }}
          className="text-drive-blue inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold hover:underline dark:text-blue-300"
        >
          <span>{templatesExpanded ? 'Ẩn bớt' : 'Đổi biểu mẫu'}</span>
          {templatesExpanded ? (
            <ChevronUp className="size-3.5" />
          ) : (
            <ChevronDown className="size-3.5" />
          )}
        </button>
      </div>

      {templatesExpanded && isTemplatesError && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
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

      {templatesExpanded && !isTemplatesError && isLoadingTemplates && (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
          <LoaderCircle className="text-drive-blue size-3.5 animate-spin" />
          <span>Đang tải thư viện biểu mẫu...</span>
        </div>
      )}

      {templatesExpanded && !isTemplatesError && !isLoadingTemplates && (
        <div className="bg-drive-card/55 mt-3 grid grid-cols-1 gap-4 rounded-xl p-3.5 sm:grid-cols-2 dark:bg-neutral-800/50">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor="cycle-application-form-template"
                className="font-semibold text-slate-700 dark:text-neutral-300"
              >
                Mẫu đơn xét tuyển
              </label>
              <Link
                href="/dashboard/templates?type=ADMISSION_FORM"
                onClick={onOpenChildTab('/dashboard/templates?type=ADMISSION_FORM')}
                className="text-drive-blue inline-flex items-center gap-0.5 text-xs font-medium hover:underline"
              >
                <span>Thư viện</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
            <select
              id="cycle-application-form-template"
              value={applicationFormTemplateId}
              onChange={(event) => onApplicationFormTemplateChange(event.target.value)}
              className="focus:border-drive-blue min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              <option value="">Dùng mẫu mặc định</option>
              {admissionFormTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <label
                htmlFor="cycle-study-plan-template"
                className="font-semibold text-slate-700 dark:text-neutral-300"
              >
                Mẫu kế hoạch học tập
              </label>
              <Link
                href="/dashboard/templates?type=STUDENT_DECLARATION"
                onClick={onOpenChildTab('/dashboard/templates?type=STUDENT_DECLARATION')}
                className="text-drive-blue inline-flex items-center gap-0.5 text-xs font-medium hover:underline"
              >
                <span>Thư viện</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
            <select
              id="cycle-study-plan-template"
              value={studyPlanTemplateId}
              onChange={(event) => onStudyPlanTemplateChange(event.target.value)}
              className="focus:border-drive-blue min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
            >
              <option value="">Dùng mẫu kế hoạch hiện tại</option>
              {studyPlanTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
