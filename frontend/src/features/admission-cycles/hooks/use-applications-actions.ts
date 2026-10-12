import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ChangeEvent, useState } from 'react';

import {
  confirmReviewerApplication,
  getReviewerApplicationDetails,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
  getCycleProposal,
  publishCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { CycleApplicationSummary } from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification } from '@/lib/notification';

interface UseApplicationsActionsParams {
  cycleId: string;
}

export function useApplicationsActions({ cycleId }: UseApplicationsActionsParams) {
  const queryClient = useQueryClient();

  const { canRead, canUpdate, canApprove: canApproveRbac } = useRbac();
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  const [outcomeApp, setOutcomeApp] = useState<any | null>(null);
  const confirmMutation = useMutation({
    mutationFn: (app: any) => confirmReviewerApplication(app.id),
    onSuccess: (_data, app: any) => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', app?.id],
      });
      notification.success('Đã xác nhận hồ sơ thành công.');
      setOutcomeApp(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const bulkConfirmMutation = useMutation({
    mutationFn: async (apps: any[]) => {
      const settled = await Promise.allSettled(
        apps.map((app) => confirmReviewerApplication(app.id)),
      );
      return {
        failed: settled.filter((r) => r.status === 'rejected').length,
        total: apps.length,
      };
    },
    onSuccess: ({ failed, total }) => {
      const succeeded = total - failed;
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      if (failed === 0) {
        notification.success(`Đã xác nhận ${succeeded} hồ sơ đạt.`);
      } else if (succeeded === 0) {
        notification.error('Không thể xác nhận hồ sơ. Vui lòng thử lại.');
      } else {
        notification.warning(`Đã xác nhận ${succeeded}/${total} hồ sơ, ${failed} hồ sơ thất bại.`);
      }
      setIsBulkConfirmOpen(false);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  // Quy trình phê duyệt & công bố danh sách trúng tuyển theo quy chế
  const proposalQuery = useQuery({
    enabled: Boolean(cycleId),
    queryKey: ['program-cycles', cycleId, 'proposal'],
    queryFn: () => getCycleProposal(cycleId),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const publishProposalMutation = useMutation({
    mutationFn: () => publishCycleProposal(cycleId),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', cycleId, 'proposal'], data);
      notification.success(
        'Đã công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên!',
      );
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi công bố kết quả.');
    },
  });

  // Paper Dialog & Modal states
  const [isPaperDialogOpen, setIsPaperDialogOpen] = useState(false);
  const [paperStudentCode, setPaperStudentCode] = useState('');
  const [confirmApp, setConfirmApp] = useState<CycleApplicationSummary | null>(null);
  const [confirmScanFile, setConfirmScanFile] = useState<File | null>(null);
  const [confirmAttachmentId, setConfirmAttachmentId] = useState<string | null>(null);
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  const confirmPaperMutation = useMutation({
    mutationFn: async () => {
      if (!confirmApp) {
        return;
      }
      return confirmPaperApplication(cycleId, confirmApp.id, {
        note: confirmNote.trim() || undefined,
        paperFormAttachmentId: confirmAttachmentId ?? undefined,
      });
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã xác nhận tiếp nhận hồ sơ giấy.');
      setConfirmApp(null);
      setConfirmScanFile(null);
      setConfirmAttachmentId(null);
      setConfirmNote('');
    },
  });

  async function handleConfirmScanUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setConfirmScanFile(file);
    setIsUploadingScan(true);
    try {
      const res = await uploadAchievementAttachment(file);
      setConfirmAttachmentId(res.id);
      notification.success('Đã tải lên tệp scan đơn đã ký.');
    } catch {
      notification.error('Không thể tải tệp lên. Vui lòng thử lại.');
    } finally {
      setIsUploadingScan(false);
    }
  }

  // Separate Modal states for Xem đơn xét tuyển and Xem kế hoạch học tập
  const [viewingLetterApp, setViewingLetterApp] = useState<{
    studentName: string;
    studentCode: string;
    applicationForm: any;
    submittedAt?: string | null;
    achievements: any[];
    selections: Record<string, string[]>;
    criteria: any[];
  } | null>(null);

  const [viewingPlanApp, setViewingPlanApp] = useState<{
    studentName: string;
    studentCode: string;
    studyPlan: any;
    submittedAt?: string | null;
  } | null>(null);

  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  const handleOpenLetter = async (app: any) => {
    // Luôn tải chi tiết để lá đơn map đúng giá trị minh chứng đã nộp
    // (không chỉ applicationForm và càng không phải tên tiêu chí).
    setLoadingDocId(app.id);
    try {
      const details = await getReviewerApplicationDetails(app.id);
      const detailAchievements: any[] = details.achievements ?? app.achievements ?? [];
      const mapped = detailAchievements.map((ach: any) => {
        const snap = ach.snapshot || {};
        return {
          ...snap,
          id: ach.id,
          title: snap.title || ach.achievementTypeName || 'Thành tích',
          numericValue: snap.numericValue ?? null,
          textValue: snap.textValue ?? null,
          level: snap.level ?? null,
          issuer: snap.issuer ?? '',
          attributes: snap.attributes || {},
          achievementType: snap.achievementType || {
            code: snap.achievementTypeCode || '',
          },
        };
      });
      const selMap: Record<string, string[]> = {};
      for (const ach of detailAchievements) {
        if (ach.criterionCode) {
          if (!selMap[ach.criterionCode]) {
            selMap[ach.criterionCode] = [];
          }
          selMap[ach.criterionCode].push(ach.id);
        }
      }
      setViewingLetterApp({
        studentName: details.studentName || app.studentName,
        studentCode: details.studentCode || app.studentCode,
        applicationForm: details.applicationForm || app.applicationForm || {},
        submittedAt: details.submittedAt || app.submittedAt,
        achievements: mapped,
        selections: selMap,
        criteria: details.criteria || [],
      });
    } catch {
      if (app.applicationForm) {
        setViewingLetterApp({
          studentName: app.studentName,
          studentCode: app.studentCode,
          applicationForm: app.applicationForm,
          submittedAt: app.submittedAt,
          achievements: [],
          selections: {},
          criteria: [],
        });
      } else {
        notification.error('Không thể tải thông tin đơn xét tuyển.');
      }
    } finally {
      setLoadingDocId(null);
    }
  };

  const handleOpenPlan = async (app: any) => {
    if (app.studyPlan) {
      setViewingPlanApp({
        studentName: app.studentName,
        studentCode: app.studentCode,
        studyPlan: app.studyPlan,
        submittedAt: app.submittedAt,
      });
      return;
    }
    setLoadingDocId(app.id);
    try {
      const details = await getReviewerApplicationDetails(app.id);
      setViewingPlanApp({
        studentName: details.studentName || app.studentName,
        studentCode: details.studentCode || app.studentCode,
        studyPlan: details.studyPlan || {},
        submittedAt: details.submittedAt || app.submittedAt,
      });
    } catch {
      notification.error('Không thể tải thông tin kế hoạch học tập.');
    } finally {
      setLoadingDocId(null);
    }
  };

  return {
    bulkConfirmMutation,
    canApprove,
    confirmApp,
    confirmAttachmentId,
    confirmMutation,
    confirmNote,
    confirmPaperMutation,
    confirmScanFile,
    handleConfirmScanUpload,
    handleOpenLetter,
    handleOpenPlan,
    hasReadPermission,
    hasUpdatePermission,
    isBulkConfirmOpen,
    isPaperDialogOpen,
    isUploadingScan,
    loadingDocId,
    outcomeApp,
    paperStudentCode,
    proposalDetail,
    proposalQuery,
    proposalStatus,
    publishProposalMutation,
    setConfirmApp,
    setConfirmAttachmentId,
    setConfirmNote,
    setConfirmScanFile,
    setIsBulkConfirmOpen,
    setIsPaperDialogOpen,
    setOutcomeApp,
    setPaperStudentCode,
    setViewingLetterApp,
    setViewingPlanApp,
    viewingLetterApp,
    viewingPlanApp,
  };
}

export type ApplicationsActions = ReturnType<typeof useApplicationsActions>;
