'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect, useReducer, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { type PreviewFile } from '@/components/ui/file-preview-modal';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { useStepperData } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-data';
import { useStepperEffects } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-effects';
import { useStepperMutations } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-mutations';
import { useStepperSubmit } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-submit';
import { scrollToStepperTop } from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import { clearDraftEditState } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import {
  applicationScreenReducer,
  initialScreenState,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-screen';
import type { CachedApplicationDraft } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { StepperCriteriaPanel } from '@/features/achievements/components/student-application-stepper/ui/stepper-criteria-panel';
import { StepperFooter } from '@/features/achievements/components/student-application-stepper/ui/stepper-footer';
import { StepperForm } from '@/features/achievements/components/student-application-stepper/ui/stepper-form';
import { StepperOverlays } from '@/features/achievements/components/student-application-stepper/ui/stepper-overlays';
import { StepperPageHead } from '@/features/achievements/components/student-application-stepper/ui/stepper-page-head';
import { StepperReview } from '@/features/achievements/components/student-application-stepper/ui/stepper-review';
import { StepperTopActions } from '@/features/achievements/components/student-application-stepper/ui/stepper-top-actions';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import { blockedReasonMessage } from '@/features/achievements/lib/student-application-state';
import { shouldShowApplicationCriteriaPanel } from '@/features/achievements/lib/student-application-view-policy';
import type { StudentAchievement } from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { useUiStore } from '@/stores/ui.store';

export interface StudentApplicationStepperProps {
  achievements: StudentAchievement[];
  /**
   * Opens one exact attempt read-only. Without it the screen loads the current
   * attempt of the cycle, which is the only one that may be edited or submitted.
   */
  applicationId?: string;
  backButton?: ReactNode;
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  onApplicationChanged: () => Promise<void>;
}

export type { CachedApplicationDraft };

// Màn hình nộp hồ sơ của sinh viên (đã tách logic ra hooks/lib/ui trong
// ./student-application-stepper). Component này chỉ điều phối + render khung.
export function StudentApplicationStepper({
  applicationId,
  backButton,
  cycleId,
  achievements,
  initialTab = 'CRITERIA_INFO',
  onApplicationChanged,
}: StudentApplicationStepperProps) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const setBottomNavHidden = useUiStore((s) => s.setBottomNavHidden);

  useEffect(() => {
    setBottomNavHidden(true);
    return () => setBottomNavHidden(false);
  }, [setBottomNavHidden]);

  const urlTabParam = searchParams.get('tab');
  const resolvedInitialTab: 'CRITERIA_INFO' | 'APPLY_STEPPER' =
    urlTabParam === 'CRITERIA_INFO' || urlTabParam === 'APPLY_STEPPER' ? urlTabParam : initialTab;

  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(resolvedInitialTab);
  const [expandedCriteria, setExpandedCriteria] = useState<Record<string, boolean>>({});
  const [showFormErrors, setShowFormErrors] = useState(false);
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);
  // Sinh viên sửa hồ sơ ĐÃ nộp để nộp lại: mặc định vẫn chỉ xem, chỉ mở
  // sửa khi bấm nút "Chỉnh sửa hồ sơ" (giảng viên sẽ thấy nhãn "Nộp lại").
  const [editingSubmitted, setEditingSubmitted] = useState(false);
  // Thành tích đã có kết quả được chủ động chọn duyệt lại (kể cả không sửa).
  const [explicitResubmitIds, setExplicitResubmitIds] = useState<string[]>([]);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfPreviewFile, setPdfPreviewFile] = useState<PreviewFile | null>(null);
  // Tài liệu đang xem trước ở bước kiểm tra: chỉ hiện 1 lá đơn tại 1 thời điểm.
  const [previewDoc, setPreviewDoc] = useState<'LETTER' | 'STUDY_PLAN'>('LETTER');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const prevInitialTabRef = useRef(initialTab);
  useEffect(() => {
    if (prevInitialTabRef.current !== initialTab) {
      prevInitialTabRef.current = initialTab;
      if (initialTab) {
        setActiveTab(initialTab);
      }
    }
  }, [initialTab]);

  useEffect(() => {
    const rawStep = Number(searchParams.get('step'));
    if (rawStep === 1 || rawStep === 2 || rawStep === 3 || rawStep === 4) {
      dispatch({ step: rawStep, type: 'step' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { applicationForm, draftRevision, message, selections, step, studyPlan, submissionMethod } =
    screen;

  useEffect(() => {
    syncWorkspaceQueryParam('tab', activeTab, 'CRITERIA_INFO');
  }, [activeTab]);

  useEffect(() => {
    syncWorkspaceQueryParam('step', activeTab === 'APPLY_STEPPER' ? String(step) : null, '1');
  }, [activeTab, step]);

  const data = useStepperData({
    achievements,
    applicationForm,
    applicationId,
    cycleId,
    editingSubmitted,
    selections,
    studyPlan,
    submissionMethod,
  });

  const mutations = useStepperMutations({
    applicationPayload: data.applicationPayload,
    cycleId,
    dispatch,
    draftCacheKey: data.draftCacheKey,
    draftRevision,
    onApplicationChanged,
    setActiveTab,
    setLastSavedAt,
    setShowWithdrawConfirm,
    step,
    user: data.user,
  });

  const submit = useStepperSubmit({
    application: data.application,
    applicationForm,
    applicationPayload: data.applicationPayload,
    cycle: data.cycle,
    cycleId,
    dispatch,
    draftRevision,
    effectiveAchievements: data.effectiveAchievements,
    explicitResubmitIds,
    isIntakeBlocked: data.isIntakeBlocked,
    isSubmittingApplication,
    onApplicationChanged,
    payloadSelections: data.payloadSelections,
    readOnly: data.readOnly,
    refreshAfterIntakePause: mutations.refreshAfterIntakePause,
    refreshAfterSubmitConflict: mutations.refreshAfterSubmitConflict,
    saveDraftPending: mutations.saveDraftMutation.isPending,
    selectedEvidencePending: data.selectedEvidencePending,
    setEditingSubmitted,
    setExpandedCriteria,
    setExplicitResubmitIds,
    setIsExportingPdf,
    setIsSubmittingApplication,
    setShowFormErrors,
    step,
    submitMutation: mutations.submitMutation,
    submitted: data.submitted,
    validation: data.validation,
  });

  useStepperEffects({
    activeTab,
    application: data.application,
    applicationForm,
    applicationQueryIsSuccess: data.applicationQuery.isSuccess,
    canEditSubmitted: data.canEditSubmitted,
    cycle: data.cycle,
    cycleId,
    dispatch,
    draftCacheKey: data.draftCacheKey,
    draftRevision,
    editingSubmitted,
    explicitResubmitIds,
    setExplicitResubmitIds,
    isHistory: data.isHistory,
    prefill: data.prefill,
    profileIsLoading: data.profileQuery.isLoading,
    readOnly: data.readOnly,
    screenInitialized: screen.initialized,
    selections,
    setActiveTab,
    setEditingSubmitted,
    setExpandedCriteria,
    step,
    studentProfile: data.studentProfile,
    studyPlan,
    submissionMethod,
    viewInitialStep: data.viewState?.initialStep,
    viewProfileBlocked: data.viewState?.profileBlocked,
  });

  const cycle = data.cycle;
  const application = data.application;
  const viewState = data.viewState;
  const readOnly = data.readOnly;

  useEffect(() => {
    if (application?.lastSavedAt) {
      setLastSavedAt(application.lastSavedAt);
    }
  }, [application?.lastSavedAt]);

  if (data.applicationQuery.isError || (data.cycleQuery.isError && !cycle)) {
    const queryErrorCode = mutations.apiErrorCode(data.applicationQuery.error);
    const blockedText =
      queryErrorCode === 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT'
        ? (blockedReasonMessage(queryErrorCode) ?? 'Không thể nộp hồ sơ đợt này.')
        : null;
    return (
      <div
        role="alert"
        className="border-danger-soft bg-danger-soft text-danger rounded-xl border p-4 text-sm"
      >
        {backButton}
        <p>{blockedText ?? 'Không tải được hồ sơ. Vui lòng tải lại trang.'}</p>
        {blockedText && (
          <p className="mt-1 text-xs opacity-80">Hồ sơ lịch sử vẫn xem được ở mục Hồ sơ của tôi.</p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 cursor-pointer border-slate-300"
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() });
            void data.applicationQuery.refetch();
          }}
        >
          Tải lại
        </Button>
      </div>
    );
  }

  if (data.loading || !cycle || !viewState) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <ApplicationSkeleton />
        </div>
      </div>
    );
  }

  const submissionDate = data.submissionDate;

  const handleShowSavedPdf = () => {
    const pdfId = application?.applicationPdfFileId;
    if (!pdfId) {
      return;
    }
    setPdfPreviewFile({
      fileId: pdfId,
      originalName: `Don_dang_ky_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
      url: `${apiClient.defaults.baseURL}/achievement-evidence/${pdfId}/download`,
    });
  };

  return (
    <div data-application-stepper="" className="space-y-6">
      <StepperPageHead
        actions={
          <StepperTopActions
            activeTab={activeTab}
            application={application}
            canReapply={data.canReapply}
            cycleId={cycleId}
            isRejected={data.isRejected}
            isSupplementMode={data.isSupplementMode}
            onReapply={() => mutations.reapplyMutation.mutate()}
            profileIsLoading={data.profileQuery.isLoading}
            reapplyPending={mutations.reapplyMutation.isPending}
            requiresCriteriaResubmission={data.requiresCriteriaResubmission}
            setActiveTab={setActiveTab}
            statusPresentation={viewState.statusPresentation}
            submitted={data.submitted}
          />
        }
        backButton={backButton}
        blockedReasonCode={viewState.blockedReasonCode}
        cycle={cycle}
        cycleClosed={data.cycleClosed}
        isIntakePaused={data.isIntakePaused}
        isViewingSubmitted={data.isViewingSubmitted}
        requiresCriteriaResubmission={data.requiresCriteriaResubmission}
        submissionDate={submissionDate}
      />

      <div className="w-full">
        {/* Page Body */}
        <div className="space-y-6">
          {shouldShowApplicationCriteriaPanel({
            activeTab,
            isHistory: data.isHistory,
            profileBlocked: viewState?.profileBlocked === true,
          }) ? (
            <StepperCriteriaPanel
              criteria={data.orderedCriteria}
              cycle={cycle}
              expandedCriteria={expandedCriteria}
              hasClass={data.hasClass}
              hasDob={data.hasDob}
              hasPhone={data.hasPhone}
              mandatoryCount={data.mandatoryCount}
              onToggleCriterion={(code) =>
                setExpandedCriteria((prev) => ({ ...prev, [code]: !prev[code] }))
              }
              profileBlocked={viewState?.profileBlocked === true}
              profileIsLoading={data.profileQuery.isLoading}
            />
          ) : (
            /* Application Stepper Form (3 Steps) */
            <div
              className={`space-y-6 ${
                !(data.isViewingSubmitted && !editingSubmitted) && !(readOnly && step >= 4)
                  ? 'pb-20 lg:pb-0'
                  : ''
              }`}
            >
              <StepperForm
                application={application}
                applicationCriteria={data.applicationCriteria}
                applicationForm={applicationForm}
                cycle={cycle}
                cycleClosed={data.cycleClosed}
                cycleId={cycleId}
                editingSubmitted={editingSubmitted}
                effectiveAchievements={data.effectiveAchievements}
                expandedCriteria={expandedCriteria}
                isRejected={data.isRejected}
                canReapplyPanel={data.canReapplyPanel}
                isSupplementMode={data.isSupplementMode}
                isViewingSubmitted={data.isViewingSubmitted}
                lastSavedAt={lastSavedAt}
                message={message}
                missingMandatoryCriteria={data.missingMandatory}
                onCollapseAllCriteria={() => setExpandedCriteria({})}
                onEditSubmitted={() => {
                  setEditingSubmitted(true);
                  dispatch({ step: 2, type: 'step' });
                  scrollToStepperTop();
                }}
                onExpandAllCriteria={() => {
                  const all: Record<string, boolean> = {};
                  data.applicationCriteria.forEach((c) => {
                    all[c.code] = true;
                  });
                  setExpandedCriteria(all);
                }}
                onFormField={(field, val) => {
                  dispatch({ field, type: 'form_field', value: val });
                }}
                onResumeStep={(resumeStep) => {
                  dispatch({ step: resumeStep, type: 'step' });
                }}
                onSelect={(criterionCode, ids) => {
                  dispatch({ criterionCode, ids, type: 'select' });
                }}
                onSelectStep={(nextStep) => {
                  dispatch({ step: nextStep, type: 'step' });
                }}
                onStudyPlan={(plan) => dispatch({ plan, type: 'study_plan' })}
                onToggleExpand={(code) =>
                  setExpandedCriteria((prev) => ({ ...prev, [code]: !prev[code] }))
                }
                prefill={data.prefill}
                readOnly={readOnly}
                selections={selections}
                showFormErrors={showFormErrors}
                step={step}
                studentProfile={data.studentProfile}
                studyPlan={studyPlan}
                submitted={data.submitted}
                supplementGroups={data.supplementGroups}
              />

              {/* BƯỚC 4: Kiểm tra và nộp */}
              {((data.isViewingSubmitted && !editingSubmitted) || step === 4) && (
                <StepperReview
                  application={application}
                  applicationForm={applicationForm}
                  canEditSubmitted={data.canEditSubmitted}
                  cycle={cycle}
                  cycleClosed={data.cycleClosed}
                  cycleId={cycleId}
                  editingSubmitted={editingSubmitted}
                  effectiveAchievements={data.effectiveAchievements}
                  explicitResubmitIds={explicitResubmitIds}
                  isExportingPdf={isExportingPdf}
                  isIntakePaused={data.isIntakePaused}
                  isSupplementMode={data.isSupplementMode}
                  isViewingSubmitted={data.isViewingSubmitted}
                  onCancelEdit={() => {
                    setEditingSubmitted(false);
                    setExplicitResubmitIds([]);
                    clearDraftEditState(data.draftCacheKey);
                    dispatch({ step: 4, type: 'step' });
                    scrollToStepperTop();
                  }}
                  onEditSubmitted={() => {
                    setEditingSubmitted(true);
                    dispatch({ step: 2, type: 'step' });
                    scrollToStepperTop();
                  }}
                  onExportPdf={(doc) => void submit.handleExportPdf(doc ?? previewDoc)}
                  onPreviewDocChange={setPreviewDoc}
                  onShowSavedPdf={handleShowSavedPdf}
                  onToggleExplicit={(id) =>
                    setExplicitResubmitIds((previous) =>
                      previous.includes(id)
                        ? previous.filter((item) => item !== id)
                        : [...previous, id],
                    )
                  }
                  previewDoc={previewDoc}
                  requiresCriteriaResubmission={data.requiresCriteriaResubmission}
                  reviewCriteria={data.reviewCriteria}
                  selections={selections}
                  statusPresentation={viewState.statusPresentation}
                  studentProfile={data.studentProfile}
                  studyPlan={studyPlan}
                  submitted={data.submitted}
                />
              )}

              <StepperFooter
                busy={submit.busy}
                editingSubmitted={editingSubmitted}
                isSubmitting={submit.isSubmitting}
                isSupplementMode={data.isSupplementMode}
                isViewingSubmitted={data.isViewingSubmitted}
                lastSavedAt={lastSavedAt}
                missingMandatoryCriteria={data.missingMandatory}
                onNext={submit.handleNext}
                onSave={() => mutations.saveDraftMutation.mutate()}
                onSelectStep={(nextStep) => {
                  dispatch({ step: nextStep, type: 'step' });
                }}
                onSubmit={() => void submit.handleSubmit()}
                onWithdrawClick={() => setShowWithdrawConfirm(true)}
                readOnly={readOnly}
                requiresCriteriaResubmission={data.requiresCriteriaResubmission}
                savePending={mutations.saveDraftMutation.isPending}
                step={step}
                submitDisabled={
                  submit.busy || data.isIntakeBlocked || data.missingMandatory.length > 0
                }
                withdrawPending={mutations.withdrawMutation.isPending}
              />
            </div>
          )}
        </div>

        <StepperOverlays
          busy={submit.busy}
          confirmImpact={submit.resubmitConfirmation?.impact}
          draftSelections={data.payloadSelections}
          invalidatesReview={submit.resubmitConfirmation?.acknowledgeInvalidation ?? false}
          isSubmitting={submit.isSubmitting}
          isWithdrawPending={mutations.withdrawMutation.isPending}
          onClosePreview={() => setPdfPreviewFile(null)}
          onCloseResubmitConfirm={submit.closeResubmitConfirmation}
          onCloseWithdraw={() => setShowWithdrawConfirm(false)}
          onConfirmResubmit={submit.confirmResubmit}
          onConfirmWithdraw={() => mutations.withdrawMutation.mutate()}
          pdfPreviewFile={pdfPreviewFile}
          showWithdrawConfirm={showWithdrawConfirm}
          submittedSelections={data.application?.selections ?? []}
        />
      </div>
    </div>
  );
}
