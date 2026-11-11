'use client';

import { AlertCircle, Check, ChevronsDownUp, ChevronsUpDown, Pencil } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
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
import { StudyPlanForm } from '@/features/achievements/components/study-plan-form';
import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

interface StepperFormProps {
  application: any;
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
  // thái khai báo: mỗi lần tick/bỏ tick mà thẻ đổi chỗ sẽ làm người dùng mất
  // dấu và thao tác nhầm. Tiến độ được phản ánh bằng bộ đếm ở thanh công cụ.
  const declaredCount = applicationCriteria.reduce(
    (count, criterion) => count + ((selections[criterion.code]?.length ?? 0) > 0 ? 1 : 0),
    0,
  );
  const allDeclared =
    declaredCount === applicationCriteria.length && applicationCriteria.length > 0;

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

      {cycleClosed && (
        <div
          role="alert"
          className="border-danger-soft bg-danger-soft text-danger flex gap-2 rounded-lg border p-3 text-sm"
        >
          <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ xem.
        </div>
      )}

      {isSupplementMode && !cycleClosed && application?.reviewerComment && (
        <div
          role="alert"
          className="flex gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3.5 text-sm text-orange-900"
        >
          <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
          <div className="rounded-lg border border-orange-200 bg-white/80 p-2.5 text-xs text-orange-950">
            <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
          </div>
        </div>
      )}

      {isRejected && (
        <div
          role="alert"
          className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-rose-600" />
          <div className="flex-1">
            <span className="font-semibold">Hồ sơ xét tuyển không đạt yêu cầu:</span> Hồ sơ của bạn
            không đạt điều kiện xét tuyển ở đợt này. Bạn có thể xét tuyển lại trong thời gian nhận
            hồ sơ hoặc theo dõi các đợt xét tuyển tiếp theo.
            {application?.reviewerComment && (
              <div className="mt-2 rounded-lg border border-rose-200 bg-white/80 p-2.5 text-xs text-rose-950">
                <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
              </div>
            )}
            {canReapplyPanel && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={onEditSubmitted}
                  className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
                >
                  <Pencil className="mr-1.5 size-4" />
                  Chỉnh sửa & nộp lại hồ sơ
                </Button>
                <span className="text-xs text-rose-700">
                  (Nộp lại trên cùng hồ sơ, kết quả cũ được giữ trong lịch sử)
                </span>
              </div>
            )}
          </div>
        </div>
      )}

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
                  allDeclared
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-blue-200/80 bg-blue-50 text-blue-700'
                }`}
              >
                {allDeclared && <Check className="size-3" strokeWidth={3} />}
                Đã khai báo {declaredCount}/{applicationCriteria.length}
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
              const approvedIds = (application?.selections ?? [])
                .flatMap((s: any) => s.items ?? [])
                .filter((item: any) => item.reviewStatus === 'APPROVED')
                .map((item: any) => String(item.sourceAchievementId ?? ''));
              return (
                <AchievementSelector
                  key={criterion.code}
                  criterion={criterion}
                  cycleId={cycleId}
                  achievements={effectiveAchievements}
                  disabled={readOnly || !criterion.requiresStudentSelection}
                  immutableIds={approvedIds}
                  selectedIds={selections[criterion.code] ?? []}
                  isExpanded={Boolean(expandedCriteria[criterion.code])}
                  onToggleExpand={() => onToggleExpand(criterion.code)}
                  onChange={(ids) => onSelect(criterion.code, ids)}
                  supplement={
                    supplement && !readOnly
                      ? { comments: supplement.comments, evidenceCount: supplement.evidenceCount }
                      : null
                  }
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
