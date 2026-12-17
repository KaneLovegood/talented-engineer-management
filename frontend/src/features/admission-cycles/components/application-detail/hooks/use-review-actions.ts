'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import type { PreviewFile } from '@/components/ui/file-preview-modal';
import {
  downloadAchievementEvidence,
  getReviewerApplicationDetails,
  reviewApplicationAchievement,
  undoReviewerApplicationTransition,
  updateReviewerApplicationStatus,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { resolveFinishSuccessMessage } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { ApplicationReviewOutcome } from '@/features/admission-cycles/lib/application-review-outcome';
import { apiClient } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseReviewActionsArgs {
  activeScore?: number;
  applicationId: string;
  autoScore: number;
  cycleId: string;
  detail: any;
  isStaleRevision: boolean;
  maxScore: number;
  onClearPendingManualDraft?: () => void;
  pendingManualDraft?: { criterionCode: string; score: number } | null;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewOutcome: ApplicationReviewOutcome;
  revisionQuery: { refetch: () => void };
  selectedAch: any;
  selectedCode: string | null;
  selectedCriterion: any;
  selectedMatchedAch: any;
  setViewedSubmissionRevision: (value: number | null) => void;
  viewedSubmissionRevision: number | null;
}

// Thẩm định, chốt hồ sơ, revision guard, tệp — tách từ application-detail-view.tsx.
export function useReviewActions({
  activeScore,
  applicationId,
  autoScore,
  cycleId,
  detail,
  isStaleRevision,
  maxScore,
  onClearPendingManualDraft,
  pendingManualDraft,
  rejectedOptionalList,
  reviewOutcome,
  revisionQuery,
  selectedAch,
  selectedCode,
  selectedCriterion,
  selectedMatchedAch,
  setViewedSubmissionRevision,
  viewedSubmissionRevision,
}: UseReviewActionsArgs) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);
  const [acceptScore, setAcceptScore] = useState<number>(() => {
    return typeof activeScore === 'number' ? activeScore : autoScore;
  });
  const [sendEmail, setSendEmail] = useState(true);
  const [finishMode, setFinishMode] = useState<'complete' | 'early-rejection' | null>(null);
  const [pendingFinishOpen, setPendingFinishOpen] = useState(false);
  const isEarlyRejection = finishMode === 'early-rejection';
  const canConfirmFinish =
    !isStaleRevision && (isEarlyRejection ? reviewOutcome.canRejectEarly : reviewOutcome.canFinish);
  const lastCommentSyncKeyRef = useRef<string | null>(null);

  const commentSyncKey = selectedMatchedAch
    ? `${selectedCode ?? ''}::${selectedMatchedAch.sourceAchievementId ?? ''}::${selectedMatchedAch.reviewStatus ?? ''}::${selectedMatchedAch.reviewerComment ?? ''}`
    : `${selectedCode ?? ''}::empty`;

  // Đồng bộ ghi chú chỉ khi đổi tiêu chí hoặc dữ liệu thẩm định của tiêu chí đó thực sự đổi
  // (tránh refetch nền của tiêu chí cũ ghi đè lên nội dung đang nhập ở tiêu chí mới).
  useEffect(() => {
    if (lastCommentSyncKeyRef.current === commentSyncKey) {
      return;
    }
    lastCommentSyncKeyRef.current = commentSyncKey;
    setComment(selectedMatchedAch?.reviewerComment ?? '');
  }, [commentSyncKey, selectedMatchedAch?.reviewerComment]);

  useEffect(() => {
    setAcceptScore(typeof activeScore === 'number' ? activeScore : autoScore);
  }, [selectedCode, activeScore, autoScore]);

  const invalidateDetail = async () => {
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'applications', cycleId],
    });
    void queryClient.invalidateQueries({
      queryKey: admissionCycleQueryKeys.applications(cycleId),
    });
    try {
      await queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      });
    } catch {
      // Giữ kết quả lưu thành công ngay cả khi refetch nền gặp lỗi tạm thời.
    }
  };

  /** Revision client đã xem, gửi kèm mọi thao tác duyệt/chốt để chống ghi đè. */
  const revisionGuard = (): {
    expectedReviewRevision?: number;
    expectedSubmissionRevision?: number;
  } => ({
    expectedReviewRevision: (detail as any)?.reviewRevision,
    expectedSubmissionRevision: viewedSubmissionRevision ?? (detail as any)?.submissionRevision,
  });

  const isRevisionConflict = (err: unknown): boolean => {
    const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
    return code === 'APPLICATION_SUBMISSION_CHANGED' || code === 'APPLICATION_REVIEW_CHANGED';
  };

  /** Chặn thao tác dựa trên bản cũ; lỗi 409 cũng kích hoạt cùng banner. */
  const guardStaleRevision = (): boolean => {
    if (isStaleRevision) {
      notification.error('Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.');
      return true;
    }
    return false;
  };

  const handleRevisionConflict = () => {
    void revisionQuery.refetch();
  };

  /** Tải bản mới có chủ đích và chỉ ra các tiêu chí đã thay đổi minh chứng. */
  const reloadNewRevision = async () => {
    try {
      const previousAchievements: any[] = (detail as any)?.achievements ?? [];
      const previousFingerprint = new Map(
        previousAchievements.map((ach: any) => [
          String(ach.id),
          String(ach.contentFingerprint ?? ''),
        ]),
      );
      const fresh = await getReviewerApplicationDetails(applicationId);
      queryClient.setQueryData(['reviewer', 'application-detail', applicationId], fresh);
      const freshRevision =
        typeof fresh?.submissionRevision === 'number' ? fresh.submissionRevision : null;
      if (freshRevision !== null) {
        setViewedSubmissionRevision(freshRevision);
      }
      const changedCriteria = new Set<string>();
      for (const ach of (fresh?.achievements ?? []) as any[]) {
        const previous = previousFingerprint.get(String(ach.id));
        if (previous !== undefined && previous !== String(ach.contentFingerprint ?? '')) {
          const criterion = (fresh?.criteria ?? []).find((c: any) => c.code === ach.criterionCode);
          changedCriteria.add(criterion?.name ?? ach.criterionCode);
        }
      }
      if (changedCriteria.size > 0) {
        notification.warning(
          `Bản mới đã thay đổi minh chứng ở: ${[...changedCriteria].join(', ')}. Kiểm tra lại minh chứng trước khi duyệt.`,
        );
      } else {
        notification.success('Đã tải bản mới nhất của hồ sơ.');
      }
      await queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      await queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
    } catch {
      notification.error('Không tải được bản mới. Vui lòng thử lại.');
    }
  };

  const flushPendingManualScore = async () => {
    if (!pendingManualDraft) {
      return;
    }
    const existingRow = Array.isArray((detail as any)?.scoreBreakdown)
      ? (detail as any).scoreBreakdown.find(
          (b: any) => b.criterionCode === pendingManualDraft.criterionCode,
        )
      : null;
    const savedIsManual = existingRow?.isAutoScored === false;
    const savedScore =
      typeof existingRow?.score === 'number' ? Number(existingRow.score) : undefined;
    if (savedIsManual && savedScore === pendingManualDraft.score) {
      onClearPendingManualDraft?.();
      return;
    }
    await updateSingleCriterionScore(applicationId, pendingManualDraft.criterionCode, {
      score: pendingManualDraft.score,
      isAutoScored: false,
    });
    onClearPendingManualDraft?.();
  };

  const finishReviewMutation = useMutation({
    mutationFn: async ({
      decision,
      reason,
    }: Pick<ApplicationReviewOutcome, 'decision' | 'reason'>) => {
      await flushPendingManualScore();
      const guard = revisionGuard();
      return updateReviewerApplicationStatus(
        applicationId,
        decision,
        undefined,
        undefined,
        reason || undefined,
        guard,
        { sendEmail },
      );
    },
    onSuccess: (_, { decision }) => {
      setFinishMode(null);
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.endSummary(cycleId),
      });
      notification.success(resolveFinishSuccessMessage(decision, rejectedOptionalList.length));
      router.push(`/dashboard/admission-cycles/${cycleId}/applications?appTab=decided`);
    },
    onError: (err) => {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
        notification.error('Hồ sơ vừa thay đổi. Tải bản mới để tiếp tục duyệt.');
        return;
      }
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const reopenReviewMutation = useMutation({
    mutationFn: async () => {
      return undoReviewerApplicationTransition(applicationId, detail?.undoableTransition?.id);
    },
    onSuccess: () => {
      void invalidateDetail();
      notification.success('Đã mở lại hồ sơ để chấm điểm.');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể mở lại hồ sơ.' }));
    },
  });

  const updateScoreMutation = useMutation({
    mutationFn: async ({ score, isAutoScored }: { score?: number; isAutoScored: boolean }) => {
      if (!selectedCriterion) {
        throw new Error('Chưa chọn tiêu chí.');
      }
      return updateSingleCriterionScore(applicationId, selectedCriterion.code, {
        score,
        isAutoScored,
      });
    },
    onSuccess: async (_, variables) => {
      onClearPendingManualDraft?.();
      if (variables.isAutoScored) {
        notification.success('Đã khôi phục điểm tự động của hệ thống.');
      } else {
        notification.success('Đã lưu điểm tự chấm thành công.');
      }
      await invalidateDetail();
    },
    onError: (err) => {
      notification.error(
        getApiErrorMessage(err, { fallback: 'Không thể cập nhật điểm tiêu chí.' }),
      );
    },
  });

  const handleSaveManualScore = async (score: number) => {
    if (guardStaleRevision()) {
      return;
    }
    await updateScoreMutation.mutateAsync({ score, isAutoScored: false });
  };

  const handleRestoreAutoScore = async () => {
    if (guardStaleRevision()) {
      return;
    }
    await updateScoreMutation.mutateAsync({ isAutoScored: true });
  };

  const handleFinishClick = (waitForOutcome = false) => {
    if (guardStaleRevision()) {
      return;
    }
    if (reviewOutcome.canFinish) {
      setPendingFinishOpen(false);
      setFinishMode('complete');
    } else if (waitForOutcome) {
      setPendingFinishOpen(true);
    }
  };

  useEffect(() => {
    if (!pendingFinishOpen) {
      return;
    }
    if (isStaleRevision) {
      setPendingFinishOpen(false);
      return;
    }
    if (reviewOutcome.canFinish) {
      setPendingFinishOpen(false);
      setFinishMode('complete');
    }
  }, [isStaleRevision, pendingFinishOpen, reviewOutcome.canFinish]);

  const handleRejectEarlyClick = () => {
    if (!guardStaleRevision() && reviewOutcome.canRejectEarly) {
      setFinishMode('early-rejection');
    }
  };

  const handleCloseFinish = () => {
    if (!finishReviewMutation.isPending) {
      setFinishMode(null);
    }
  };

  const handleConfirmFinish = () => {
    if (!finishMode || !canConfirmFinish || finishReviewMutation.isPending) {
      return;
    }
    const { decision, reason } = reviewOutcome;
    if (decision === 'APPROVED' || reason) {
      finishReviewMutation.mutate({ decision, reason });
    }
  };

  const handleConfirmAccept = async (
    scoreOverride?: number,
    noteOverride?: string,
  ): Promise<boolean> => {
    if (!selectedAch || !detail || !selectedCriterion) {
      return false;
    }
    if (guardStaleRevision()) {
      return false;
    }
    const targetScore = scoreOverride ?? acceptScore;
    const targetComment = noteOverride ?? comment;
    setDecisionBusy('APPROVED');
    try {
      if (pendingManualDraft && pendingManualDraft.criterionCode === selectedCriterion.code) {
        await flushPendingManualScore();
      } else {
        const normalized = Math.min(maxScore, Math.max(0, Number(targetScore) || 0));
        const baselineScore = typeof activeScore === 'number' ? activeScore : autoScore;
        if (normalized !== baselineScore) {
          await updateSingleCriterionScore(detail.id, selectedCriterion.code, {
            score: normalized,
            isAutoScored: false,
          });
        }
      }
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'APPROVED',
        targetComment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã duyệt minh chứng Đạt.');
      await invalidateDetail();
      return true;
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
      return false;
    } finally {
      setDecisionBusy(null);
    }
  };

  const submitNotPassDecision = async (
    status: 'REJECTED' | 'NEEDS_SUPPLEMENT',
    noteOverride?: string,
  ): Promise<boolean> => {
    const trimmed = (noteOverride ?? comment).trim();
    if (!selectedAch || !detail || !trimmed) {
      return false;
    }
    if (guardStaleRevision()) {
      return false;
    }
    setDecisionBusy(status);
    try {
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        status,
        trimmed,
        revisionGuard(),
      );
      notification.success(
        status === 'NEEDS_SUPPLEMENT'
          ? 'Đã yêu cầu sinh viên nộp lại minh chứng.'
          : 'Đã đánh dấu minh chứng Không đạt.',
      );
      await invalidateDetail();
      return true;
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(
        getApiErrorMessage(err, {
          fallback:
            status === 'NEEDS_SUPPLEMENT'
              ? 'Không thể yêu cầu nộp lại.'
              : 'Không thể lưu kết quả thẩm định.',
        }),
      );
      return false;
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmNotPass = async (
    requireResubmit: boolean,
    noteOverride?: string,
  ): Promise<boolean> =>
    submitNotPassDecision(requireResubmit ? 'NEEDS_SUPPLEMENT' : 'REJECTED', noteOverride);

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setIsLoadingFileId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({ fileId: file.fileId, originalName: file.originalName, url });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setIsLoadingFileId(null);
    }
  };

  const handleDownloadFile = async (file: { fileId: string; originalName: string }) => {
    try {
      await downloadAchievementEvidence(file.fileId, file.originalName);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

  return {
    acceptScore,
    comment,
    decisionBusy,
    canConfirmFinish,
    finishPending: finishReviewMutation.isPending,
    reopenReviewMutation,
    guardStaleRevision,
    handleCloseFinish,
    handleConfirmAccept,
    handleConfirmFinish,
    handleConfirmNotPass,
    handleDownloadFile,
    handleFinishClick,
    handlePreviewFile,
    handleRejectEarlyClick,
    handleRestoreAutoScore,
    handleRevisionConflict,
    handleSaveManualScore,
    invalidateDetail,
    isLoadingFileId,
    isEarlyRejection,
    isUpdatingScore: updateScoreMutation.isPending,
    isRevisionConflict,
    previewFile,
    reloadNewRevision,
    revisionGuard,
    sendEmail,
    setAcceptScore,
    setComment,
    setPreviewFile,
    setSendEmail,
    showFinishModal: finishMode !== null,
  };
}

export type ReviewActions = ReturnType<typeof useReviewActions>;
