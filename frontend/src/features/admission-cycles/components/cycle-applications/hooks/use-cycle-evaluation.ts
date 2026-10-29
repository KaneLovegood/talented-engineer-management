'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import {
  type ApplicationReviewDecision,
  getReviewerApplicationDetails,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { EVIDENCE_REVIEW_RESULT_KEY } from '@/features/scoring/utils/evidence-review-tab';
import { notification } from '@/lib/notification';

interface UseCycleEvaluationArgs {
  applications: any[];
  canApprove: boolean;
  cycleId: string;
  isRosterCycle: boolean;
  onCloseDetail: () => void;
  onEvaluationComplete?: () => void;
  selectedAppId: string | null;
}

// Workspace chấm + quyết định phê duyệt từng hồ sơ, tách từ
// admission-cycle-applications-view.tsx (không đổi logic).
export function useCycleEvaluation({
  applications,
  canApprove,
  cycleId,
  isRosterCycle,
  onCloseDetail,
  onEvaluationComplete,
  selectedAppId,
}: UseCycleEvaluationArgs) {
  const queryClient = useQueryClient();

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

  const {
    data: detail = null,
    isPending: isPendingDetail,
    isError: isErrorDetail,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    enabled: Boolean(selectedAppId),
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    queryKey: ['reviewer', 'application-detail', selectedAppId],
  });

  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const [isAdjusting, setIsAdjusting] = useState(false);
  // Cán bộ tiếp tục xử lý theo allowedActions kể cả khi đợt hết hạn/ENDED;
  // chỉ sinh viên bị chặn. Vì đây là giao diện cán bộ nên không khóa theo đợt.
  const isReadOnly = (isEvaluated && !isAdjusting) || !canApprove;

  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState<string>('');
  const [decisionReason, setDecisionReason] = useState<string>('');
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  useEffect(() => {
    setIsAdjusting(false);
    setDecisionReason('');
  }, [selectedAppId]);

  useEffect(() => {
    if (detail) {
      if (
        detail.status === 'APPROVED' ||
        detail.status === 'REJECTED' ||
        detail.status === 'NEEDS_SUPPLEMENT'
      ) {
        setAppStatus(detail.status);
      } else {
        setAppStatus('');
      }

      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalReviewStatuses(statuses);
      setDecisionReason(detail.decisionReason ?? '');

      const autoMap: Record<string, boolean> = {};
      const scoreMap: Record<string, number> = {};

      detail.criteria?.forEach((crit: any) => {
        const existing = detail.scoreBreakdown?.find((b: any) => b.criterionCode === crit.code);
        if (existing) {
          autoMap[crit.code] = existing.isAutoScored !== false;
          scoreMap[crit.code] = Number(existing.score);
        } else {
          autoMap[crit.code] = true;
          scoreMap[crit.code] = 0;
        }
      });

      setAutoScoring(autoMap);
      setManualScores(scoreMap);

      const isAlreadyDecided =
        detail.status === 'APPROVED' ||
        detail.status === 'REJECTED' ||
        detail.status === 'NEEDS_SUPPLEMENT';

      if (!isAlreadyDecided) {
        const submittedAchs = detail.achievements ?? [];
        const allReviewed =
          submittedAchs.length > 0 &&
          submittedAchs.every(
            (ach: any) =>
              (statuses[ach.sourceAchievementId] || ach.reviewStatus || 'PENDING') !== 'PENDING',
          );
        const hasBlockingMandatory = (detail.criteria ?? []).some((crit: any) => {
          if (!crit.isMandatory) {
            return false;
          }
          const matchedAch = submittedAchs.find((a: any) => a.criterionCode === crit.code);
          if (!matchedAch) {
            return true;
          }
          const st =
            statuses[matchedAch.sourceAchievementId] || matchedAch.reviewStatus || 'PENDING';
          return st !== 'APPROVED';
        });

        if (allReviewed && !hasBlockingMandatory) {
          setAppStatus('APPROVED');
        }
      }
    }
  }, [detail]);

  // Tab thẩm định minh chứng (mở ở tab trình duyệt mới) ghi kết quả vào
  // localStorage; tab này tải lại chi tiết khi quay lại hoặc nhận sự kiện để
  // trạng thái từng tiêu chí trong danh sách đổi theo ngay.
  useEffect(() => {
    if (!selectedAppId) {
      return;
    }
    const refreshDetail = () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === EVIDENCE_REVIEW_RESULT_KEY) {
        refreshDetail();
      }
    };
    window.addEventListener('focus', refreshDetail);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('focus', refreshDetail);
      window.removeEventListener('storage', handleStorage);
    };
  }, [queryClient, selectedAppId]);

  const scoringDetails = useMemo(() => {
    if (!detail?.criteria) {
      return { items: [], totalScore: 0 };
    }

    let totalScoreSum = 0;
    const computedMap = new Map<string, any>();
    for (const row of (detail as any).computedBreakdown ?? []) {
      computedMap.set(row.criterionCode, row);
    }

    const items = detail.criteria.map((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      const isAuto = autoScoring[crit.code] !== false;

      const computedRow = computedMap.get(crit.code);
      const autoScore = computedRow ? Number(computedRow.score ?? 0) : 0;
      const isDisqualified = Boolean(computedRow?.disqualified);

      const manualScoreVal = manualScores[crit.code];
      const activeScore = isAuto
        ? autoScore
        : typeof manualScoreVal === 'number'
          ? manualScoreVal
          : autoScore;

      totalScoreSum += Number(activeScore || 0);

      return {
        activeScore: Math.round(activeScore * 100) / 100,
        autoScore: Math.round(autoScore * 100) / 100,
        criterion: crit,
        isAuto,
        isDisqualified,
        matchedAch,
        evidenceReviewStatus: computedRow?.evidenceReviewStatus ?? null,
        details: computedRow?.details ?? {
          explanation: computedRow?.evaluationExplanation,
        },
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores, localReviewStatuses]);

  const mandatoryCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria.filter((c: any) => c.isMandatory);
  }, [detail?.criteria]);

  const pendingMandatoryCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria.filter((crit: any) => {
      if (!crit.isMandatory) {
        return false;
      }
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        return true;
      }
      const st =
        localReviewStatuses[matchedAch.sourceAchievementId] || matchedAch.reviewStatus || 'PENDING';
      return st === 'PENDING';
    });
  }, [detail?.criteria, detail?.achievements, localReviewStatuses]);

  const hasUnreviewedMandatory = pendingMandatoryCriteria.length > 0;

  const hasFailedMandatory = useMemo(() => {
    if (!detail?.criteria) {
      return false;
    }
    return mandatoryCriteria.some((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        return true;
      }
      const st =
        localReviewStatuses[matchedAch.sourceAchievementId] || matchedAch.reviewStatus || 'PENDING';
      return st === 'REJECTED' || st === 'NEEDS_SUPPLEMENT';
    });
  }, [mandatoryCriteria, detail?.achievements, localReviewStatuses]);

  // Hồ sơ tóm tắt của dòng đang duyệt (fallback khi detail thiếu trường).
  const selectedAppSummary = useMemo(
    () => applications.find((a: any) => a.id === selectedAppId) ?? null,
    [applications, selectedAppId],
  );

  // Workspace chỉ liệt kê tiêu chí sinh viên đã nộp (nộp gì có đó).
  // Tiêu chí bắt buộc còn thiếu vẫn giữ lại để GV thấy lý do chặn phê duyệt.
  const visibleReviewCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    const submittedCodes = new Set((detail.achievements ?? []).map((a: any) => a.criterionCode));
    return detail.criteria.filter((crit: any) => submittedCodes.has(crit.code) || crit.isMandatory);
  }, [detail?.achievements, detail?.criteria]);

  // Mutations
  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      reason,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      reason?: string;
      status: ApplicationReviewDecision;
      score?: number;
      scoreBreakdown?: Array<Record<string, unknown>>;
    }) => updateReviewerApplicationStatus(appId, status, score, scoreBreakdown, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.endSummary(cycleId) });
      notification.success('Đã lưu quyết định phê duyệt hồ sơ thành công!');
      setIsAdjusting(false);
      onCloseDetail();
      onEvaluationComplete?.();
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) {
      return;
    }
    if (appStatus === 'APPROVED' && hasUnreviewedMandatory) {
      notification.error(
        `Vui lòng thẩm định tất cả các tiêu chí bắt buộc trước khi phê duyệt đạt (còn ${pendingMandatoryCriteria.length} tiêu chí chưa thẩm định).`,
      );
      return;
    }
    if (appStatus !== 'APPROVED' && appStatus !== 'REJECTED' && appStatus !== 'NEEDS_SUPPLEMENT') {
      notification.error('Vui lòng chọn quyết định phê duyệt (Đạt, Không đạt hoặc Cần bổ sung).');
      return;
    }
    if (appStatus === 'APPROVED' && hasFailedMandatory) {
      notification.error(
        'Không thể phê duyệt Đạt do có tiêu chí bắt buộc không đạt hoặc thiếu minh chứng.',
      );
      return;
    }
    if (appStatus === 'APPROVED' && detail?.status === 'DRAFT') {
      notification.error('Không thể duyệt đạt hồ sơ chưa được nộp.');
      return;
    }
    if (
      isRosterCycle &&
      (appStatus === 'REJECTED' || appStatus === 'NEEDS_SUPPLEMENT') &&
      !decisionReason.trim()
    ) {
      notification.error('Vui lòng nhập lý do cho quyết định không đạt hoặc cần bổ sung.');
      return;
    }

    const scoreBreakdown = scoringDetails.items
      .filter((item: any) => !item.isAuto)
      .map((item: any) => ({
        criterionCode: item.criterion.code,
        criterionName: item.criterion.name,
        score: item.activeScore,
        isAutoScored: false,
      }));

    updateAppStatusMutation.mutate({
      appId: detail.id,
      reason: decisionReason.trim() || undefined,
      status: appStatus as ApplicationReviewDecision,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  return {
    appStatus,
    decisionReason,
    detail,
    detailError,
    handleOpenLetter,
    handleOpenPlan,
    handleSaveEvaluation,
    hasFailedMandatory,
    hasUnreviewedMandatory,
    isAdjusting,
    isErrorDetail,
    isPendingDetail,
    isReadOnly,
    loadingDocId,
    localReviewStatuses,
    mandatoryCriteria,
    refetchDetail,
    scoringDetails,
    selectedAppSummary,
    setAppStatus,
    setDecisionReason,
    setIsAdjusting,
    setViewingLetterApp,
    setViewingPlanApp,
    updateAppStatusMutation,
    viewingLetterApp,
    viewingPlanApp,
    visibleReviewCriteria,
  };
}

export type CycleEvaluation = ReturnType<typeof useCycleEvaluation>;
