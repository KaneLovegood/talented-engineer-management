'use client';

import { AlertCircle, LoaderCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import type {
  AdmissionCycleType,
  CycleCreationProgramItem,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { toLocalDatetimeString } from '@/lib/utils';

import { useAdmissionCycleCreate } from './admission-cycle-create/hooks/use-admission-cycle-create';
import { CycleCreateConfirmSection } from './admission-cycle-create/ui/cycle-create-confirm-section';
import { CycleCreateStepCriteria } from './admission-cycle-create/ui/cycle-create-step-criteria';
import { CycleCreateStepDetails } from './admission-cycle-create/ui/cycle-create-step-details';
import { CycleCreateStepProgram } from './admission-cycle-create/ui/cycle-create-step-program';
import { CycleCreateStepSchedule } from './admission-cycle-create/ui/cycle-create-step-schedule';
import { CycleCreateStepType } from './admission-cycle-create/ui/cycle-create-step-type';

type CreateStep = 1 | 2 | 3 | 4 | 5 | 6;

const CREATE_STEP_STORAGE_KEY = 'admission-cycle-create:unlocked-step-v2';

function readSavedCreateStep(): CreateStep | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const raw = Number(window.sessionStorage.getItem(CREATE_STEP_STORAGE_KEY));
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4 || raw === 5 || raw === 6) {
    return raw;
  }
  return null;
}

