'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import {
  type ApplicationReviewDecision,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { notification } from '@/lib/notification';

interface UseWorkspaceScoringArgs {
  canApprove: boolean;
  detail: any;
  onCloseDetail: () => void;
  selectedAppId: string | null;
}

// Chấm điểm + quyết định phê duyệt từng hồ sơ,
// tách từ applications-view.tsx (không đổi logic).
export function useWorkspaceScoring({
  canApprove,
  detail,
  onCloseDetail,
  selectedAppId,
}: UseWorkspaceScoringArgs) {
  const queryClient = useQueryClient();

  // Check if this application is already evaluated / completed
  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const [isAdjusting, setIsAdjusting] = useState(false);
  const isCycleLocked = detail?.cycleStatus ? detail.cycleStatus !== 'IN_PROGRESS' : false;
  const isReadOnly = isCycleLocked || (isEvaluated && !isAdjusting) || !canApprove;

  // Collapsed state for criteria cards: { [criterionCode]: boolean }
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  const toggleCardCollapse = (code: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  // Local state for Evaluation Form
  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState('PENDING');

  // Scoring states per criterion: { [criterionCode]: boolean } for auto-scoring toggle
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  // Manual score input values per criterion: { [criterionCode]: number }
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  // Dynamic evaluation analysis based on mandatory criteria and achievements
  const evaluationAnalysis = useMemo(() => {
    if (!detail?.criteria) {
      return {
        mandatoryCriteria: [],
        hasMandatory: false,
        rejectedMandatory: [],
        supplementMandatory: [],
        pendingMandatory: [],
        approvedMandatory: [],
        canBeApproved: false,
        derivedStatus: 'PENDING',
        statusReason: '',
      };
    }

    const mandatoryCriteria = detail.criteria.filter((c: any) => c.isMandatory);
    const hasMandatory = mandatoryCriteria.length > 0;

    const rejectedMandatory: any[] = [];
    const supplementMandatory: any[] = [];
    const pendingMandatory: any[] = [];
    const approvedMandatory: any[] = [];

    mandatoryCriteria.forEach((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        pendingMandatory.push({ criterion: crit, reason: 'Chưa khai báo minh chứng' });
        return;
      }
      const status =
        localReviewStatuses[matchedAch.sourceAchievementId] ?? matchedAch.reviewStatus ?? 'PENDING';
      if (status === 'REJECTED') {
        rejectedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'NEEDS_SUPPLEMENT') {
        supplementMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'APPROVED') {
        approvedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else {
        pendingMandatory.push({
          criterion: crit,
          achievement: matchedAch,
          reason: 'Chưa thẩm định',
        });
      }
    });

    let derivedStatus: string;
    let statusReason: string;
    let canBeApproved: boolean;

    if (hasMandatory) {
      if (rejectedMandatory.length > 0) {
        derivedStatus = 'REJECTED';
        statusReason = `Tiêu chí bắt buộc "${rejectedMandatory.map((m) => m.criterion.name).join(', ')}" không đạt. Hồ sơ mặc định Không đạt.`;
        canBeApproved = false;
      } else if (supplementMandatory.length > 0) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = `Tiêu chí bắt buộc "${supplementMandatory.map((m) => m.criterion.name).join(', ')}" cần bổ sung minh chứng. Hồ sơ bắt buộc phải bổ sung.`;
        canBeApproved = false;
      } else if (pendingMandatory.length > 0) {
        derivedStatus = 'PENDING';
        statusReason = `Còn ${pendingMandatory.length} tiêu chí bắt buộc chưa được thẩm định đạt (${pendingMandatory.map((m) => m.criterion.name).join(', ')}). Chưa thể phê duyệt hồ sơ.`;
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason =
          'Tất cả các tiêu chí bắt buộc đã được thẩm định đạt. Đủ điều kiện duyệt đạt hồ sơ.';
        canBeApproved = true;
      }
    } else {
      const allAchievements = detail.achievements || [];
      const hasAnyRejected = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'REJECTED';
      });
      const hasAnySupplement = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'NEEDS_SUPPLEMENT';
      });
      const hasAnyPending = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus ?? 'PENDING';
        return st === 'PENDING';
      });

      if (hasAnyRejected) {
        derivedStatus = 'REJECTED';
        statusReason = 'Có minh chứng bị đánh giá không đạt.';
        canBeApproved = true;
      } else if (hasAnySupplement) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = 'Có minh chứng yêu cầu bổ sung.';
        canBeApproved = false;
      } else if (hasAnyPending) {
        derivedStatus = 'PENDING';
        statusReason = 'Còn minh chứng chưa hoàn tất thẩm định.';
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason = 'Tất cả minh chứng đã hoàn tất thẩm định đạt.';
        canBeApproved = true;
      }
    }

    return {
      mandatoryCriteria,
      hasMandatory,
      rejectedMandatory,
      supplementMandatory,
      pendingMandatory,
      approvedMandatory,
      canBeApproved,
      derivedStatus,
      statusReason,
    };
  }, [detail, localReviewStatuses]);

  // Dynamically sync appStatus when evaluation changes during review/adjustment
  useEffect(() => {
    if (!isReadOnly && evaluationAnalysis.derivedStatus) {
      setAppStatus(evaluationAnalysis.derivedStatus);
    }
  }, [evaluationAnalysis.derivedStatus, isReadOnly]);

  // Mutations
  const reviewAchievementMutation = useMutation({
    mutationFn: ({
      appId,
      achId,
      status,
      comment,
    }: {
      appId: string;
      achId: string;
      status: string;
      comment?: string;
    }) => reviewApplicationAchievement(appId, achId, status, comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      notification.success('Đã cập nhật trạng thái thẩm định minh chứng.');
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      status: string;
      score?: number;
      scoreBreakdown?: any[];
    }) =>
      updateReviewerApplicationStatus(
        appId,
        status as ApplicationReviewDecision,
        score,
        scoreBreakdown,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success('Đã lưu kết quả đánh giá và chấm điểm thành công!');
      // Auto exit after scoring as requested
      onCloseDetail();
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  // Sync state when detail loads
  useEffect(() => {
    if (detail) {
      setAppStatus(detail.status || 'PENDING');

      const comments: Record<string, string> = {};
      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalComments(comments);
      setLocalReviewStatuses(statuses);

      // Initialize auto scoring states and manual scores from existing breakdown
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

      // Auto-collapse criteria that have no matched achievement by default to save space
      const initialCollapsed: Record<string, boolean> = {};
      detail.criteria?.forEach((crit: any) => {
        const hasAch = detail.achievements?.some((a: any) => a.criterionCode === crit.code);
        if (!hasAch) {
          initialCollapsed[crit.code] = true;
        }
      });
      setCollapsedCards(initialCollapsed);

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Dynamic scores per criterion consumed directly from backend computedBreakdown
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
      const isAuto = autoScoring[crit.code] !== false; // Default true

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
        criterion: crit,
        matchedAch,
        autoScore: Math.round(autoScore * 100) / 100,
        activeScore: Math.round(activeScore * 100) / 100,
        isAuto,
        isDisqualified,
        evidenceReviewStatus: computedRow?.evidenceReviewStatus ?? null,
        details: computedRow?.details ?? {
          explanation: computedRow?.evaluationExplanation,
        },
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores]);

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) {
      return;
    }

    if (appStatus === 'APPROVED' && !evaluationAnalysis.canBeApproved) {
      notification.error(
        evaluationAnalysis.statusReason ||
          'Không thể duyệt đạt hồ sơ do chưa thẩm định đạt tất cả các tiêu chí bắt buộc.',
      );
      return;
    }

    if (appStatus === 'APPROVED' && evaluationAnalysis.rejectedMandatory.length > 0) {
      notification.error('Không thể duyệt đạt hồ sơ: Có tiêu chí bắt buộc không đạt.');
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
      status: appStatus,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  return {
    appStatus,
    autoScoring,
    collapsedCards,
    evaluationAnalysis,
    handleSaveEvaluation,
    isAdjusting,
    isCycleLocked,
    isEvaluated,
    isReadOnly,
    localComments,
    localReviewStatuses,
    manualScores,
    reviewAchievementMutation,
    scoringDetails,
    setAppStatus,
    setAutoScoring,
    setCollapsedCards,
    setIsAdjusting,
    setLocalComments,
    setLocalReviewStatuses,
    setManualScores,
    toggleCardCollapse,
    updateAppStatusMutation,
  };
}

export type WorkspaceScoring = ReturnType<typeof useWorkspaceScoring>;
