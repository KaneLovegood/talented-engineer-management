'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { PreviewFile } from '@/components/ui/file-preview-modal';
import {
  getReviewerApplicationDetails,
  reviewApplicationAchievement,
  undoReviewerApplicationTransition,
  updateReviewerApplicationStatus,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { ApplicationReviewDecision } from '@/features/admission-cycles/lib/application-review-outcome';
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
  needsSupplementFinish: boolean;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewOutcome: { canFinish: boolean; decision: ApplicationReviewDecision; reason?: string };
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
  needsSupplementFinish,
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
  const [panelView, setPanelView] = useState<'menu' | 'accept' | 'supplement' | 'reject'>('menu');
  const [acceptScore, setAcceptScore] = useState<number>(() => {
    return typeof activeScore === 'number' && activeScore > 0 ? activeScore : autoScore;
  });
  const [showFinishModal, setShowFinishModal] = useState(false);

  // Đồng bộ ghi chú + chế độ điểm mỗi khi đổi tiêu chí hoặc dữ liệu mới về.
  useEffect(() => {
    setPanelView('menu');
    if (!selectedMatchedAch) {
      setComment('');
      setAcceptScore(autoScore);
      return;
    }
    setComment(selectedMatchedAch.reviewerComment ?? '');
    const current = typeof activeScore === 'number' && activeScore > 0 ? activeScore : autoScore;
    setAcceptScore(current);
  }, [selectedCode, selectedMatchedAch, activeScore, autoScore]);

  const invalidateDetail = () => {
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'application-detail', applicationId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'applications', cycleId],
    });
    void queryClient.invalidateQueries({
      queryKey: admissionCycleQueryKeys.applications(cycleId),
    });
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

  const finishReviewMutation = useMutation({
    mutationFn: async () => {
      const guard = revisionGuard();
      return updateReviewerApplicationStatus(
        applicationId,
        reviewOutcome.decision,
        undefined,
        undefined,
        reviewOutcome.reason || undefined,
        guard,
      );
    },
    onSuccess: () => {
      setShowFinishModal(false);
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success(
        reviewOutcome.decision === 'REJECTED'
          ? 'Đã kết luận hồ sơ Không đạt do có tiêu chí bắt buộc không đạt.'
          : needsSupplementFinish
            ? 'Đã gửi yêu cầu nộp lại cho sinh viên.'
            : rejectedOptionalList.length > 0
              ? `Đã duyệt Đạt, đã trừ điểm ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt.`
              : 'Đã chuyển hồ sơ sang tab Đã duyệt.',
      );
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
      invalidateDetail();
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
    onSuccess: (_, variables) => {
      if (variables.isAutoScored) {
        notification.success('Đã khôi phục điểm tự động của hệ thống.');
      } else {
        notification.success('Đã lưu điểm tự chấm thành công.');
      }
      invalidateDetail();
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

  const handleFinishClick = () => {
    if (guardStaleRevision()) {
      return;
    }
    // Các quyết định không đạt hoặc yêu cầu nộp lại cần được xác nhận trước khi chốt.
    if (reviewOutcome.decision !== 'APPROVED') {
      setShowFinishModal(true);
      return;
    }
    finishReviewMutation.mutate();
  };

  const handlePanelBack = () => {
    setPanelView('menu');
  };

  const handleConfirmAccept = async () => {
    if (!selectedAch || !detail || !selectedCriterion) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('APPROVED');
    try {
      const normalized = Math.min(maxScore, Math.max(0, Number(acceptScore) || 0));
      if (normalized !== autoScore) {
        await updateSingleCriterionScore(detail.id, selectedCriterion.code, {
          score: normalized,
          isAutoScored: false,
        });
      } else {
        await updateSingleCriterionScore(detail.id, selectedCriterion.code, {
          score: autoScore,
          isAutoScored: true,
        });
      }
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'APPROVED',
        comment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã duyệt minh chứng Đạt.');
      setPanelView('menu');
      // Ở yên tại chỗ: giữ nguyên tiêu chí đang xem, dropdown tự đẩy mục vừa
      // xong xuống cuối kèm ký hiệu ✓ ở lần render kế tiếp.
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!selectedAch || !detail || !comment.trim()) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('REJECTED');
    try {
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'REJECTED',
        comment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã đánh dấu minh chứng Không đạt.');
      setPanelView('menu');
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmSupplement = async () => {
    if (!selectedAch || !detail || !comment.trim()) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('NEEDS_SUPPLEMENT');
    try {
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'NEEDS_SUPPLEMENT',
        comment.trim(),
        revisionGuard(),
      );
      notification.success('Đã yêu cầu sinh viên nộp lại minh chứng.');
      setPanelView('menu');
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể yêu cầu nộp lại.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  /** Mở biểu mẫu quyết định cho tiêu chí đang chọn. */
  const handleMenuDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (decision === 'APPROVED') {
      const current = typeof activeScore === 'number' ? activeScore : autoScore;
      setAcceptScore(current);
      setPanelView('accept');
    } else {
      setComment('');
      setPanelView('reject');
    }
  };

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
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

  return {
    acceptScore,
    comment,
    decisionBusy,
    finishReviewMutation,
    reopenReviewMutation,
    guardStaleRevision,
    handleConfirmAccept,
    handleConfirmReject,
    handleConfirmSupplement,
    handleDownloadFile,
    handleFinishClick,
    handleMenuDecision,
    handlePanelBack,
    handlePreviewFile,
    handleRestoreAutoScore,
    handleRevisionConflict,
    handleSaveManualScore,
    invalidateDetail,
    isLoadingFileId,
    isUpdatingScore: updateScoreMutation.isPending,
    isRevisionConflict,
    panelView,
    previewFile,
    reloadNewRevision,
    revisionGuard,
    setAcceptScore,
    setComment,
    setPanelView,
    setPreviewFile,
    showFinishModal,
    setShowFinishModal,
  };
}

export type ReviewActions = ReturnType<typeof useReviewActions>;
