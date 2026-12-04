'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { type Dispatch, type SetStateAction, useState } from 'react';

import {
  saveApplicationDraft,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import {
  scrollToStepperTop,
  STEP_ID_BY_NUMBER,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type {
  ApplicationScreenAction,
  ApplicationStep,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import {
  addedImpactLines,
  describeResubmissionImpact,
  invalidatedImpactLines,
  mergeServerResubmissionImpact,
  type ResubmissionImpactLine,
} from '@/features/achievements/lib/application-resubmission';
import { blockedReasonMessage } from '@/features/achievements/lib/student-application-state';
import {
  type ApplicationValidationIssue,
  findBlockingIssueForStep,
  findFirstBlockingIssue,
} from '@/features/achievements/lib/student-application-validation';
import { shouldValidateApplicationStep } from '@/features/achievements/lib/student-application-view-policy';
import type {
  StudentAchievement,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseStepperSubmitArgs {
  application: any;
  applicationForm: Partial<ApplicationFormData>;
  applicationPayload: {
    applicationForm: Record<string, unknown>;
    applicationPdfFileId?: string;
    selections: Array<{ criterionCode: string; achievementIds: string[] }>;
    studyPlan: StudyPlanData;
    submissionMethod: 'ONLINE' | 'PAPER';
  };
  cycle: any;
  cycleId: string;
  dispatch: Dispatch<ApplicationScreenAction>;
  /** Revision of the form being edited, not of the latest refetch. */
  draftRevision: number | undefined;
  effectiveAchievements: StudentAchievement[];
  explicitResubmitIds: string[];
  isIntakeBlocked: boolean;
  isSubmittingApplication: boolean;
  onApplicationChanged: () => Promise<void>;
  payloadSelections: Array<{ criterionCode: string; achievementIds: string[] }>;
  readOnly: boolean;
  refreshAfterIntakePause: () => void;
  refreshAfterSubmitConflict: () => Promise<void>;
  saveDraftPending: boolean;
  selectedEvidencePending: boolean;
  setEditingSubmitted: (value: boolean) => void;
  setExpandedCriteria: Dispatch<SetStateAction<Record<string, boolean>>>;
  setIsExportingPdf: (value: boolean) => void;
  setIsSubmittingApplication: (value: boolean) => void;
  setShowFormErrors: (value: boolean) => void;
  setExplicitResubmitIds: (value: string[]) => void;
  step: ApplicationStep;
  submitMutation: {
    isPending: boolean;
    mutateAsync: (input?: {
      pdfFileId?: string;
      resubmitAchievementIds?: string[];
      acknowledgeInvalidation?: boolean;
    }) => Promise<any>;
  };
  submitted: boolean;
  validation: Parameters<typeof findBlockingIssueForStep>[0];
}

// Điều hướng bước + nộp hồ sơ + xuất PDF, tách từ student-application-stepper.tsx.
export function useStepperSubmit({
  application,
  applicationForm,
  applicationPayload,
  cycle,
  cycleId,
  dispatch,
  draftRevision,
  effectiveAchievements,
  explicitResubmitIds,
  isIntakeBlocked,
  isSubmittingApplication,
  onApplicationChanged,
  payloadSelections,
  readOnly,
  refreshAfterIntakePause,
  refreshAfterSubmitConflict,
  saveDraftPending,
  selectedEvidencePending,
  setEditingSubmitted,
  setExpandedCriteria,
  setExplicitResubmitIds,
  setIsExportingPdf,
  setIsSubmittingApplication,
  setShowFormErrors,
  step,
  submitMutation,
  submitted,
  validation,
}: UseStepperSubmitArgs) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [savingStep, setSavingStep] = useState(false);
  const [resubmitConfirmation, setResubmitConfirmation] = useState<{
    impact: ResubmissionImpactLine[];
    acknowledgeInvalidation: boolean;
  } | null>(null);

  const isSubmitting = isSubmittingApplication || submitMutation.isPending;
  const busy = isSubmitting || saveDraftPending || savingStep || selectedEvidencePending;

  /** Sends the student to the step that blocks them and reveals the relevant criterion. */
  const reportBlockingIssue = (issue: ApplicationValidationIssue) => {
    dispatch({ message: { error: true, text: issue.message }, type: 'message' });
    dispatch({ step: issue.step, type: 'step' });
    if (issue.criterionCode) {
      setExpandedCriteria((previous) => ({ ...previous, [issue.criterionCode!]: true }));
    }
    if (issue.step === 1 || issue.step === 3) {
      setShowFormErrors(true);
    }
    notification.error(issue.message);
    scrollToStepperTop();
  };

  const handleNext = () => {
    if (busy || step === 4) {
      return;
    }
    // Only the step being left is checked here.
    const issue = shouldValidateApplicationStep({ readOnly })
      ? findBlockingIssueForStep(validation, step)
      : null;
    if (issue) {
      reportBlockingIssue(issue);
      return;
    }
    setShowFormErrors(false);
    const nextStep = (step + 1) as ApplicationStep;
    dispatch({ step: nextStep, type: 'step' });
    scrollToStepperTop();

    if (!readOnly && application?.id && application.status === 'DRAFT') {
      setSavingStep(true);
      const nextStepId = STEP_ID_BY_NUMBER[nextStep];
      void saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId: nextStepId,
        expectedDraftRevision: draftRevision,
      })
        .then((savedApp) => {
          if (typeof savedApp.draftRevision === 'number') {
            dispatch({ draftRevision: savedApp.draftRevision, type: 'draft_revision' });
          }
          queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
          void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
        })
        .catch(() => {
          // Bỏ qua lỗi ngầm khi tự động đồng bộ bước
        })
        .finally(() => {
          setSavingStep(false);
        });
    }
  };

  const handleExportPdf = async (targetDoc: 'LETTER' | 'STUDY_PLAN' = 'LETTER') => {
    try {
      setIsExportingPdf(true);
      const isLetter = targetDoc === 'LETTER';
      const targetElementId = isLetter ? 'kstn-application-letter' : 'kstn-study-plan-document';
      const targetElement = document.getElementById(targetElementId);

      if (!targetElement) {
        notification.error(
          isLetter
            ? 'Không tìm thấy nội dung đơn xin xét tuyển để xuất PDF.'
            : 'Không tìm thấy nội dung kế hoạch học tập để xuất PDF.',
        );
        return;
      }

      const safeCode = (applicationForm.studentCode || 'SV').replace(/[/\\?%*:|"<>]/g, '-');
      const fileName = isLetter
        ? `Don_xin_xet_tuyen_KSTN_${safeCode}.pdf`
        : `Ke_hoach_hoc_tap_KSTN_${safeCode}.pdf`;

      const { download } = await exportApplicationAndStudyPlanPdf([targetElement], fileName);
      download();
      notification.success(
        isLetter
          ? 'Đã xuất và tải xuống file PDF đơn xin xét tuyển.'
          : 'Đã xuất và tải xuống file PDF kế hoạch học tập.',
      );
    } catch {
      notification.error('Không thể xuất file PDF. Vui lòng thử lại.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const isIntakePausedError = (error: unknown): boolean =>
    (error as { response?: { data?: { code?: string } } })?.response?.data?.code ===
    'CYCLE_INTAKE_PAUSED';

  async function handleSubmit() {
    if (busy) {
      return;
    }

    if (readOnly) {
      notification.error(
        cycle?.status === 'IN_PROGRESS'
          ? 'Hồ sơ này không còn ở trạng thái có thể nộp.'
          : 'Đợt xét tuyển đã kết thúc. Không thể nộp hoặc bổ sung hồ sơ.',
      );
      return;
    }

    // Only a first submission is blocked by a pause. A supplement or a criteria
    // correction keeps working because the record already reached intake.
    if (isIntakeBlocked) {
      notification.error('Đợt xét tuyển đang tạm dừng nhận hồ sơ mới.');
      return;
    }

    // Everything is re-checked here in step order, so data changed after
    // navigating away cannot slip through.
    const issue = findFirstBlockingIssue(validation);
    if (issue) {
      reportBlockingIssue(issue);
      return;
    }

    // Cho sinh viên xem tiêu chí vừa bổ sung và kết quả duyệt bị ảnh hưởng trước khi gửi.
    if (application && submitted) {
      const preview = describeResubmissionImpact({
        achievements: effectiveAchievements,
        application,
        criteria: cycle?.criteria,
        draftSelections: payloadSelections,
        explicitResubmitIds,
      });
      const hasInvalidatedLines = invalidatedImpactLines(preview).length > 0;
      if (hasInvalidatedLines || addedImpactLines(preview).length > 0) {
        const hasApplicationDecision = ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(
          application.status,
        );
        setResubmitConfirmation({
          impact: preview,
          acknowledgeInvalidation: hasInvalidatedLines || hasApplicationDecision,
        });
        return;
      }
    }

    await runSubmit();
  }

  async function runSubmit(acknowledgeInvalidation = false) {
    if (busy) {
      return;
    }
    setResubmitConfirmation(null);
    setIsSubmittingApplication(true);
    dispatch({ message: null, type: 'message' });

    let generatedPdfFileId = application?.applicationPdfFileId || undefined;
    const hiddenDocs = Array.from(
      document.querySelectorAll<HTMLElement>(
        '#kstn-combined-application-document [data-preview-doc].hidden',
      ),
    );
    hiddenDocs.forEach((doc) => {
      doc.classList.remove('hidden');
    });

    try {
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      const elementsToExport = [letterEl, planEl].filter(Boolean) as HTMLElement[];
      if (elementsToExport.length > 0) {
        const { file: pdfFile } = await exportApplicationAndStudyPlanPdf(
          elementsToExport,
          `Ho_so_xet_tuyen_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
        );
        // Keep under the 10MB Multer limit.
        if (pdfFile.size <= 9.5 * 1024 * 1024) {
          const uploaded = await uploadAchievementAttachment(pdfFile);
          generatedPdfFileId = uploaded.id;
        } else {
          console.warn(`PDF size ${pdfFile.size} exceeds safe limit, skipping auto-upload.`);
        }
      }
    } catch (pdfError) {
      console.warn('Could not auto-generate PDF file on submit:', pdfError);
    } finally {
      hiddenDocs.forEach((doc) => {
        doc.classList.add('hidden');
      });
    }

    try {
      const submittedApp = await submitMutation.mutateAsync({
        pdfFileId: generatedPdfFileId,
        resubmitAchievementIds: explicitResubmitIds.length > 0 ? explicitResubmitIds : undefined,
        acknowledgeInvalidation: acknowledgeInvalidation || undefined,
      });
      setEditingSubmitted(false);
      setExplicitResubmitIds([]);
      dispatch({ step: 4, type: 'step' });
      await onApplicationChanged();
      notification.success(
        submitted ? 'Đã nộp lại hồ sơ cho giảng viên.' : 'Đã nộp hồ sơ xét tuyển thành công!',
      );
      scrollToStepperTop();
      router.push(
        `/dashboard/applications?id=${encodeURIComponent(submittedApp?.id || cycleId)}&cycleId=${encodeURIComponent(cycleId)}`,
      );
    } catch (error: unknown) {
      const response = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const code = response?.code as string | undefined;
      // Conflict revision: tải lại dữ liệu có kiểm soát, không tự gửi lại.
      if (
        code === 'APPLICATION_SUBMISSION_CHANGED' ||
        code === 'APPLICATION_REVIEW_CHANGED' ||
        code === 'CYCLE_CRITERIA_VERSION_CONFLICT' ||
        code === 'APPLICATION_STATUS_CONFLICT'
      ) {
        await refreshAfterSubmitConflict();
        const conflictText =
          'Hồ sơ vừa thay đổi ở nơi khác. Vui lòng tải lại trang để xem bản mới nhất trước khi nộp lại.';
        dispatch({ message: { error: true, text: conflictText }, type: 'message' });
        notification.error(conflictText);
        return;
      }
      // Server yêu cầu xác nhận hủy hiệu lực: mở modal với danh sách server trả
      // kèm các tiêu chí mới nộp thêm suy ra từ bản nháp.
      if (code === 'RESUBMISSION_CONFIRMATION_REQUIRED') {
        const mergedImpact = mergeServerResubmissionImpact({
          achievements: effectiveAchievements,
          affectedAchievements:
            (response?.affectedAchievements as Array<Record<string, unknown>>) ?? [],
          application,
          criteria: cycle?.criteria,
          draftSelections: payloadSelections,
          explicitResubmitIds,
        });
        setResubmitConfirmation({ impact: mergedImpact, acknowledgeInvalidation: true });
        return;
      }
      if (code === 'APPLICATION_NO_CHANGES') {
        await queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
        notification.info('Hồ sơ không có thay đổi so với bản đã nộp. Không cần nộp lại.');
        return;
      }
      if (code === 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT') {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() }),
          queryClient.invalidateQueries({
            queryKey: achievementQueryKeys.currentApplication(cycleId),
          }),
        ]);
        const blockedText =
          blockedReasonMessage('ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT') ??
          'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào.';
        dispatch({ message: { error: true, text: blockedText }, type: 'message' });
        notification.error(blockedText);
        return;
      }
      const errorText = getApiErrorMessage(error, {
        fallback: 'Không thể nộp hồ sơ. Vui lòng kiểm tra lại.',
      });
      dispatch({ message: { error: true, text: errorText }, type: 'message' });
      notification.error(errorText);

      // The cycle may have been paused while the PDF was being generated. Keep
      // the typed data and re-read the cycle instead of jumping to step 2.
      if (isIntakePausedError(error)) {
        refreshAfterIntakePause();
        return;
      }
      if (code === 'APPLICATION_FORM_INCOMPLETE') {
        dispatch({ step: 1, type: 'step' });
        setShowFormErrors(true);
        return;
      }
      const criterionCode = response?.criterionCode as string | undefined;
      if (code === 'RETURNED_CRITERION_UNCHANGED') {
        dispatch({ step: 2, type: 'step' });
        scrollToStepperTop();
      }
      if (criterionCode) {
        setExpandedCriteria((previous) => ({ ...previous, [criterionCode]: true }));
      }
    } finally {
      setIsSubmittingApplication(false);
    }
  }

  return {
    busy,
    closeResubmitConfirmation: () => setResubmitConfirmation(null),
    confirmResubmit: () => {
      if (resubmitConfirmation) {
        void runSubmit(resubmitConfirmation.acknowledgeInvalidation);
      }
    },
    handleExportPdf,
    handleNext,
    handleSubmit,
    isSubmitting,
    reportBlockingIssue,
    resubmitConfirmation,
  };
}

export type StepperSubmit = ReturnType<typeof useStepperSubmit>;
