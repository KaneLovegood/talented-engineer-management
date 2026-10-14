'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { PreviewFile } from '@/components/ui/file-preview-modal';
import {
  getReviewerApplicationDetails,
  getReviewerApplicationRevision,
  reviewApplicationAchievement,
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
  applicationId: string;
  autoScore: number;
  clearCurrentThreads: () => void;
  currentThreads: Array<{ fieldKey: string; fieldLabel: string; text: string }>;
  cycleId: string;
  detail: any;
  draftCodes: string[];
  fieldThreads: Record<string, Array<{ fieldKey: string; fieldLabel: string; text: string }>>;
  isStaleRevision: boolean;
  maxScore: number;
  needsSupplementFinish: boolean;
  onFinishSuccess: () => void;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewOutcome: { canFinish: boolean; decision: ApplicationReviewDecision; reason?: string };
  revisionQuery: { refetch: () => void };
  selectedAch: any;
  selectedCode: string | null;
  selectedCriterion: any;
  selectedMatchedAch: any;
  setViewedSubmissionRevision: (value: number | null) => void;
  submittedCriteria: any[];
  viewedSubmissionRevision: number | null;
}

// Thẩm định, chốt hồ sơ, revision guard, tệp — tách từ application-detail-view.tsx.
export function useReviewActions({
  applicationId,
  autoScore,
  clearCurrentThreads,
  currentThreads,
  cycleId,
  detail,
  draftCodes,
  fieldThreads,
  isStaleRevision,
  maxScore,
  needsSupplementFinish,
  onFinishSuccess,
  rejectedOptionalList,
  reviewOutcome,
  revisionQuery,
  selectedAch,
  selectedCode,
  selectedCriterion,
  selectedMatchedAch,
  setViewedSubmissionRevision,
  submittedCriteria,
  viewedSubmissionRevision,
}: UseReviewActionsArgs) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);
  const [commentMode, setCommentMode] = useState(false);
  const [activeAnnotateField, setActiveAnnotateField] = useState<{
    key: string;
    label: string;
  } | null>(null);
  const [composerText, setComposerText] = useState('');
  const [panelView, setPanelView] = useState<'menu' | 'accept' | 'supplement' | 'reject'>('menu');
  const [acceptScore, setAcceptScore] = useState(0);
  const [pendingDecision, setPendingDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishReason, setFinishReason] = useState('');

  // Đồng bộ ghi chú + chế độ điểm mỗi khi đổi tiêu chí hoặc dữ liệu mới về.
  useEffect(() => {
    setCommentMode(false);
    setPanelView('menu');
    setPendingDecision(null);
    setActiveAnnotateField(null);
    setComposerText('');
    if (!selectedMatchedAch) {
      setComment('');
      return;
    }
    setComment(selectedMatchedAch.reviewerComment ?? '');
  }, [selectedCode, selectedMatchedAch]);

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

  /**
   * Tải bản mới có chủ đích: chỉ lúc này detail mới bị thay. Giữ nháp cho dòng
   * fingerprint không đổi, cảnh báo nháp ở dòng đã đổi thay vì tự gắn sang
   * minh chứng mới.
   */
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
          `Bản mới đã thay đổi minh chứng ở: ${[...changedCriteria].join(', ')}. Kiểm tra lại nhận xét nháp trước khi duyệt.`,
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
      // Lưu các bình luận nháp thành yêu cầu nộp lại từng tiêu chí trước,
      // rồi mới chốt trạng thái hồ sơ (backend chỉ tạo thông báo in-app,
      // không gửi mail cho sinh viên trong khâu duyệt).
      let guard = revisionGuard();
      for (const code of draftCodes) {
        const item = submittedCriteria.find((c: any) => c.criterion.code === code);
        const ach = item?.matchedAch;
        if (!ach) {
          continue;
        }
        const lines = (fieldThreads[code] ?? []).map(
          (t) => `[Trường "${t.fieldLabel}"]: ${t.text}`,
        );
        await reviewApplicationAchievement(
          applicationId,
          ach.sourceAchievementId,
          'NEEDS_SUPPLEMENT',
          lines.join('\n'),
          guard,
        );
        const latest = await getReviewerApplicationRevision(applicationId);
        guard = {
          expectedReviewRevision: latest.reviewRevision,
          expectedSubmissionRevision: latest.submissionRevision,
        };
      }
      return updateReviewerApplicationStatus(
        applicationId,
        reviewOutcome.decision,
        undefined,
        undefined,
        finishReason.trim() || reviewOutcome.reason || undefined,
        guard,
      );
    },
    onSuccess: () => {
      setShowFinishModal(false);
      onFinishSuccess();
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
    setPendingDecision(null);
    if (commentMode) {
      setCommentMode(false);
      setActiveAnnotateField(null);
      setComposerText('');
    }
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
      }
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'APPROVED',
        comment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã duyệt minh chứng Đạt.');
      clearCurrentThreads();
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
      clearCurrentThreads();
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
      const fieldReasons = currentThreads.map(
        (thread) => `[Trường "${thread.fieldLabel}"]: ${thread.text}`,
      );
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'NEEDS_SUPPLEMENT',
        [comment.trim(), ...fieldReasons].join('\n'),
        revisionGuard(),
      );
      notification.success('Đã yêu cầu sinh viên nộp lại minh chứng.');
      clearCurrentThreads();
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

  /** Bấm đạt/không đạt ở menu: còn bình luận nháp thì hỏi xác nhận xóa trước. */
  const handleMenuDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (currentThreads.length > 0) {
      setPendingDecision(decision);
      return;
    }
    if (decision === 'APPROVED') {
      setAcceptScore(autoScore);
      setPanelView('accept');
    } else {
      setComment('');
      setPanelView('reject');
    }
  };

  const handleProceedPendingDecision = () => {
    if (pendingDecision === 'APPROVED') {
      setAcceptScore(autoScore);
      setPanelView('accept');
    } else if (pendingDecision === 'REJECTED') {
      setPanelView('reject');
    }
    setPendingDecision(null);
  };

  const handleAnnotateField = (field: { key: string; label: string }) => {
    setCommentMode(true);
    if (activeAnnotateField?.key !== field.key) {
      setComposerText('');
    }
    setActiveAnnotateField(field);
  };

  const handleCancelComposer = () => {
    setActiveAnnotateField(null);
    setComposerText('');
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
    activeAnnotateField,
    comment,
    commentMode,
    composerText,
    decisionBusy,
    finishReason,
    finishReviewMutation,
    guardStaleRevision,
    handleAnnotateField,
    handleCancelComposer,
    handleConfirmAccept,
    handleConfirmReject,
    handleConfirmSupplement,
    handleDownloadFile,
    handleFinishClick,
    handleMenuDecision,
    handlePanelBack,
    handlePreviewFile,
    handleProceedPendingDecision,
    handleRevisionConflict,
    invalidateDetail,
    isLoadingFileId,
    isRevisionConflict,
    panelView,
    pendingDecision,
    previewFile,
    reloadNewRevision,
    revisionGuard,
    setAcceptScore,
    setActiveAnnotateField,
    setComment,
    setCommentMode,
    setComposerText,
    setFinishReason,
    setPanelView,
    setPendingDecision,
    setPreviewFile,
    showFinishModal,
    setShowFinishModal,
  };
}

export type ReviewActions = ReturnType<typeof useReviewActions>;
