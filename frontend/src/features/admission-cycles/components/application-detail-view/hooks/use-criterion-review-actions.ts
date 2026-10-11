'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  getReviewerApplicationRevision,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { PreviewFile } from '@/components/ui/file-preview-modal';
import { apiClient } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface CriterionReviewActionsArgs {
  applicationId: string;
  autoScore: number;
  currentThreads: Array<{ fieldKey: string; fieldLabel: string; text: string; at: number }>;
  cycleId: string;
  detail: any;
  draftCodes: string[];
  fieldThreads: Record<string, Array<{ fieldKey: string; fieldLabel: string; text: string; at: number }>>;
  guardStaleRevision: () => boolean;
  handleRevisionConflict: () => void;
  invalidateDetail: () => void;
  isRevisionConflict: (err: unknown) => boolean;
  maxScore: number;
  needsSupplementFinish: boolean;
  onClearCurrentThreads: () => void;
  rejectedOptionalList: Array<{ code: string; name: string }>;
  reviewOutcome: { canFinish: boolean; decision: 'APPROVED' | 'NEEDS_SUPPLEMENT' | 'REJECTED'; reason: string };
  revisionGuard: () => { expectedReviewRevision: unknown; expectedSubmissionRevision: unknown };
  selectedAch: any;
  selectedCode: string | null;
  selectedCriterion: any;
  setFieldThreads: React.Dispatch<
    React.SetStateAction<Record<string, Array<{ fieldKey: string; fieldLabel: string; text: string; at: number }>>>
  >;
}

export function useCriterionReviewActions(args: CriterionReviewActionsArgs) {
  const {
    applicationId,
    autoScore,
    cycleId,
    detail,
    draftCodes,
    fieldThreads,
    guardStaleRevision,
    handleRevisionConflict,
    invalidateDetail,
    isRevisionConflict,
    maxScore,
    needsSupplementFinish,
    onClearCurrentThreads,
    rejectedOptionalList,
    reviewOutcome,
    revisionGuard,
    selectedAch,
    selectedCode,
    selectedCriterion,
    setFieldThreads,
  } = args;

  const router = useRouter();
  const queryClient = useQueryClient();

  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);

  // Thao tác thẩm định nằm dưới biểu mẫu của tiêu chí đang được chọn.
  const [commentMode, setCommentMode] = useState(false);
  const [activeAnnotateField, setActiveAnnotateField] = useState<{
    key: string;
    label: string;
  } | null>(null);
  const [composerText, setComposerText] = useState('');
  const [panelView, setPanelView] = useState<'menu' | 'accept' | 'supplement' | 'reject'>('menu');
  const [acceptScore, setAcceptScore] = useState(0);
  // Quyết định đang chờ xác nhận xóa bình luận nháp (còn threads mà bấm đạt/không đạt).
  const [pendingDecision, setPendingDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);

  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishReason, setFinishReason] = useState('');

  const currentThreads = args.currentThreads;

  // Đồng bộ ghi chú + chế độ điểm mỗi khi đổi tiêu chí hoặc dữ liệu mới về.
  useEffect(() => {
    setCommentMode(false);
    setPanelView('menu');
    setPendingDecision(null);
    setActiveAnnotateField(null);
    setComposerText('');
    if (!selectedAch) {
      setComment('');
      return;
    }
    setComment(selectedAch.reviewerComment ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCode, selectedAch]);

  const finishReviewMutation = useMutation({
    mutationFn: async () => {
      // Lưu các bình luận nháp thành yêu cầu nộp lại từng tiêu chí trước,
      // rồi mới chốt trạng thái hồ sơ (backend chỉ tạo thông báo in-app,
      // không gửi mail cho sinh viên trong khâu duyệt).
      let guard = revisionGuard();
      for (const code of draftCodes) {
        const item = (detail?.criteria ?? [])
          .map((crit: any) => ({
            criterion: crit,
            matchedAch: (detail.achievements ?? []).find(
              (a: any) => a.criterionCode === crit.code,
            ),
          }))
          .find((c: any) => c.criterion.code === code);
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
      setFieldThreads({});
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
      onClearCurrentThreads();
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
      onClearCurrentThreads();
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
      onClearCurrentThreads();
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

  const handleSaveThread = () => {
    if (!selectedCriterion || !activeAnnotateField || !composerText.trim()) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: [
        ...(prev[code] ?? []),
        {
          fieldKey: activeAnnotateField.key,
          fieldLabel: activeAnnotateField.label,
          text: composerText.trim(),
          at: Date.now(),
        },
      ],
    }));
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
    handleCancelComposer,
    handleConfirmAccept,
    handleConfirmReject,
    handleConfirmSupplement,
    handleAnnotateField,
    handleDownloadFile,
    handleFinishClick,
    handleMenuDecision,
    handlePanelBack,
    handlePreviewFile,
    handleProceedPendingDecision,
    handleSaveThread,
    isLoadingFileId,
    panelView,
    pendingDecision,
    previewFile,
    setAcceptScore,
    setActiveAnnotateField,
    setComment,
    setCommentMode,
    setComposerText,
    setFinishReason,
    setPanelView,
    setPendingDecision,
    setPreviewFile,
    setShowFinishModal,
    showFinishModal,
  };
}

export type CriterionReviewActions = ReturnType<typeof useCriterionReviewActions>;
