'use client';

import { Check, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import {
  type ApplicationFormData,
  ApplicationFormFields,
} from '@/features/achievements/components/application-form-fields';
import {
  scrollToStepperTop,
  STEP_LABELS,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { SupplementGroup } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import {
  GoogleCriteriaChip,
  GoogleNextStepTooltip,
} from '@/features/achievements/components/student-application-stepper/ui/criteria-next-step-tooltip';
import { StepperDraftBanner } from '@/features/achievements/components/student-application-stepper/ui/stepper-draft-banner';
import { StepperFeedbackAlerts } from '@/features/achievements/components/student-application-stepper/ui/stepper-feedback-alerts';
import { StudyPlanForm } from '@/features/achievements/components/study-plan-form';
import type {
  ActiveCycleCriterion,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

interface StepperFormProps {
  application: StudentApplication | null;
  applicationCriteria: any[];
  applicationForm: Partial<ApplicationFormData>;
  cycle: any;
  cycleClosed: boolean;
  cycleId: string;
  editingSubmitted: boolean;
  effectiveAchievements: any[];
  expandedCriteria: Record<string, boolean>;
  isRejected: boolean;
  canReapplyPanel: boolean;
  isSupplementMode: boolean;
  isViewingSubmitted: boolean;
  lastSavedAt: string | null;
  message: { error: boolean; text: string } | null;
  missingMandatoryCriteria?: Array<Pick<ActiveCycleCriterion, 'code' | 'name'>>;
  onCollapseAllCriteria: () => void;
  onEditSubmitted: () => void;
  onExpandAllCriteria: () => void;
  onFormField: (field: keyof ApplicationFormData, val: unknown) => void;
  onResumeStep: (step: ApplicationStep) => void;
  onSelect: (criterionCode: string, ids: string[]) => void;
  onSelectStep: (step: ApplicationStep) => void;
  onStudyPlan: (plan: any) => void;
  onToggleExpand: (code: string) => void;
  prefill: any;
  readOnly: boolean;
  selections: Record<string, string[]>;
  showFormErrors: boolean;
  step: ApplicationStep;
  studentProfile: any;
  studyPlan: any;
  submitted: boolean;
  supplementGroups: SupplementGroup[];
}

// Thanh tiến trình + banner + bước 1-3 + footer điều hướng, tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperForm({
  application,
  applicationCriteria,
  applicationForm,
  cycle,
  cycleClosed,
  cycleId,
  editingSubmitted,
  effectiveAchievements,
  expandedCriteria,
  isRejected,
  canReapplyPanel,
  isSupplementMode,
  isViewingSubmitted,
  lastSavedAt,
  message,
  missingMandatoryCriteria,
  onCollapseAllCriteria,
  onEditSubmitted,
  onExpandAllCriteria,
  onFormField,
  onResumeStep,
  onSelect,
  onSelectStep,
  onStudyPlan,
  onToggleExpand,
  prefill,
  readOnly,
  selections,
  showFormErrors,
  step,
  studentProfile,
  studyPlan,
  submitted,
  supplementGroups,
}: StepperFormProps) {
  // Giữ nguyên thứ tự tiêu chí gốc của đợt. Không tự sắp xếp lại theo trạng
  // thái nộp: mỗi lần tick/bỏ tick mà thẻ đổi chỗ sẽ làm người dùng mất
  // dấu và thao tác nhầm. Tiến độ được phản ánh bằng bộ đếm ở thanh công cụ.
  const selectedCount = applicationCriteria.filter((criterion) => {
    const returnedIds = readOnly
      ? undefined
      : supplementGroups.find((group) => group.criterionCode === criterion.code)?.returnedIds;
    return selections[criterion.code]?.some((id) => !returnedIds?.includes(id));
  }).length;
  const allSelected =
    selectedCount === applicationCriteria.length && applicationCriteria.length > 0;

  const activeChipRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeChipRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [step]);

  return (
    <div className="space-y-6">
      {/* 4-Step Progress Navigation Header */}
      {(!isViewingSubmitted || editingSubmitted) && (
        <nav aria-label="Tiến trình nộp hồ sơ" className="border-b border-slate-200 pb-4">
          {/* Desktop 4-Step Progress Navigation Header */}
          <ol className="hidden gap-2 md:grid md:grid-cols-4">
            {STEP_LABELS.map((label, idx) => {
              const stepNum = idx + 1;
              const isActive = step === stepNum;
              const isCompleted = step > stepNum || submitted;
              const isBlockedNext =
                step === 2 && stepNum === 3 && (missingMandatoryCriteria?.length ?? 0) > 0;

              const stepContent = (
                <button
                  type="button"
                  disabled={!submitted && stepNum > step && !isCompleted}
                  onClick={() => {
                    if (submitted || stepNum < step) {
                      onSelectStep(stepNum as ApplicationStep);
                      scrollToStepperTop();
                    }
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                    isActive
                      ? 'shadow-3xs border-accent bg-accent-soft text-accent ring-accent/30 ring-1'
                      : isCompleted
                        ? 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        : 'cursor-not-allowed border-slate-100 bg-slate-50/50 text-slate-400'
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      isActive
                        ? 'bg-accent text-white'
                        : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {isCompleted && !isActive ? '✓' : stepNum}
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-[11px] font-bold">{label}</span>
                    <span className="block text-[9px] text-slate-400 uppercase">
                      {isActive ? 'Đang thực hiện' : isCompleted ? 'Hoàn thành' : `Bước ${stepNum}`}
                    </span>
                  </div>
                </button>
              );

              return (
                <li key={label} className="min-w-0">
                  {isBlockedNext && missingMandatoryCriteria ? (
                    <GoogleNextStepTooltip missingCriteria={missingMandatoryCriteria} side="bottom">
                      {stepContent}
                    </GoogleNextStepTooltip>
                  ) : (
                    stepContent
                  )}
                </li>
              );
            })}
          </ol>

          {/* Mobile Google M3-style Segmented Stepper */}
          <div className="space-y-3 md:hidden">
            {/* 1. M3 Segmented Linear Progress Bar */}
            <div
              className="grid grid-cols-4 gap-1.5"
              role="progressbar"
              aria-label={`Tiến trình nộp hồ sơ: Bước ${step} trên 4`}
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={4}
            >
              {[1, 2, 3, 4].map((stepNum) => {
                const isCompleted = step > stepNum || submitted;
                const isActive = step === stepNum;
                const canNavigate = submitted || stepNum < step;

                return (
                  <button
                    key={stepNum}
                    type="button"
                    disabled={!canNavigate}
                    onClick={() => {
                      if (canNavigate) {
                        onSelectStep(stepNum as ApplicationStep);
                        scrollToStepperTop();
                      }
                    }}
                    title={`Bước ${stepNum}: ${STEP_LABELS[stepNum - 1]}`}
                    aria-label={`Bước ${stepNum}: ${STEP_LABELS[stepNum - 1]}`}
                    className={`group relative h-1.5 w-full overflow-hidden rounded-full transition-all ${
                      canNavigate
                        ? 'cursor-pointer hover:opacity-85 active:scale-95'
                        : 'cursor-default'
                    } ${
                      isActive ? 'bg-accent' : isCompleted ? 'bg-emerald-600' : 'bg-slate-200/90'
                    }`}
                  />
                );
              })}
            </div>

            {/* 2. Google-style Step Counter & Current Step Title */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="bg-accent/10 text-accent inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold">
                  Bước {step}/4
                </span>
                <h3 className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {STEP_LABELS[step - 1]}
                </h3>
              </div>
              <span className="shrink-0 text-xs font-semibold text-slate-500 tabular-nums">
                {Math.round((step / 4) * 100)}%
              </span>
            </div>

            {/* 3. Google M3 Scrollable Step Chips (Full Vietnamese text, no truncation) */}
            <div className="no-scrollbar -mx-1 flex scrollbar-none items-center gap-1.5 overflow-x-auto px-1 pt-0.5">
              {STEP_LABELS.map((label, idx) => {
                const stepNum = idx + 1;
                const isActive = step === stepNum;
                const isCompleted = step > stepNum || submitted;
                const canNavigate = submitted || stepNum < step;

                return (
                  <button
                    key={label}
                    ref={isActive ? activeChipRef : undefined}
                    type="button"
                    disabled={!canNavigate}
                    onClick={() => {
                      if (canNavigate) {
                        onSelectStep(stepNum as ApplicationStep);
                        scrollToStepperTop();
                      }
                    }}
                    aria-current={isActive ? 'step' : undefined}
                    title={`Bước ${stepNum}: ${label}`}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-accent font-semibold text-white shadow-2xs'
                        : isCompleted
                          ? 'cursor-pointer border border-emerald-200/80 bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100/80 active:scale-95'
                          : 'cursor-not-allowed border border-transparent bg-slate-100/70 text-slate-400'
                    }`}
                  >
                    <span
                      className={`grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {isCompleted && !isActive ? '✓' : stepNum}
                    </span>
                    <span className="whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {!readOnly &&
        (!isViewingSubmitted || editingSubmitted) &&
        application?.status === 'DRAFT' &&
        (application?.currentStepId || lastSavedAt) && (
          <StepperDraftBanner
            application={application}
            lastSavedAt={lastSavedAt}
            onResumeStep={onResumeStep}
            step={step}
          />
        )}

      <StepperFeedbackAlerts
        application={application}
        canReapplyPanel={canReapplyPanel}
        cycleClosed={cycleClosed}
        cycleType={cycle?.type}
        isRejected={isRejected}
        isSupplementMode={isSupplementMode}
        onEditSubmitted={onEditSubmitted}
      />

      {/* BƯỚC 1: Đơn xin xét tuyển */}
      {(!isViewingSubmitted || editingSubmitted) && step === 1 && (
        <ApplicationFormFields
          formData={applicationForm}
          onChange={(field, val) => {
            onFormField(field, val);
          }}
          prefill={prefill}
          readOnly={readOnly}
          showValidationErrors={showFormErrors}
        />
      )}

      {/* BƯỚC 2: Chọn thành tích */}
      {(!isViewingSubmitted || editingSubmitted) && step === 2 && (
        <div className="space-y-4">
          {/* Header count & Expand/Collapse toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 sm:text-base">
                <span className="hidden sm:inline">
                  Danh sách {applicationCriteria.length} tiêu chí xét tuyển:
                </span>
                <span className="sm:hidden">Tiêu chí xét tuyển:</span>
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  allSelected
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-blue-200/80 bg-blue-50 text-blue-700'
                }`}
              >
                {allSelected && <Check className="size-3" strokeWidth={3} />}
                Đã chọn {selectedCount}/{applicationCriteria.length}
              </span>

              {missingMandatoryCriteria && missingMandatoryCriteria.length > 0 && (
                <GoogleCriteriaChip missingCriteria={missingMandatoryCriteria} />
              )}
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-0">
              <button
                type="button"
                onClick={onExpandAllCriteria}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none active:scale-95"
                title="Mở rộng tất cả các tiêu chí"
              >
                <ChevronsUpDown className="size-3.5 text-slate-500" />
                <span className="hidden sm:inline">Mở rộng tất cả</span>
                <span className="sm:hidden">Mở rộng</span>
              </button>
              <button
                type="button"
                onClick={onCollapseAllCriteria}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:outline-none active:scale-95"
                title="Thu gọn tất cả các tiêu chí"
              >
                <ChevronsDownUp className="size-3.5 text-slate-500" />
                <span className="hidden sm:inline">Thu gọn tất cả</span>
                <span className="sm:hidden">Thu gọn</span>
              </button>
            </div>
          </div>

          <div className="grid w-full grid-cols-1 gap-3">
            {applicationCriteria.map((criterion) => {
              const supplement = supplementGroups.find((g) => g.criterionCode === criterion.code);
              const submittedSelection = application?.selections?.find(
                (selection) => selection.criterionCode === criterion.code,
              );
              const approvedIds = submittedSelection?.items
                ?.filter((item) => item.reviewStatus === 'APPROVED')
                .map((item) => String(item.sourceAchievementId ?? ''));
              return (
                <AchievementSelector
                  key={criterion.code}
                  criterion={criterion}
                  cycleId={cycleId}
                  achievements={effectiveAchievements}
                  disabled={readOnly || !criterion.requiresStudentSelection}
                  immutableIds={approvedIds}
                  selectedIds={selections[criterion.code] ?? []}
                  submittedIds={submitted ? submittedSelection?.achievementIds : undefined}
                  isExpanded={Boolean(expandedCriteria[criterion.code])}
                  onToggleExpand={() => onToggleExpand(criterion.code)}
                  onChange={(ids) => onSelect(criterion.code, ids)}
                  supplement={readOnly ? null : supplement}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* BƯỚC 3: Kế hoạch học tập */}
      {(!isViewingSubmitted || editingSubmitted) && step === 3 && (
        <StudyPlanForm
          data={studyPlan}
          onChange={(plan) => onStudyPlan(plan)}
          readOnly={readOnly}
          defaultProgramName={cycle.programName || cycle.name}
          defaultAcademicYear={cycle.academicYear || ''}
          defaultCohortCode={studentProfile?.cohort || ''}
          templateConfig={cycle.applicationFormTemplate?.studyPlanTemplate}
          studentName={applicationForm.fullName || studentProfile?.name || ''}
          studentCode={applicationForm.studentCode || studentProfile?.studentCode || ''}
          showValidationErrors={showFormErrors}
        />
      )}
    </div>
  );
}
