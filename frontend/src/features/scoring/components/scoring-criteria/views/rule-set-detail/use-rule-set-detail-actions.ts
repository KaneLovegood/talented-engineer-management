'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useCallback } from 'react';

import {
  activateVersion,
  cloneVersion,
  deactivateVersion,
  deleteCriterion,
  deleteVersion,
  extractDeleteBlockedPayload,
  publishVersion,
  saveCriterion,
} from '@/features/scoring/api/scoring.api';
import { scoringQueryKeys, versionsQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type {
  BlockingCycleInfo,
  CriterionInput,
  EvaluationCriterion,
  RuleSetVersion,
  ScoringDeleteBlockedState,
  ScoringRuleSet,
  VersionDeactivateBlockedResponse,
} from '@/features/scoring/types/scoring.types';
import type { FormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';
import { notification, notifyApiError } from '@/lib/notification';

import {
  buildBlockedStateFromErrorPayload,
  buildBlockedStateFromVersionUsage,
} from '../../dialogs/scoring-delete-blocked-modal';
import type { RuleSetDetailSection } from './rule-set-detail.types';

interface UseRuleSetDetailActionsParams {
  criteria: EvaluationCriterion[];
  formSync: FormTemplateSyncStatus;
  onSelectSection: (section: RuleSetDetailSection) => void;
  onSelectVersion: (versionId: string) => void;
  selectedRuleSet: ScoringRuleSet | null;
  selectedRuleSetId: string;
  selectedVersion: RuleSetVersion | null;
  selectedVersionId: string;
  setDeactivateBlockedData: (
    data: { blockingCycleCount: number; cycles: BlockingCycleInfo[] } | null,
  ) => void;
  setDeactivateConfirmIntent: (intent: 'deactivate' | 'delete' | null) => void;
  setDeleteCriterionId: (id: string | null) => void;
  setDeleteVersionBlocked: (state: ScoringDeleteBlockedState | null) => void;
  setEditing: (criterion: EvaluationCriterion | null) => void;
  setSelectedRuleSetId: (id: string) => void;
  setSelectedVersionId: (id: string) => void;
  setShowActivateVersionConfirm: (open: boolean) => void;
  setShowDeleteVersionConfirm: (open: boolean) => void;
  setShowForm: (open: boolean) => void;
  setShowPublishConfirm: (open: boolean) => void;
  versions: RuleSetVersion[];
}

export function useRuleSetDetailActions({
  criteria,
  formSync,
  onSelectSection,
  onSelectVersion,
  selectedRuleSet,
  selectedRuleSetId,
  selectedVersion,
  selectedVersionId,
  setDeactivateBlockedData,
  setDeactivateConfirmIntent,
  setDeleteCriterionId,
  setDeleteVersionBlocked,
  setEditing,
  setSelectedRuleSetId,
  setSelectedVersionId,
  setShowActivateVersionConfirm,
  setShowDeleteVersionConfirm,
  setShowForm,
  setShowPublishConfirm,
  versions,
}: UseRuleSetDetailActionsParams) {
  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      input,
      isPartial,
      diff,
    }: {
      id?: string;
      input: CriterionInput;
      isPartial?: boolean;
      diff?: Partial<CriterionInput>;
    }) => saveCriterion(selectedVersionId, input, id, { isPartial, diff }),
    onSuccess: (saved) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(selectedVersionId),
        (current = []) => [saved, ...current.filter((item) => item.id !== saved.id)],
      );
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteCriterion,
    onSuccess: (_, id) => {
      queryClient.setQueryData<EvaluationCriterion[]>(
        scoringQueryKeys.criteria(selectedVersionId),
        (current = []) => current.filter((item) => item.id !== id),
      );
    },
  });
  const deleteVersionMutation = useMutation({ mutationFn: deleteVersion });
  const cloneMutation = useMutation({
    mutationFn: ({ ruleSetId, sourceVersionId }: { ruleSetId: string; sourceVersionId?: string }) =>
      cloneVersion(ruleSetId, sourceVersionId),
  });
  const deactivateVersionMutation = useMutation({ mutationFn: deactivateVersion });
  const activateVersionMutation = useMutation({ mutationFn: activateVersion });
  const publishMutation = useMutation({ mutationFn: publishVersion });

  const isBusy =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    deleteVersionMutation.isPending ||
    cloneMutation.isPending ||
    deactivateVersionMutation.isPending ||
    activateVersionMutation.isPending ||
    publishMutation.isPending;

  const refreshSelection = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: scoringQueryKeys.versions(selectedRuleSetId) }),
      queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criteria(selectedVersionId) }),
    ]);
  }, [queryClient, selectedRuleSetId, selectedVersionId]);

  async function save(
    input: CriterionInput,
    id?: string,
    isPartial?: boolean,
    diff?: Partial<CriterionInput>,
  ) {
    const prevCriterion = id ? criteria.find((item) => item.id === id) : null;
    const prevKeys = (prevCriterion?.inputSchema ?? [])
      .map((f) => f.key)
      .sort()
      .join('|');
    const saved = await saveMutation.mutateAsync({ id, input, isPartial, diff });
    setEditing(null);
    setShowForm(false);
    notification.success(id ? 'Đã cập nhật tiêu chí.' : 'Đã thêm tiêu chí.');
    const nextKeys = (saved.inputSchema ?? [])
      .map((f) => f.key)
      .sort()
      .join('|');
    if (
      id &&
      prevCriterion &&
      formSync.assignedCodes.has(prevCriterion.code.toUpperCase()) &&
      prevKeys !== nextKeys
    ) {
      notification.info(
        'Trường dữ liệu của tiêu chí vừa thay đổi — hãy kiểm tra lại hiển thị trên mẫu đơn.',
      );
    }
    await queryClient.invalidateQueries({
      queryKey: scoringQueryKeys.versions(selectedRuleSetId),
    });
  }

  async function remove(id: string) {
    const removedCriterion = criteria.find((item) => item.id === id);
    try {
      await deleteMutation.mutateAsync(id);
      notification.success('Đã xóa tiêu chí.');
      if (removedCriterion && formSync.assignedCodes.has(removedCriterion.code.toUpperCase())) {
        notification.warning(
          'Tiêu chí vừa xóa đang gắn trên mẫu đơn giấy. Vui lòng cập nhật lại mẫu đơn trước khi công bố.',
        );
      }
      setDeleteCriterionId(null);
      setEditing(null);
      setShowForm(false);
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể xóa tiêu chí. Vui lòng thử lại.',
        id: 'delete-criterion-error',
      });
      throw error;
    }
  }

  async function clone(sourceVersionId?: string) {
    try {
      const targetSourceId = sourceVersionId ?? selectedVersionId ?? undefined;
      const version = await cloneMutation.mutateAsync({
        ruleSetId: selectedRuleSetId,
        sourceVersionId: targetSourceId,
      });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
      onSelectVersion(version.id);
      notification.success(`Đã tạo phiên bản chỉnh sửa ${version.versionNumber}.`);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tạo phiên bản mới. Vui lòng thử lại.',
        id: 'clone-scoring-version-error',
      });
    }
  }

  async function handleDeactivateVersion(proceedToDelete = false) {
    if (!selectedVersion) {
      return;
    }
    try {
      const updated = await deactivateVersionMutation.mutateAsync(selectedVersion.id);
      setDeactivateConfirmIntent(null);
      queryClient.setQueryData<RuleSetVersion[]>(
        scoringQueryKeys.versions(selectedRuleSetId),
        (current = []) => current.map((v) => (v.id === updated.id ? updated : v)),
      );
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      notification.success(`Đã dừng hoạt động phiên bản ${selectedVersion.versionNumber}.`);
      if (proceedToDelete) {
        setShowDeleteVersionConfirm(true);
      }
    } catch (error) {
      setDeactivateConfirmIntent(null);
      if (
        axios.isAxiosError(error) &&
        error.response?.data &&
        (error.response.data as { code?: string }).code ===
          'SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED'
      ) {
        const payload = error.response.data as VersionDeactivateBlockedResponse;
        setDeactivateBlockedData(payload.blockers);
        return;
      }
      notifyApiError(error, {
        fallback: 'Không thể dừng hoạt động phiên bản này.',
        id: 'deactivate-version-error',
      });
    }
  }

  function requestDeleteSelectedVersion() {
    if (!selectedVersion || !selectedRuleSet) {
      return;
    }
    const usage = selectedVersion.usage;
    const hasBlockingUsage = Boolean(
      usage &&
      ((usage.activeCycleCount ?? 0) > 0 ||
        usage.applicationCount > 0 ||
        usage.externalRuleSourceReferenceCount > 0 ||
        (usage.isInUse && usage.endedCycleCount === undefined)),
    );
    if (hasBlockingUsage) {
      setDeleteVersionBlocked(
        buildBlockedStateFromVersionUsage(selectedRuleSet, selectedVersion, 'version'),
      );
      return;
    }
    setShowDeleteVersionConfirm(true);
  }

  async function handleActivateVersion() {
    if (!selectedVersion) {
      return;
    }
    try {
      const updated = await activateVersionMutation.mutateAsync(selectedVersion.id);
      setShowActivateVersionConfirm(false);
      queryClient.setQueryData<RuleSetVersion[]>(
        scoringQueryKeys.versions(selectedRuleSetId),
        (current = []) => current.map((v) => (v.id === updated.id ? updated : v)),
      );
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      notification.success(`Đã kích hoạt lại phiên bản ${selectedVersion.versionNumber}.`);
    } catch (error) {
      setShowActivateVersionConfirm(false);
      notifyApiError(error, {
        fallback: 'Không thể kích hoạt phiên bản này.',
        id: 'activate-version-error',
      });
    }
  }

  async function removeSelectedVersion() {
    if (!selectedVersion || !selectedRuleSet) {
      return;
    }
    const isLastVersion = versions.length <= 1;
    try {
      await deleteVersionMutation.mutateAsync(selectedVersion.id);
      setShowDeleteVersionConfirm(false);
      if (isLastVersion) {
        setSelectedVersionId('');
        setSelectedRuleSetId('');
        queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(selectedVersion.id) });
        await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSets() });
        notification.success(
          `Đã xóa phiên bản ${selectedVersion.versionNumber} và bộ tiêu chí "${selectedRuleSet.name}".`,
        );
      } else {
        onSelectVersion(versions.find((item) => item.id !== selectedVersion.id)?.id ?? '');
        queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(selectedVersion.id) });
        await queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.versions(selectedRuleSetId),
        });
        notification.success(`Đã xóa vĩnh viễn phiên bản ${selectedVersion.versionNumber}.`);
      }
    } catch (error) {
      const blockedPayload = extractDeleteBlockedPayload(error);
      if (blockedPayload) {
        setShowDeleteVersionConfirm(false);
        void queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.versions(selectedRuleSetId),
        });
        setDeleteVersionBlocked(
          buildBlockedStateFromErrorPayload(blockedPayload, {
            scope: 'version',
            ruleSetId: selectedRuleSet.id,
            ruleSetName: selectedRuleSet.name,
            entryCohortCode: selectedRuleSet.entryCohortCode,
            versionId: selectedVersion.id,
            versionNumber: selectedVersion.versionNumber,
          }),
        );
        return;
      }
      notifyApiError(error, {
        fallback: 'Không thể xóa vĩnh viễn phiên bản này.',
        id: 'delete-scoring-version-error',
      });
    }
  }

  function requestPublish() {
    if (formSync.orphanedCodes.length > 0) {
      notification.error(
        'Mẫu đơn xét tuyển còn gắn tiêu chí đã bị xóa. Vui lòng cập nhật mẫu đơn trước khi công bố.',
      );
      onSelectSection('form');
      return;
    }
    setShowPublishConfirm(true);
  }

  async function publish() {
    if (!selectedVersion) {
      return;
    }
    try {
      const currentVersions = await queryClient.fetchQuery(versionsQueryOptions(selectedRuleSetId));
      const currentVersion = currentVersions.find((version) => version.id === selectedVersion.id);
      if (!currentVersion || currentVersion.status !== 'DRAFT') {
        await refreshSelection();
        setShowPublishConfirm(false);
        notification.error('Phiên bản đã thay đổi. Vui lòng kiểm tra lại trước khi công bố.');
        return;
      }
      const published = await publishMutation.mutateAsync(currentVersion);
      setShowPublishConfirm(false);
      queryClient.setQueryData<RuleSetVersion[]>(
        scoringQueryKeys.versions(selectedRuleSetId),
        (current = []) => current.map((item) => (item.id === published.id ? published : item)),
      );
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      notification.success(`Đã công bố phiên bản ${published.versionNumber}.`);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể công bố phiên bản. Vui lòng thử lại.',
        id: 'publish-scoring-version-error',
      });
      await refreshSelection();
    }
  }

  return {
    activateVersionMutation,
    clone,
    cloneMutation,
    deactivateVersionMutation,
    deleteMutation,
    deleteVersionMutation,
    handleActivateVersion,
    handleDeactivateVersion,
    isBusy,
    publish,
    publishMutation,
    refreshSelection,
    remove,
    removeSelectedVersion,
    requestDeleteSelectedVersion,
    requestPublish,
    save,
  };
}
