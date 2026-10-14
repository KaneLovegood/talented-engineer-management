'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  activateVersion,
  cloneVersion,
  deactivateVersion,
  deleteCriterion,
  deleteVersion,
  publishVersion,
  saveCriterion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  criteriaQueryOptions,
  ruleSetQueryOptions,
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import {
  type BlockingCycleInfo,
  type CriterionInput,
  type EvaluationCriterion,
  isVersionEditableInPlace,
  type RuleSetVersion,
  type VersionDeactivateBlockedResponse,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

export function useEvaluationManage({
  initialRuleSetId,
  initialVersionId,
  isSystemTemplate = false,
}: {
  initialRuleSetId?: string;
  initialVersionId?: string;
  isSystemTemplate?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedRuleSetId, setSelectedRuleSetId] = useState(initialRuleSetId ?? '');
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId ?? '');
  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);
  const [showReuseLibrary, setShowReuseLibrary] = useState(false);
  const [showTemplateDesigner, setShowTemplateDesigner] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingRuleSet, setIsSavingRuleSet] = useState(false);
  const [showCloneConfirmModal, setShowCloneConfirmModal] = useState(false);
  const [deleteCriterionId, setDeleteCriterionId] = useState<string | null>(null);
  const [showDeleteVersionConfirm, setShowDeleteVersionConfirm] = useState(false);
  const [showDeactivateVersionConfirm, setShowDeactivateVersionConfirm] = useState(false);
  const [showActivateVersionConfirm, setShowActivateVersionConfirm] = useState(false);
  const [deactivateBlockedData, setDeactivateBlockedData] = useState<{
    blockingCycleCount: number;
    cycles: BlockingCycleInfo[];
  } | null>(null);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);

  const { user, canCreate, canUpdate, canDelete, canApprove, canRead } = useRbac();
  const hasReadPermission = canRead('CRITERIA');
  const canCreateCriteria = canCreate('CRITERIA');
  const canUpdateCriteria = canUpdate('CRITERIA');
  const canDeleteCriteria = canDelete('CRITERIA');
  const canApproveCriteria = canApprove('CRITERIA');

  const ruleSetsQuery = useQuery(ruleSetsQueryOptions({ limit: 50 }, !isSystemTemplate));
  const ruleSetQuery = useQuery(
    ruleSetQueryOptions(initialRuleSetId ?? '', !isSystemTemplate && Boolean(initialRuleSetId)),
  );
  const systemTemplatesQuery = useQuery(systemTemplatesManagementQueryOptions(isSystemTemplate));
  const listedRuleSets = ruleSetsQuery.data?.items ?? [];
  const ruleSets = isSystemTemplate
    ? (systemTemplatesQuery.data ?? [])
    : ruleSetQuery.data && !listedRuleSets.some((item) => item.id === ruleSetQuery.data.id)
      ? [ruleSetQuery.data, ...listedRuleSets]
      : listedRuleSets;
  const uniqueRuleSets = useMemo(() => {
    const seen = new Set<string>();
    return ruleSets.filter((item) => {
      if (seen.has(item.id)) {
        return false;
      }
      seen.add(item.id);
      return true;
    });
  }, [ruleSets]);
  const versionsQuery = useQuery(versionsQueryOptions(selectedRuleSetId));
  const versions = versionsQuery.data ?? [];
  const criteriaQuery = useQuery(criteriaQueryOptions(selectedVersionId));
  const criteria = criteriaQuery.data ?? [];

  const loadedRuleSets = isSystemTemplate
    ? systemTemplatesQuery.data
    : ruleSetsQuery.data && (!initialRuleSetId || ruleSetQuery.data)
      ? ruleSets
      : undefined;

  useEffect(() => {
    if (!loadedRuleSets) {
      return;
    }

    setSelectedRuleSetId((current) => {
      if (initialRuleSetId && ruleSets.some((item) => item.id === initialRuleSetId)) {
        return initialRuleSetId;
      }
      return ruleSets.some((item) => item.id === current) ? current : (ruleSets[0]?.id ?? '');
    });
  }, [initialRuleSetId, loadedRuleSets, ruleSets]);

  useEffect(() => {
    if (!versionsQuery.data) {
      return;
    }

    setSelectedVersionId((current) => {
      if (initialVersionId && versions.some((item) => item.id === initialVersionId)) {
        return initialVersionId;
      }
      return versions.some((item) => item.id === current) ? current : (versions[0]?.id ?? '');
    });
  }, [initialVersionId, versions, versionsQuery.data]);

  const selectedVersion = versions.find((item) => item.id === selectedVersionId) ?? null;
  const selectedRuleSet = ruleSets.find((item) => item.id === selectedRuleSetId) ?? null;
  const isManageable = selectedRuleSet ? selectedRuleSet.isManageable !== false : true;
  const isDraft = selectedVersion?.status === 'DRAFT' && isManageable;
  const isEditable = isManageable && isVersionEditableInPlace(selectedVersion);
  const isPublishedAndEditable = isEditable && selectedVersion?.status === 'PUBLISHED';
  const requiresNewVersion = isManageable && selectedVersion?.status === 'PUBLISHED' && !isEditable;
  void requiresNewVersion;
  const isVersionUnused = selectedVersion?.usage?.isInUse === false;
  void isVersionUnused;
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
  const isLoading = isSystemTemplate
    ? systemTemplatesQuery.isPending
    : ruleSetsQuery.isPending || ruleSetQuery.isPending;
  const queryError =
    (isSystemTemplate ? systemTemplatesQuery.error : (ruleSetsQuery.error ?? ruleSetQuery.error)) ??
    versionsQuery.error ??
    criteriaQuery.error;
  const visibleMessage = queryError ? { error: true, text: scoringErrorMessage(queryError) } : null;

  async function refreshSelection() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      }),
      queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.criteria(selectedVersionId),
      }),
    ]);
  }

  async function save(
    input: CriterionInput,
    id?: string,
    isPartial?: boolean,
    diff?: Partial<CriterionInput>,
  ) {
    try {
      await saveMutation.mutateAsync({ id, input, isPartial, diff });
      setEditing(null);
      setShowForm(false);
      notification.success(id ? 'Đã cập nhật tiêu chí.' : 'Đã thêm tiêu chí.');
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
    } catch (error) {
      throw new Error(scoringErrorMessage(error), { cause: error });
    }
  }

  async function remove(id: string) {
    try {
      await deleteMutation.mutateAsync(id);
      notification.success('Đã xóa tiêu chí.');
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
      setSelectedVersionId(version.id);
      notification.success(`Đã tạo phiên bản chỉnh sửa ${version.versionNumber}.`);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tạo phiên bản mới. Vui lòng thử lại.',
        id: 'clone-scoring-version-error',
      });
    }
  }

  async function handleDeactivateVersion() {
    if (!selectedVersion) {
      return;
    }
    try {
      const updated = await deactivateVersionMutation.mutateAsync(selectedVersion.id);
      setShowDeactivateVersionConfirm(false);
      queryClient.setQueryData<RuleSetVersion[]>(
        scoringQueryKeys.versions(selectedRuleSetId),
        (current = []) => current.map((v) => (v.id === updated.id ? updated : v)),
      );
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      notification.success(`Đã dừng hoạt động phiên bản ${selectedVersion.versionNumber}.`);
    } catch (error) {
      setShowDeactivateVersionConfirm(false);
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
        await queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.ruleSets(),
        });
        notification.success(
          `Đã xóa phiên bản ${selectedVersion.versionNumber} và bộ tiêu chí "${selectedRuleSet.name}".`,
        );
      } else {
        setSelectedVersionId(versions.find((item) => item.id !== selectedVersion.id)?.id ?? '');
        queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(selectedVersion.id) });
        await queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.versions(selectedRuleSetId),
        });
        notification.success(`Đã xóa vĩnh viễn phiên bản ${selectedVersion.versionNumber}.`);
      }
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể xóa vĩnh viễn phiên bản này.',
        id: 'delete-scoring-version-error',
      });
    }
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
    queryClient,
    user,
    selectedRuleSetId,
    setSelectedRuleSetId,
    selectedVersionId,
    setSelectedVersionId,
    editing,
    setEditing,
    previewing,
    setPreviewing,
    showReuseLibrary,
    setShowReuseLibrary,
    showTemplateDesigner,
    setShowTemplateDesigner,
    showForm,
    setShowForm,
    isEditing,
    setIsEditing,
    isSavingRuleSet,
    setIsSavingRuleSet,
    showCloneConfirmModal,
    setShowCloneConfirmModal,
    deleteCriterionId,
    setDeleteCriterionId,
    showDeleteVersionConfirm,
    setShowDeleteVersionConfirm,
    showDeactivateVersionConfirm,
    setShowDeactivateVersionConfirm,
    showActivateVersionConfirm,
    setShowActivateVersionConfirm,
    deactivateBlockedData,
    setDeactivateBlockedData,
    showPublishConfirm,
    setShowPublishConfirm,
    hasReadPermission,
    canCreateCriteria,
    canUpdateCriteria,
    canDeleteCriteria,
    canApproveCriteria,
    ruleSets: uniqueRuleSets,
    versions,
    versionsQuery,
    criteria,
    criteriaQuery,
    selectedVersion,
    selectedRuleSet,
    isManageable,
    isDraft,
    isEditable,
    isPublishedAndEditable,
    isBusy,
    isLoading,
    visibleMessage,
    saveMutation,
    deleteMutation,
    deleteVersionMutation,
    cloneMutation,
    deactivateVersionMutation,
    activateVersionMutation,
    publishMutation,
    refreshSelection,
    save,
    remove,
    clone,
    handleDeactivateVersion,
    handleActivateVersion,
    removeSelectedVersion,
    publish,
  };
}

export type EvaluationManage = ReturnType<typeof useEvaluationManage>;
