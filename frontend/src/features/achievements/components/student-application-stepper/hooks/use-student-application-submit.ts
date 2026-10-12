import { useMutation } from '@tanstack/react-query';

import {
  saveApplicationDraft,
  submitApplication,
  uploadAchievementAttachment,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import {
  describeResubmissionImpact,
  invalidatedImpactLines,
} from '@/features/achievements/lib/application-resubmission';
import { blockedReasonMessage } from '@/features/achievements/lib/student-application-state';
import { findFirstBlockingIssue } from '@/features/achievements/lib/student-application-validation';
import type { SubmitApplicationInput } from '@/features/achievements/types/achievement.types';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import { STEP_ID_BY_NUMBER } from '../lib/step-definitions';
import type { StudentApplicationScreenData } from './use-student-application-data';

export const isIntakePausedError = (error: unknown): boolean =>
  (error as { response?: { data?: { code?: string } } })?.response?.data?.code ===
  'CYCLE_INTAKE_PAUSED';

export const apiErrorCode = (error: unknown): string | undefined =>
  (error as { response?: { data?: { code?: string } } })?.response?.data?.code;

export interface UseStudentApplicationSubmitInput extends StudentApplicationScreenData {
  onApplicationChanged: () => Promise<void>;
}

export function useStudentApplicationSubmit(data: UseStudentApplicationSubmitInput) {
  const {
    application,
    applicationPayload,
    cycle,
    cycleId,
    dispatch,
    draftCacheKey,
    editingSubmitted,
    explicitResubmitIds,
    isIntakeBlocked,
    onApplicationChanged,
    payloadSelections,
    queryClient,
    readOnly,
    reportBlockingIssue,
    router,
    scrollToStepperTop,
    setConfirmImpact,
    setEditingSubmitted,
    setExpandedCriteria,
    setExplicitResubmitIds,
    setIsExportingPdf,
    setIsSubmittingApplication,
    setLastSavedAt,
    setShowFormErrors,
    setShowResubmitConfirm,
    setShowWithdrawConfirm,
    step,
    submitted,
    user,
    validation,
    applicationForm,
  } = data;

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const currentStepId = STEP_ID_BY_NUMBER[step];
      return saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId,
        expectedDraftRevision: application?.draftRevision,
      });
    },
    onSuccess: (savedApp) => {
      const savedTime = savedApp.lastSavedAt || new Date().toISOString();
      setLastSavedAt(savedTime);
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      notification.success('Đã lưu nháp hồ sơ thành công.');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể lưu nháp hồ sơ.' }));
    },
  });

  const submitMutation = useMutation({
    // The draft is saved first on purpose: the submit endpoint only records the
    // intake moment, it does not carry the form data.
    mutationFn: async (input?: { pdfFileId?: string } & SubmitApplicationInput) => {
      const savedApp = await saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId: 'review-submit',
        applicationPdfFileId: input?.pdfFileId ?? applicationPayload.applicationPdfFileId,
        expectedDraftRevision: application?.draftRevision,
      });
      return submitApplication(cycleId, {
        expectedSubmissionRevision: savedApp.submissionRevision,
        resubmitAchievementIds: input?.resubmitAchievementIds,
        acknowledgeInvalidation: input?.acknowledgeInvalidation,
      });
    },
    onSuccess: (submittedApp) => {
      if (draftCacheKey) {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      try {
        localStorage.removeItem(`kstn_last_active_cycle_${user?.id ?? 'me'}`);
      } catch {}
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), submittedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawApplication(cycleId),
    onSuccess: async () => {
      if (draftCacheKey && typeof window !== 'undefined') {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.applications(),
        }),
      ]);
      notification.success('Đã hủy bản nháp hồ sơ xét tuyển thành công.');
      setShowWithdrawConfirm(false);
      if (onApplicationChanged) {
        await onApplicationChanged();
      }
      router.push('/dashboard/applications');
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể hủy bản nháp. Vui lòng thử lại sau.' }),
      );
    },
  });

  /** A paused cycle needs a fresh read; the student's typing stays untouched. */
  const refreshAfterIntakePause = () => {
    void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycle(cycleId) });
    void queryClient.invalidateQueries({
      queryKey: achievementQueryKeys.currentApplication(cycleId),
    });
  };

  /** Conflict revision: tải lại có kiểm soát, không tự gửi lại quyết định. */
  const refreshAfterSubmitConflict = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycle(cycleId) }),
      queryClient.invalidateQueries({
        queryKey: achievementQueryKeys.currentApplication(cycleId),
      }),
      queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() }),
    ]);
    await onApplicationChanged();
  };

  const isSubmittingApplication = data.isSubmittingApplication;
  const isSubmitting = isSubmittingApplication || submitMutation.isPending;
  const busy = isSubmitting || saveDraftMutation.isPending;

  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      const elementsToExport = [letterEl, planEl].filter(Boolean) as HTMLElement[];
      const { download } = await exportApplicationAndStudyPlanPdf(
        elementsToExport,
        `Don_xet_tuyen_va_Ke_hoach_hoc_tap_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
      );
      download();
      notification.success('Đã xuất và tải xuống file PDF hồ sơ xét tuyển.');
    } catch {
      notification.error('Không thể xuất file PDF. Vui lòng thử lại hoặc dùng nút In hồ sơ.');
    } finally {
      setIsExportingPdf(false);
    }
  };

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

    // Nộp lại có quyết định trước đó bị mất hiệu lực: liệt kê đúng thành tích
    // ảnh hưởng để sinh viên xác nhận, thay vì reset toàn bộ âm thầm.
    if (application && submitted) {
      const preview = describeResubmissionImpact({
        application,
        draftSelections: payloadSelections,
        explicitResubmitIds,
      });
      if (invalidatedImpactLines(preview).length > 0) {
        setConfirmImpact(preview);
        setShowResubmitConfirm(true);
        return;
      }
    }

    await runSubmit();
  }

  async function runSubmit(acknowledgeInvalidation = false) {
    if (busy) {
      return;
    }
    setShowResubmitConfirm(false);
    setIsSubmittingApplication(true);
    dispatch({ message: null, type: 'message' });

    let generatedPdfFileId = application?.applicationPdfFileId || undefined;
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
    }

    try {
      const submittedApp = await submitMutation.mutateAsync({
        pdfFileId: generatedPdfFileId,
        resubmitAchievementIds: explicitResubmitIds.length > 0 ? explicitResubmitIds : undefined,
        acknowledgeInvalidation: acknowledgeInvalidation || undefined,
      });
      const wasEditingSubmitted = editingSubmitted;
      setEditingSubmitted(false);
      setExplicitResubmitIds([]);
      dispatch({ step: 4, type: 'step' });
      await onApplicationChanged();
      notification.success(
        wasEditingSubmitted
          ? 'Đã nộp lại hồ sơ thành công! Giảng viên sẽ thấy hồ sơ của bạn có nhãn "Nộp lại".'
          : 'Đã nộp hồ sơ xét tuyển thành công!',
      );
      scrollToStepperTop();
      router.push(
        `/dashboard/applications?id=${encodeURIComponent(submittedApp?.id || cycleId)}&cycleId=${encodeURIComponent(cycleId)}`,
      );
    } catch (error: unknown) {
      const response = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const code = response?.code as string | undefined;
      // Conflict revision: tải lại dữ liệu có kiểm soát, không tự gửi lại.
      if (code === 'APPLICATION_SUBMISSION_CHANGED' || code === 'APPLICATION_REVIEW_CHANGED') {
        await refreshAfterSubmitConflict();
        const conflictText =
          'Hồ sơ vừa thay đổi ở nơi khác. Đã tải lại bản mới nhất, vui lòng kiểm tra rồi nộp lại.';
        dispatch({ message: { error: true, text: conflictText }, type: 'message' });
        notification.error(conflictText);
        return;
      }
      // Server yêu cầu xác nhận hủy hiệu lực: mở modal với danh sách server trả.
      if (code === 'RESUBMISSION_CONFIRMATION_REQUIRED') {
        const serverImpact = (
          (response?.affectedAchievements as Array<Record<string, unknown>>) ?? []
        ).map((item) => ({
          criterionCode: String(item.criterionCode ?? ''),
          criterionName: cycle?.criteria.find((c) => c.code === item.criterionCode)?.name,
          kind: 'CHANGED' as const,
          previousReviewStatus: String(item.previousReviewStatus ?? 'PENDING'),
          sourceAchievementId: String(item.sourceAchievementId ?? ''),
        }));
        setConfirmImpact(serverImpact);
        setShowResubmitConfirm(true);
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
      if (code === 'CYCLE_CRITERIA_VERSION_CONFLICT' || code === 'APPLICATION_STATUS_CONFLICT') {
        refreshAfterIntakePause();
        return;
      }
      const criterionCode = response?.criterionCode as string | undefined;
      if (criterionCode) {
        setExpandedCriteria((previous) => ({ ...previous, [criterionCode]: true }));
      }
    } finally {
      setIsSubmittingApplication(false);
    }
  }

  return {
    busy,
    handleExportPdf,
    handleSubmit,
    isSubmitting,
    refreshAfterIntakePause,
    refreshAfterSubmitConflict,
    runSubmit,
    saveDraftMutation,
    submitMutation,
    withdrawMutation,
  };
}

export type StudentApplicationSubmit = ReturnType<typeof useStudentApplicationSubmit>;
