'use client';

import { AlertCircle, Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import {
  type ApplicationFormData,
  ApplicationFormFields,
} from '@/features/achievements/components/application-form-fields';
import {
  scrollToStepperTop,
  STEP_LABEL_BY_ID,
  STEP_LABELS,
  STEP_NUMBER_BY_ID,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { SupplementGroup } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { StudyPlanForm } from '@/features/achievements/components/study-plan-form';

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
              return (
                <li key={label} className="min-w-0">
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
                        {isActive
                          ? 'Đang thực hiện'
                          : isCompleted
                            ? 'Hoàn thành'
                            : `Bước ${stepNum}`}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Mobile Compact Progress Bar & Quick Step Switcher */}
          <div className="space-y-2 md:hidden">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900">
                Bước {step}/4:{' '}
                <span className="text-accent font-semibold">{STEP_LABELS[step - 1]}</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {Math.round((step / 4) * 100)}%
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-accent h-full rounded-full transition-all duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>

            {/* Quick Step Buttons for Completed Steps */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-1">
              {STEP_LABELS.map((label, idx) => {
                const stepNum = idx + 1;
                const isActive = step === stepNum;
                const isCompleted = step > stepNum || submitted;
                const canNavigate = submitted || stepNum < step;

                return (
                  <button
                    key={label}
                    type="button"
                    disabled={!canNavigate}
                    onClick={() => {
                      if (canNavigate) {
                        onSelectStep(stepNum as ApplicationStep);
                        scrollToStepperTop();
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isActive
                        ? 'bg-accent font-semibold text-white shadow-2xs'
                        : isCompleted
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : 'cursor-not-allowed bg-transparent text-slate-300'
                    }`}
                  >
                    <span>{isCompleted && !isActive ? '✓' : stepNum}</span>
                    <span className="max-w-[80px] truncate">{label}</span>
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
          <div
            role="region"
            aria-label="Thông tin bản nháp hồ sơ"
            className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-bold text-blue-950">
                Hồ sơ Kỹ sư tài năng — Bạn đang thực hiện hồ sơ này
              </p>
              <p className="mt-1 text-blue-800">
                Đang làm tới:{' '}
                <strong className="font-semibold text-blue-950">
                  {application.currentStepId
                    ? (STEP_LABEL_BY_ID[application.currentStepId] ?? STEP_LABELS[step - 1])
                    : STEP_LABELS[step - 1]}
                </strong>
                {lastSavedAt && (
                  <span className="ml-2 text-blue-700">
                    • Lưu lần cuối:{' '}
                    <strong className="font-semibold text-blue-900">
                      {new Intl.DateTimeFormat('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      }).format(new Date(lastSavedAt))}
                    </strong>
                  </span>
                )}
              </p>
            </div>
            {application.currentStepId &&
              STEP_NUMBER_BY_ID[application.currentStepId] &&
              STEP_NUMBER_BY_ID[application.currentStepId] !== step && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onResumeStep(STEP_NUMBER_BY_ID[application.currentStepId!]);
                    scrollToStepperTop();
                  }}
                  className="shrink-0 cursor-pointer border-blue-300 bg-white font-semibold text-blue-800 hover:bg-blue-100"
                >
                  Tiếp tục hồ sơ ({STEP_LABEL_BY_ID[application.currentStepId]})
                </Button>
              )}
          </div>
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

      {message?.error && (
        <div role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">
          {message.text}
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
          {/* Expand / Collapse All Quick Toolbar */}
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-slate-500">
              Danh sách {applicationCriteria.length} tiêu chí xét tuyển:
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExpandAllCriteria}
                className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                Mở rộng tất cả
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onCollapseAllCriteria}
                className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                Thu gọn tất cả
              </Button>
            </div>
          </div>

          <div className="grid gap-3">
            {applicationCriteria.map((criterion) => {
              const supplement = supplementGroups.find(
                (group) => group.criterionCode === criterion.code,
              );
              return (
                <AchievementSelector
                  key={criterion.code}
                  criterion={criterion}
                  cycleId={cycleId}
                  achievements={effectiveAchievements}
                  disabled={readOnly || !criterion.requiresStudentSelection}
                  immutableIds={(application?.selections ?? [])
                    .flatMap((selection: any) => selection.items ?? [])
                    .filter((item: any) => item.reviewStatus === 'APPROVED')
                    .map((item: any) => String(item.sourceAchievementId ?? ''))}
                  selectedIds={selections[criterion.code] ?? []}
                  isExpanded={Boolean(expandedCriteria[criterion.code])}
                  onToggleExpand={() => onToggleExpand(criterion.code)}
                  onChange={(ids) => onSelect(criterion.code, ids)}
                  supplement={
                    supplement && !readOnly
                      ? {
                          comments: supplement.comments,
                          evidenceCount: supplement.evidenceCount,
                        }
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
          studentName={applicationForm.fullName || studentProfile?.name || ''}
          studentCode={applicationForm.studentCode || studentProfile?.studentCode || ''}
          showValidationErrors={showFormErrors}
        />
      )}
    </div>
  );
}