function writeSavedCreateStep(step: CreateStep | null) {
  if (typeof window === 'undefined') {
    return;
  }
  if (step === null) {
    window.sessionStorage.removeItem(CREATE_STEP_STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(CREATE_STEP_STORAGE_KEY, String(step));
}

/**
 * Clean Google Form-style progressive Create view:
 * 5 focused single-question cards unfold one by one with smooth entrance animations,
 * concluding with a live Confirm card rendering the exact Detail View layout.
 */
export function AdmissionCycleCreateView() {
  const [highestUnlockedStep, setHighestUnlockedStep] = useState<CreateStep>(1);
  const [activeStep, setActiveStep] = useState<CreateStep>(1);
  const [shouldLoadTemplates, setShouldLoadTemplates] = useState(false);

  const form = useAdmissionCycleCreate({
    loadCriteria: highestUnlockedStep >= 3,
    loadSupplementary: highestUnlockedStep >= 2,
    loadTemplates: shouldLoadTemplates,
  });

  const [hasConfirmedType, setHasConfirmedType] = useState(Boolean(form.sourceCycleId));
  const hasRestoredStepRef = useRef(false);

  const todayMin = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return toLocalDatetimeString(d);
  }, []);

  const isStartInPast = useMemo(() => {
    if (!form.startDate) {
      return false;
    }
    const startTime = new Date(form.startDate).getTime();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return !Number.isNaN(startTime) && startTime < today.getTime();
  }, [form.startDate]);

  const isEndBeforeStart = useMemo(() => {
    if (!form.startDate || !form.endDate) {
      return false;
    }
    const startTime = new Date(form.startDate).getTime();
    const endTime = new Date(form.endDate).getTime();
    return !Number.isNaN(startTime) && !Number.isNaN(endTime) && endTime <= startTime;
  }, [form.startDate, form.endDate]);

  const isStep1Complete = Boolean(form.programId);
  const isStep2Complete = Boolean(
    hasConfirmedType && (!form.sourceCycleId || form.rosterEnrollmentIds.length > 0),
  );
  const isStep3Complete = Boolean(form.scoringRuleSetVersionId);
  const isStep4Valid = Boolean(
    form.startDate && form.endDate && !isStartInPast && !isEndBeforeStart,
  );
  const isStep5Complete = Boolean(form.name.trim());

  const scrollToStep = useCallback((step: CreateStep, block: ScrollLogicalPosition = 'nearest') => {
    setActiveStep(step);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = document.getElementById(`create-step-${step}`);
        el?.scrollIntoView({ behavior: 'smooth', block });
      });
    });
  }, []);

  const unlockAndReveal = useCallback(
    (target: CreateStep, block: ScrollLogicalPosition = 'nearest', forceScroll = false) => {
      const shouldReveal = highestUnlockedStep < target;
      if (shouldReveal) {
        setHighestUnlockedStep(target);
      }
      if (shouldReveal || forceScroll) {
        scrollToStep(target, block);
      }
    },
    [highestUnlockedStep, scrollToStep],
  );

  // Restore saved step once when draft or URL params already populated programId
  useEffect(() => {
    if (!isStep1Complete) {
      return;
    }
    if (!hasRestoredStepRef.current) {
      hasRestoredStepRef.current = true;
      const saved = readSavedCreateStep();
      let restored: CreateStep = 2;
      if (saved && saved > restored) {
        restored = saved;
      }
      if (isStep3Complete && restored < 4) {
        restored = 4;
      }
      if (restored >= 3) {
        setHasConfirmedType(true);
      }
      if (isStep3Complete && isStep4Valid && isStep5Complete && saved === 6) {
        restored = 6;
      }
      setHighestUnlockedStep(restored);
      setActiveStep(restored);
    }
  }, [isStep1Complete, isStep3Complete, isStep4Valid, isStep5Complete]);

  // Persist unlocked step while creating; clear on success
  useEffect(() => {
    if (form.createMutation.isSuccess) {
      writeSavedCreateStep(null);
      return;
    }
    if (isStep1Complete) {
      writeSavedCreateStep(highestUnlockedStep);
    }
  }, [form.createMutation.isSuccess, highestUnlockedStep, isStep1Complete]);

  const handleProgramSelect = useCallback(
    (program: CycleCreationProgramItem) => {
      form.handleProgramChange(program.id, program);
      hasRestoredStepRef.current = true;
      unlockAndReveal(2, 'nearest');
    },
    [form, unlockAndReveal],
  );

  const handleTypeSelect = useCallback(
    (nextType: AdmissionCycleType) => {
      if (nextType !== form.type) {
        form.handleTypeChange(nextType);
      }
      setHasConfirmedType(true);
      if (!form.sourceCycleId) {
        unlockAndReveal(3, 'nearest');
      }
    },
    [form, unlockAndReveal],
  );

  const handleCriteriaSelect = useCallback(
    (versionId: string) => {
      form.setScoringRuleSetVersionId(versionId);
      unlockAndReveal(4, 'nearest');
    },
    [form, unlockAndReveal],
  );

  const handleCancel = useCallback(() => {
    writeSavedCreateStep(null);
    form.handleCancel();
  }, [form]);

  const selectedCriteria = useMemo(
    () => form.availableVersions.find((v) => v.id === form.scoringRuleSetVersionId),
    [form.availableVersions, form.scoringRuleSetVersionId],
  );

  const canQuickSubmit = Boolean(
    highestUnlockedStep >= 6 &&
    isStep1Complete &&
    isStep2Complete &&
    isStep3Complete &&
    isStep4Valid &&
    isStep5Complete,
  );

  if (!form.hasCreatePermission) {
    return <AccessDeniedView />;
  }

  const progressLabel =
    highestUnlockedStep >= 6 ? 'Xác nhận' : `Câu ${Math.min(highestUnlockedStep, 5)} / 5`;

  return (
    <DriveSheetMain>
      <div>
        {/* Top Breadcrumb & Action Bar */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-3.5 dark:border-neutral-800">
            <BreadcrumbBack
              href="/dashboard/admission-cycles"
              parentLabel="Đợt xét tuyển"
              currentLabel={form.sourceCycleId ? 'Tạo đợt bổ sung' : 'Tạo mới'}
              backLabel="Quay lại danh sách đợt xét tuyển"
            />

            <div className="flex shrink-0 items-center gap-2">
              <span className="bg-drive-bg hidden h-8 items-center rounded-full px-3 text-xs font-semibold text-slate-600 sm:inline-flex dark:bg-neutral-800 dark:text-neutral-300">
                {progressLabel}
              </span>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                disabled={form.createMutation.isPending}
                onClick={handleCancel}
                className="h-9 px-3.5 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
              >
                Hủy
              </Button>
              {highestUnlockedStep >= 6 && (
                <Button
                  type="submit"
                  form="create-cycle-form"
                  variant="drive-primary"
                  shape="pill"
                  disabled={form.createMutation.isPending || !canQuickSubmit}
                  className="h-9 px-4 text-xs font-medium shadow-xs sm:h-10 sm:px-6 sm:text-sm"
                >
                  {form.createMutation.isPending && (
                    <LoaderCircle className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />
                  )}
                  {form.createMutation.isPending ? 'Đang tạo...' : 'Tạo đợt xét duyệt'}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Minimal Google Forms Vertical Column */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-16 sm:px-6 lg:px-8">
          {form.errorMessage && (
            <div
              role="alert"
              className="mx-auto mb-4 flex max-w-[680px] items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{form.errorMessage}</span>
            </div>
          )}

          <form id="create-cycle-form" onSubmit={form.handleSubmit} className="space-y-6">
            <div className="mx-auto flex max-w-[680px] flex-col gap-3.5">
              {/* Google Form Title Banner Card */}
              <div className="border-t-drive-blue rounded-xl border border-t-[5px] border-slate-200/80 bg-white px-5 py-4 shadow-2xs sm:px-6 dark:border-neutral-800 dark:border-t-blue-500 dark:bg-neutral-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
                    {form.sourceCycleId ? 'Tạo đợt xét bổ sung' : 'Tạo đợt xét duyệt mới'}
                  </h1>
                  <span className="bg-drive-bg rounded-full px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-300">
                    {form.academicYear}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
                  Chọn lần lượt từng mục bên dưới.
                </p>
              </div>

              {/* Câu 1: Chương trình áp dụng (Server-side search + lọc Khóa + tự thu gọn) */}
              <CycleCreateStepProgram
                isActive={activeStep === 1}
                isCompleted={isStep1Complete}
                onSelectProgram={handleProgramSelect}
                picker={form.programPicker}
                programId={form.programId}
                selectedSummary={form.selectedProgramDisplay}
              />

              {/* Câu 2: Loại đợt xét duyệt */}
              {highestUnlockedStep >= 2 && (
                <CycleCreateStepType
                  hasConfirmedType={hasConfirmedType}
                  isActive={activeStep === 2}
                  isCompleted={isStep2Complete}
                  isNextUnlocked={highestUnlockedStep >= 3}
                  onContinueFromSupplementary={() => unlockAndReveal(3, 'nearest')}
                  onRefetchSupplementary={() => void form.sourceApplications.refetch()}
                  onRosterSelectionChange={form.setRosterEnrollmentIds}
                  onSelectType={handleTypeSelect}
                  rosterEnrollmentIds={form.rosterEnrollmentIds}
                  sourceCycleId={form.sourceCycleId}
                  supplementaryCandidates={form.supplementaryCandidates}
                  supplementaryIsError={form.sourceApplications.isError}
                  supplementaryIsPending={form.sourceApplications.isPending}
                  type={form.type}
                />
              )}

              {/* Câu 3: Bộ tiêu chí áp dụng */}
              {highestUnlockedStep >= 3 && (
                <CycleCreateStepCriteria
                  availableVersions={form.availableVersions}
                  criteriaSearch={form.criteriaSearch}
                  errorMessage={form.optionsErrorMessage}
                  filteredVersions={form.filteredVersions}
                  isActive={activeStep === 3}
                  isCompleted={isStep3Complete}
                  isError={form.isOptionsError}
                  isRefreshing={form.isRefreshing}
                  isWarning={highestUnlockedStep >= 4 && !isStep3Complete}
                  onCriteriaSearchChange={form.setCriteriaSearch}
                  onRefreshOptions={() => void form.handleRefreshOptions()}
                  onSelectVersion={handleCriteriaSelect}
                  scoringCreateHref={form.scoringCreateHref}
                  scoringRuleSetVersionId={form.scoringRuleSetVersionId}
                  selectedProgram={form.selectedProgram}
                  type={form.type}
                />
              )}

              {/* Câu 4: Lịch nhận hồ sơ + Đồng hồ Casio M3 */}
              {highestUnlockedStep >= 4 && (
                <CycleCreateStepSchedule
                  endDate={form.endDate}
                  isActive={activeStep === 4}
                  isCompleted={highestUnlockedStep >= 5 && isStep4Valid}
                  isEndBeforeStart={isEndBeforeStart}
                  isNextUnlocked={highestUnlockedStep >= 5}
                  isStartInPast={isStartInPast}
                  minStartDate={todayMin}
                  onContinue={() => unlockAndReveal(5, 'nearest', true)}
                  onEndDateChange={form.setEndDate}
                  onStartDateChange={form.setStartDate}
                  startDate={form.startDate}
                />
              )}

              {/* Câu 5: Tên đợt & thông tin bổ sung */}
              {highestUnlockedStep >= 5 && (
                <CycleCreateStepDetails
                  admissionFormTemplates={form.admissionFormTemplates}
                  allowPaperSubmission={form.allowPaperSubmission}
                  applicationFormTemplateId={form.applicationFormTemplateId}
                  description={form.description}
                  isActive={activeStep === 5}
                  isCompleted={highestUnlockedStep >= 6 && isStep5Complete}
                  isConfirmUnlocked={highestUnlockedStep >= 6}
                  isLoadingTemplates={form.isLoadingTemplates}
                  isQuotaBelowProgram={form.isQuotaBelowProgram}
                  isRosterCycle={form.isRosterCycle}
                  isTemplatesError={form.isTemplatesError}
                  name={form.name}
                  onAllowPaperSubmissionChange={form.setAllowPaperSubmission}
                  onApplicationFormTemplateChange={form.setApplicationFormTemplateId}
                  onDescriptionChange={form.setDescription}
                  onExpandTemplates={() => setShouldLoadTemplates(true)}
                  onNameChange={(value) => {
                    form.setName(value);
                    form.setIsNameCustomized(true);
                  }}
                  onQuotaChange={form.setQuota}
                  onRetryTemplates={form.refetchTemplates}
                  onShowConfirm={() => unlockAndReveal(6, 'start', true)}
                  onStudyPlanTemplateChange={form.setStudyPlanTemplateId}
                  programQuota={form.programQuota}
                  quota={form.quota}
                  studyPlanTemplateId={form.studyPlanTemplateId}
                  studyPlanTemplates={form.studyPlanTemplates}
                  templatesErrorMessage={form.templatesErrorMessage}
                />
              )}
            </div>

            {/* Bước cuối: Xác nhận (= Chính là Form Xem chi tiết!) */}
            {highestUnlockedStep >= 6 && (
              <div className="mx-auto max-w-[1280px]">
                <CycleCreateConfirmSection
                  academicYear={form.academicYear}
                  admissionFormTemplates={form.admissionFormTemplates}
                  allowPaperSubmission={form.allowPaperSubmission}
                  applicationFormTemplateId={form.applicationFormTemplateId}
                  description={form.description}
                  endDate={form.endDate}
                  isEndBeforeStart={isEndBeforeStart}
                  isRosterCycle={form.isRosterCycle}
                  isStartInPast={isStartInPast}
                  isSubmitting={form.createMutation.isPending}
                  name={form.name}
                  onCancel={handleCancel}
                  onJumpToStep={(step) => scrollToStep(step, 'start')}
                  quota={form.quota}
                  rosterCount={form.rosterEnrollmentIds.length}
                  selectedCriteria={selectedCriteria}
                  selectedProgram={form.selectedProgram}
                  sourceCycleId={form.sourceCycleId}
                  startDate={form.startDate}
                  studyPlanTemplateId={form.studyPlanTemplateId}
                  studyPlanTemplates={form.studyPlanTemplates}
                  type={form.type}
                />
              </div>
            )}
          </form>
        </div>
      </div>
    </DriveSheetMain>
  );
}
