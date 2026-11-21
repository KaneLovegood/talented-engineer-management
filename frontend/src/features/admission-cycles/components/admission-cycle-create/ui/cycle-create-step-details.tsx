'use client';

import {
  AlertCircle,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { CycleQuestionCard } from './cycle-question-card';

interface CycleCreateStepDetailsProps {
  admissionFormTemplates: TemplateLibraryItem[];
  allowPaperSubmission: boolean;
  applicationFormTemplateId: string;
  description: string;
  isActive: boolean;
  isCompleted: boolean;
  isConfirmUnlocked: boolean;
  isLoadingTemplates?: boolean;
  isQuotaBelowProgram: boolean;
  isRosterCycle: boolean;
  isTemplatesError?: boolean;
  name: string;
  onAllowPaperSubmissionChange: (value: boolean) => void;
  onApplicationFormTemplateChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onExpandTemplates?: () => void;
  onNameChange: (value: string) => void;
  onQuotaChange: (value: string) => void;
  onRetryTemplates?: () => void;
  onShowConfirm: () => void;
  onStudyPlanTemplateChange: (value: string) => void;
  programQuota: number | null;
  quota: string;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  templatesErrorMessage?: string | null;
}

/**
 * Câu 5: Minimal Google Form underline inputs for cycle name, quota, paper submission,
 * optional templates disclosure, and note before opening the final Confirm (= View) card.
 */
export function CycleCreateStepDetails({
  admissionFormTemplates,
  allowPaperSubmission,
  applicationFormTemplateId,
  description,
  isActive,
  isCompleted,
  isConfirmUnlocked,
  isLoadingTemplates = false,
  isQuotaBelowProgram,
  isRosterCycle,
  isTemplatesError = false,
  name,
  onAllowPaperSubmissionChange,
  onApplicationFormTemplateChange,
  onDescriptionChange,
  onExpandTemplates,
  onNameChange,
  onQuotaChange,
  onRetryTemplates,
  onShowConfirm,
  onStudyPlanTemplateChange,
  programQuota,
  quota,
  studyPlanTemplateId,
  studyPlanTemplates,
  templatesErrorMessage,
}: CycleCreateStepDetailsProps) {
  const openChildTab = useOpenChildWorkspaceTab();
  const [templatesExpanded, setTemplatesExpanded] = useState(
    Boolean(applicationFormTemplateId || studyPlanTemplateId),
  );

  const handleOpenChildTab = (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.ctrlKey && !event.metaKey && event.button === 0) {
      event.preventDefault();
      openChildTab(href);
    }
  };

  const selectedAdmissionTpl = admissionFormTemplates.find(
    (t) => t.id === applicationFormTemplateId,
  );
  const selectedStudyPlanTpl = studyPlanTemplates.find((t) => t.id === studyPlanTemplateId);
  const templateSummary =
    selectedAdmissionTpl || selectedStudyPlanTpl
      ? [selectedAdmissionTpl?.name, selectedStudyPlanTpl?.name].filter(Boolean).join(' · ')
      : 'Dùng mẫu mặc định';

  return (
    <CycleQuestionCard
      id="create-step-5"
      isActive={isActive}
      isCompleted={isCompleted}
      question="Tên đợt và thông tin hồ sơ bổ sung"
      hint="Đã tự điền sẵn theo chương trình — bạn chỉ cần chỉnh lại nếu muốn."
      required
    >
      <div className="space-y-4">
        {/* Underline Name Input */}
        <div>
          <label
            htmlFor="cycle-name"
            className="block text-xs font-medium text-slate-500 dark:text-neutral-400"
          >
            Tên đợt xét duyệt <span className="text-rose-500">*</span>
          </label>
          <input
            id="cycle-name"
            type="text"
            required
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="Nhập tên đợt xét duyệt..."
            className="focus:border-drive-blue h-9.5 w-full border-0 border-b border-slate-300 bg-transparent px-0 text-sm font-semibold text-slate-900 transition-colors outline-none hover:border-slate-400 focus:border-b-2 dark:border-neutral-700 dark:text-neutral-100"
          />
        </div>

        {/* Quota + Paper Submission in one compact row */}
        <div
          className={cn(
            'grid grid-cols-1 items-end gap-4',
            !isRosterCycle && 'sm:grid-cols-[160px_1fr]',
          )}
        >
          {!isRosterCycle && (
            <div>
              <label
                htmlFor="cycle-quota"
                className="block text-xs font-medium text-slate-500 dark:text-neutral-400"
              >
                Chỉ tiêu (SV)
              </label>
              <input
                id="cycle-quota"
                type="number"
                min={1}
                value={quota}
                onChange={(e) => onQuotaChange(e.target.value)}
                placeholder="Không giới hạn"
                className={cn(
                  'h-9 w-full border-0 border-b bg-transparent px-0 text-sm font-semibold text-slate-900 tabular-nums transition-colors outline-none focus:border-b-2 dark:text-neutral-100',
                  isQuotaBelowProgram
                    ? 'border-amber-400 focus:border-amber-500'
                    : 'focus:border-drive-blue border-slate-300 hover:border-slate-400 dark:border-neutral-700',
                )}
              />
              {isQuotaBelowProgram && (
                <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                  <AlertCircle className="size-3 shrink-0" />
                  <span>Thấp hơn CT ({programQuota} SV)</span>
                </p>
              )}
            </div>
          )}

          <label
            htmlFor="allowPaperSubmission"
            className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-slate-700 select-none dark:text-neutral-200"
          >
            <input
              type="checkbox"
              id="allowPaperSubmission"
              checked={allowPaperSubmission}
              onChange={(e) => onAllowPaperSubmissionChange(e.target.checked)}
              className="text-drive-blue focus:ring-drive-blue size-4 rounded border-slate-300 dark:border-neutral-600"
            />
            <span>Cho phép nộp hồ sơ giấy trực tiếp tại Văn phòng Khoa</span>
          </label>
        </div>

        {/* Minimal Underline Description */}
        <div>
          <label
            htmlFor="cycle-note"
            className="block text-xs font-medium text-slate-500 dark:text-neutral-400"
          >
            Mô tả (không bắt buộc)
          </label>
          <textarea
            id="cycle-note"
            rows={2}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Thêm ghi chú hoặc lưu ý cho sinh viên..."
            className="focus:border-drive-blue mt-1 w-full resize-none border-0 border-b border-slate-300 bg-transparent px-0 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-b-2 focus:outline-none dark:border-neutral-700 dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
        </div>

        {/* Ultra-light collapsible Templates row (non-roster only) */}
        {!isRosterCycle && (
          <div className="pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-neutral-400">
                Biểu mẫu đính kèm:{' '}
                <strong className="font-medium text-slate-700 dark:text-neutral-200">
                  {templateSummary}
                </strong>
              </span>
              <button
                type="button"
                aria-expanded={templatesExpanded}
                onClick={() => {
                  const next = !templatesExpanded;
                  setTemplatesExpanded(next);
                  if (next) {
                    onExpandTemplates?.();
                  }
                }}
                className="text-drive-blue inline-flex cursor-pointer items-center gap-1 font-semibold hover:underline dark:text-blue-300"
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
                  <span>{templatesErrorMessage || 'Không thể tải thư viện biểu mẫu.'}</span>
                </span>
                {onRetryTemplates && (
                  <button
                    type="button"
                    onClick={onRetryTemplates}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-700 shadow-2xs dark:bg-neutral-900 dark:text-rose-300"
                  >
                    <RefreshCw className="size-3" />
                    <span>Thử lại</span>
                  </button>
                )}
              </div>
            )}

            {templatesExpanded && !isTemplatesError && isLoadingTemplates && (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-neutral-400">
                <LoaderCircle className="text-drive-blue size-3.5 animate-spin" />
                <span>Đang tải thư viện biểu mẫu...</span>
              </div>
            )}

            {templatesExpanded && !isTemplatesError && !isLoadingTemplates && (
              <div className="mt-3 grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-neutral-800">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor="cycle-application-form-template"
                      className="font-medium text-slate-600 dark:text-neutral-300"
                    >
                      Mẫu đơn xét tuyển
                    </label>
                    <Link
                      href="/dashboard/templates?type=ADMISSION_FORM"
                      onClick={handleOpenChildTab('/dashboard/templates?type=ADMISSION_FORM')}
                      className="text-drive-blue inline-flex items-center gap-0.5 text-[11px] font-medium hover:underline"
                    >
                      <span>Thư viện</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </div>
                  <select
                    id="cycle-application-form-template"
                    value={applicationFormTemplateId}
                    onChange={(event) => onApplicationFormTemplateChange(event.target.value)}
                    className="focus:border-drive-blue mt-1 h-9 w-full border-0 border-b border-slate-300 bg-transparent px-0 text-sm text-slate-900 outline-none focus:border-b-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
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
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor="cycle-study-plan-template"
                      className="font-medium text-slate-600 dark:text-neutral-300"
                    >
                      Mẫu kế hoạch học tập
                    </label>
                    <Link
                      href="/dashboard/templates?type=STUDENT_DECLARATION"
                      onClick={handleOpenChildTab('/dashboard/templates?type=STUDENT_DECLARATION')}
                      className="text-drive-blue inline-flex items-center gap-0.5 text-[11px] font-medium hover:underline"
                    >
                      <span>Thư viện</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </div>
                  <select
                    id="cycle-study-plan-template"
                    value={studyPlanTemplateId}
                    onChange={(event) => onStudyPlanTemplateChange(event.target.value)}
                    className="focus:border-drive-blue mt-1 h-9 w-full border-0 border-b border-slate-300 bg-transparent px-0 text-sm text-slate-900 outline-none focus:border-b-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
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
        )}
      </div>

      {!isConfirmUnlocked && (
        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill-sm"
            disabled={!name.trim()}
            onClick={onShowConfirm}
            className="h-8.5 px-4 text-xs"
          >
            <span>Xem bản xác nhận</span>
            <ArrowDown className="size-3.5" />
          </Button>
        </div>
      )}
    </CycleQuestionCard>
  );
}
