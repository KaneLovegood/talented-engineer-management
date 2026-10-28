'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { Dispatch } from 'react';

import {
  reapplyApplication,
  saveApplicationDraft,
  submitApplication,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import { STEP_ID_BY_NUMBER } from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { ApplicationScreenAction } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import type {
  StudyPlanData,
  SubmitApplicationInput,
} from '@/features/achievements/types/achievement.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseStepperMutationsArgs {
  applicationPayload: {
    applicationForm: Record<string, unknown>;
    applicationPdfFileId?: string;
    selections: Array<{ criterionCode: string; achievementIds: string[] }>;
    studyPlan: StudyPlanData;
    submissionMethod: 'ONLINE' | 'PAPER';
  };
  cycleId: string;
  dispatch: Dispatch<ApplicationScreenAction>;
  draftCacheKey: string | null;
  /** Revision of the form being edited, not of the latest refetch. */
  draftRevision: number | undefined;
  onApplicationChanged: () => Promise<void>;
  setActiveTab: (tab: 'CRITERIA_INFO' | 'APPLY_STEPPER') => void;
  setLastSavedAt: (value: string | null) => void;
  setShowWithdrawConfirm: (value: boolean) => void;
  step: 1 | 2 | 3 | 4;
  user: { id?: string | number } | null;
}

const DRAFT_REVISION_CONFLICT_CODES = new Set([
  'APPLICATION_STATUS_CONFLICT',
  'APPLICATION_SUBMISSION_CHANGED',
  'CYCLE_CRITERIA_VERSION_CONFLICT',
]);

const isDraftRevisionConflict = (error: unknown): boolean => {
  const code = (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
  return code !== undefined && DRAFT_REVISION_CONFLICT_CODES.has(code);
};

// 4 mutations (nháp / nộp / hủy / xét lại) + refresh helpers, tách từ
// student-application-stepper.tsx (không đổi logic).
export function useStepperMutations({
  applicationPayload,
  cycleId,
  dispatch,
  draftCacheKey,
  draftRevision,
  onApplicationChanged,
  setActiveTab,
  setLastSavedAt,
  setShowWithdrawConfirm,
  step,
  user,
}: UseStepperMutationsArgs) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const currentStepId = STEP_ID_BY_NUMBER[step];
      return saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId,
        expectedDraftRevision: draftRevision,
      });
    },
    onSuccess: (savedApp) => {
      const savedTime = savedApp.lastSavedAt || new Date().toISOString();
      setLastSavedAt(savedTime);
      if (typeof savedApp.draftRevision === 'number') {
        dispatch({ draftRevision: savedApp.draftRevision, type: 'draft_revision' });
      }
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      notification.success('Đã lưu nháp hồ sơ thành công.');
    },
    onError: (error) => {
      if (isDraftRevisionConflict(error)) {
        void queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
        notification.error(
          'Bản nháp vừa thay đổi ở nơi khác. Vui lòng tải lại trang để xem bản mới nhất trước khi lưu.',
        );
        return;
      }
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
        expectedDraftRevision: draftRevision,
      });
      // Keep our successful draft write even if the subsequent submit fails.
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
      if (typeof savedApp.draftRevision === 'number') {
        dispatch({ draftRevision: savedApp.draftRevision, type: 'draft_revision' });
      }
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
      if (typeof submittedApp.draftRevision === 'number') {
        dispatch({ draftRevision: submittedApp.draftRevision, type: 'draft_revision' });
      }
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

  const isIntakePausedError = (error: unknown): boolean =>
    (error as { response?: { data?: { code?: string } } })?.response?.data?.code ===
    'CYCLE_INTAKE_PAUSED';

  const isReapplyConflict = (error: unknown): boolean => {
    const code = (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
    return code === 'APPLICATION_REAPPLY_CONFLICT' || code === 'APPLICATION_REAPPLY_LIMIT_REACHED';
  };

  const reapplyMutation = useMutation({
    mutationFn: () => reapplyApplication(cycleId),
    onSuccess: async (created) => {
      if (draftCacheKey) {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      // The new draft has a new id; the rejected record stays in the history list.
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), created);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() }),
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() }),
        onApplicationChanged(),
      ]);
      notification.success(
        'Đã tạo hồ sơ xét tuyển lại. Bạn có thể cập nhật và nộp khi đợt nhận hồ sơ.',
      );
      setActiveTab('APPLY_STEPPER');
      dispatch({ application: created, type: 'initialize' });
      dispatch({ step: 1, type: 'step' });
    },
    onError: (error) => {
      if (isReapplyConflict(error)) {
        void queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
      }
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể xét tuyển lại.' }));
    },
  });

  const apiErrorCode = (error: unknown): string | undefined =>
    (error as { response?: { data?: { code?: string } } })?.response?.data?.code;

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

  return {
    apiErrorCode,
    isIntakePausedError,
    isReapplyConflict,
    reapplyMutation,
    refreshAfterIntakePause,
    refreshAfterSubmitConflict,
    saveDraftMutation,
    submitMutation,
    withdrawMutation,
  };
}

export type StepperMutations = ReturnType<typeof useStepperMutations>;
