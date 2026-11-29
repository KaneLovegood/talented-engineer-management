'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  completeActiveEdit,
  getActiveEditImpact,
  reopenPausedCycles,
  unlockForActiveEdit,
} from '@/features/scoring/api/scoring-active-edit.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  PausedCycleReopenCandidate,
  RuleSetVersion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

export interface ActiveEditUnlockTarget {
  ruleSet: ScoringRuleSet;
  version: RuleSetVersion;
}

export interface ActiveEditReopenModalState {
  pausedCycles: PausedCycleReopenCandidate[];
  ruleSetName: string;
  versionId: string;
}

interface UseRuleSetActiveEditOptions {
  onFallbackClone?: (ruleSet: ScoringRuleSet, versionId?: string) => void;
  onUnlocked?: (ruleSetId: string, versionId: string) => void;
}

export function useRuleSetActiveEdit(options: UseRuleSetActiveEditOptions = {}) {
  const { onFallbackClone, onUnlocked } = options;
  const queryClient = useQueryClient();

  const [unlockTarget, setUnlockTarget] = useState<ActiveEditUnlockTarget | null>(null);
  const [reopenModalState, setReopenModalState] = useState<ActiveEditReopenModalState | null>(null);

  const impactQuery = useQuery({
    queryKey: [
      'scoring',
      'version',
      unlockTarget?.version.id ?? 'none',
      'active-edit-impact',
    ] as const,
    queryFn: () => getActiveEditImpact(unlockTarget!.version.id),
    enabled: Boolean(unlockTarget?.version.id),
    retry: false,
  });

  const unlockMutation = useMutation({
    mutationFn: ({
      expectedUpdatedAt,
      versionId,
    }: {
      expectedUpdatedAt?: string;
      ruleSetId: string;
      versionId: string;
    }) => unlockForActiveEdit(versionId, { confirmed: true, expectedUpdatedAt }),
    onSuccess: (res, vars) => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all ?? ['scoring'] });
      void queryClient.invalidateQueries({ queryKey: ['admission-cycles'] });
      setUnlockTarget(null);
      notification.success(
        `Đã mở khóa bộ tiêu chí để chỉnh sửa (tạm ngưng ${res.pausedCycleCount} đợt, xóa ${res.deletedApplicationCount} hồ sơ).`,
      );
      onUnlocked?.(vars.ruleSetId, res.version.id || vars.versionId);
    },
    onError: (error) => {
      notifyApiError(error, {
        fallback: 'Không thể mở khóa chỉnh sửa cho bộ tiêu chí.',
        id: 'unlock-active-edit-error',
      });
    },
  });

  const completeMutation = useMutation({
    mutationFn: (vars: { expectedUpdatedAt?: string; ruleSetName: string; versionId: string }) =>
      completeActiveEdit(vars.versionId, { expectedUpdatedAt: vars.expectedUpdatedAt }),
    onSuccess: (res, vars) => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all ?? ['scoring'] });
      void queryClient.invalidateQueries({ queryKey: ['admission-cycles'] });
      notification.success(
        `Đã kích hoạt lại phiên bản v${res.version.versionNumber} và đồng bộ ${res.syncedCycleCount} đợt.`,
      );
      if (res.pausedCycles.length > 0) {
        setReopenModalState({
          versionId: res.version.id || vars.versionId,
          ruleSetName: vars.ruleSetName,
          pausedCycles: res.pausedCycles,
        });
      }
    },
    onError: (error) => {
      notifyApiError(error, {
        fallback: 'Không thể hoàn tất chỉnh sửa và kích hoạt lại bộ tiêu chí.',
        id: 'complete-active-edit-error',
      });
    },
  });

  const reopenMutation = useMutation({
    mutationFn: ({ cycleIds, versionId }: { cycleIds: string[]; versionId: string }) =>
      reopenPausedCycles(versionId, cycleIds),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all ?? ['scoring'] });
      void queryClient.invalidateQueries({ queryKey: ['admission-cycles'] });
      setReopenModalState(null);
      if (res.reopenedCount > 0) {
        notification.success(`Đã mở lại ${res.reopenedCount} đợt để tiếp tục nhận hồ sơ.`);
      } else {
        notification.info('Các đợt vẫn được giữ ở trạng thái tạm ngưng.');
      }
    },
    onError: (error) => {
      notifyApiError(error, {
        fallback: 'Không thể mở lại các đợt đã chọn.',
        id: 'reopen-paused-cycles-error',
      });
    },
  });

  const impactErrorMessage = impactQuery.error ? scoringErrorMessage(impactQuery.error) : null;

  return {
    closeReopenModal: () => setReopenModalState(null),
    closeUnlockModal: () => setUnlockTarget(null),
    confirmReopen: (cycleIds: string[]) => {
      if (!reopenModalState) {
        return;
      }
      reopenMutation.mutate({
        versionId: reopenModalState.versionId,
        cycleIds,
      });
    },
    confirmUnlock: () => {
      if (!unlockTarget) {
        return;
      }
      unlockMutation.mutate({
        ruleSetId: unlockTarget.ruleSet.id,
        versionId: unlockTarget.version.id,
        expectedUpdatedAt: unlockTarget.version.updatedAt,
      });
    },
    fallbackClone: () => {
      if (!unlockTarget) {
        return;
      }
      const { ruleSet, version } = unlockTarget;
      setUnlockTarget(null);
      onFallbackClone?.(ruleSet, version.id);
    },
    impact: impactQuery.data ?? null,
    impactErrorMessage,
    isCompleting: completeMutation.isPending,
    isImpactLoading: Boolean(unlockTarget) && impactQuery.isPending,
    isReopening: reopenMutation.isPending,
    isUnlocking: unlockMutation.isPending,
    openUnlockModal: (ruleSet: ScoringRuleSet, version: RuleSetVersion) =>
      setUnlockTarget({ ruleSet, version }),
    reopenModalState,
    requestCompleteActiveEdit: (vars: {
      expectedUpdatedAt?: string;
      ruleSetName: string;
      versionId: string;
    }) => completeMutation.mutate(vars),
    unlockTarget,
  };
}
