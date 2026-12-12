'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  criteriaQueryOptions,
  ruleSetQueryOptions,
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  versionFormTemplateQueryOptions,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import { useRuleSetComments } from '@/features/scoring/hooks/scoring-comments.queries';
import { useRuleSetSharing } from '@/features/scoring/hooks/scoring-sharing.queries';
import {
  type BlockingCycleInfo,
  type EvaluationCriterion,
  isVersionEditableInPlace,
  type ScoringDeleteBlockedState,
  type ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { computeFormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';

import { shouldResumeInCreateWizard } from '../../setup/wizard/wizard-routing';
import type { RuleSetDetailSection, RuleSetDetailViewProps } from './rule-set-detail.types';
import { useRuleSetDetailActions } from './use-rule-set-detail-actions';

function highlightCriterionRow(targetId: string) {
  const el = document.getElementById(`criterion-row-${targetId}`);
  if (!el) {
    return;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('ring-2', 'ring-accent', 'ring-offset-2');
  setTimeout(() => {
    el.classList.remove('ring-2', 'ring-accent', 'ring-offset-2');
  }, 2500);
}

export function useRuleSetDetail({
  initialRuleSetId,
  initialVersionId,
  initialOpenShare = false,
  initialOpenDesigner = false,
  onResumeDraftWizard,
  isSystemTemplate = false,
}: RuleSetDetailViewProps) {
  const queryClient = useQueryClient();
  const [selectedRuleSetId, setSelectedRuleSetId] = useState(initialRuleSetId ?? '');
  const searchParams = useSearchParams();
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId ?? '');
  const [activeSection, setActiveSection] = useState<RuleSetDetailSection>(() => {
    const rawSection = searchParams.get('section');
    if (rawSection === 'info' || rawSection === 'criteria' || rawSection === 'form') {
      return rawSection;
    }
    if (initialOpenDesigner) {
      return 'form';
    }
    return isSystemTemplate ? 'criteria' : 'info';
  });
  const [lastNonFormSection, setLastNonFormSection] = useState<'info' | 'criteria'>(() =>
    isSystemTemplate ? 'criteria' : 'info',
  );
  const [liveFormBlocks, setLiveFormBlocks] = useState<{
    blocks: CanvasDocumentBlock[];
    versionId: string;
  } | null>(null);

  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);
  const [detailing, setDetailing] = useState<EvaluationCriterion | null>(null);
  const [showReuseLibrary, setShowReuseLibrary] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showEnglishBenchmarkModal, setShowEnglishBenchmarkModal] = useState(false);
  const [isEditing, setIsEditing] = useState(() => searchParams.get('mode') === 'edit');

  useEffect(() => {
    const defaultSection = isSystemTemplate ? 'criteria' : 'info';
    syncWorkspaceQueryParam('section', activeSection, defaultSection);
  }, [activeSection, isSystemTemplate]);

  useEffect(() => {
    syncWorkspaceQueryParam('mode', isEditing ? 'edit' : null);
  }, [isEditing]);
  const [isSavingRuleSet, setIsSavingRuleSet] = useState(false);
  const [showCloneConfirmModal, setShowCloneConfirmModal] = useState(false);
  const [deleteCriterionId, setDeleteCriterionId] = useState<string | null>(null);
  const [showDeleteVersionConfirm, setShowDeleteVersionConfirm] = useState(false);
  const [deleteVersionBlocked, setDeleteVersionBlocked] =
    useState<ScoringDeleteBlockedState | null>(null);
  const [deactivateConfirmIntent, setDeactivateConfirmIntent] = useState<
    'deactivate' | 'delete' | null
  >(null);
  const [showActivateVersionConfirm, setShowActivateVersionConfirm] = useState(false);
  const [deactivateBlockedData, setDeactivateBlockedData] = useState<{
    blockingCycleCount: number;
    cycles: BlockingCycleInfo[];
  } | null>(null);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(Boolean(initialOpenShare));
  const [isRequestAccessOpen, setIsRequestAccessOpen] = useState(false);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [activeCommentTarget, setActiveCommentTarget] = useState<{
    targetId: string;
    targetLabel: string;
  } | null>(null);

  useEffect(() => {
    if (initialOpenShare) {
      setIsShareModalOpen(true);
    }
  }, [initialOpenShare]);

  useEffect(() => {
    if (initialOpenDesigner) {
      setActiveSection('form');
    }
  }, [initialOpenDesigner]);

  const { user, canCreate, canRead, canUpdate } = useRbac();
  const hasReadPermission = canRead('CRITERIA');
  const canMutateCriteria = canUpdate('CRITERIA') || canCreate('CRITERIA');

  const ruleSetsQuery = useQuery(ruleSetsQueryOptions({ limit: 50 }, !isSystemTemplate));
  const ruleSetQuery = useQuery(
    ruleSetQueryOptions(initialRuleSetId ?? '', !isSystemTemplate && Boolean(initialRuleSetId)),
  );
  const systemTemplatesQuery = useQuery(systemTemplatesManagementQueryOptions(isSystemTemplate));
  const listedRuleSets = ruleSetsQuery.data?.items ?? [];
  const systemTemplates = systemTemplatesQuery.data;
  const singleRuleSet = ruleSetQuery.data;
  const ruleSets = useMemo(() => {
    if (isSystemTemplate) {
      return systemTemplates ?? [];
    }
    if (singleRuleSet && !listedRuleSets.some((item) => item.id === singleRuleSet.id)) {
      return [singleRuleSet, ...listedRuleSets];
    }
    return listedRuleSets;
  }, [isSystemTemplate, systemTemplates, singleRuleSet, listedRuleSets]);

  const versionsQuery = useQuery(versionsQueryOptions(selectedRuleSetId));
  const versionsData = versionsQuery.data;
  const versions = useMemo(() => versionsData ?? [], [versionsData]);
  const criteriaQuery = useQuery(criteriaQueryOptions(selectedVersionId));
  const criteriaData = criteriaQuery.data;
  const criteria = useMemo(() => criteriaData ?? [], [criteriaData]);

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
  const versionFormQuery = useQuery(
    versionFormTemplateQueryOptions(selectedVersionId, Boolean(selectedVersionId)),
  );

  const effectiveFormBlocks =
    liveFormBlocks?.versionId === selectedVersionId
      ? liveFormBlocks.blocks
      : (versionFormQuery.data?.applicationFormTemplate?.blocks ?? null);

  const formSync = useMemo(
    () =>
      computeFormTemplateSyncStatus({
        criteria,
        formTemplate: effectiveFormBlocks ? { blocks: effectiveFormBlocks } : null,
        templateKind: selectedRuleSet?.templateKind,
      }),
    [criteria, effectiveFormBlocks, selectedRuleSet?.templateKind],
  );

  const { data: ruleSetComments = [] } = useRuleSetComments(
    selectedRuleSetId,
    undefined,
    !isSystemTemplate && Boolean(selectedRuleSetId),
  );

  const {
    data: sharingInfo,
    isError: isSharingError,
    isFetching: isSharingFetching,
    isPending: isSharingPending,
  } = useRuleSetSharing(selectedRuleSetId, !isSystemTemplate && Boolean(selectedRuleSetId));

  const isAdmin = Boolean(user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR'));
  const isCollaborativeRole = Boolean(
    user?.roleCodes?.some((r) => r === 'MAJOR_HEAD' || r === 'KSTN_PROGRAM_COORDINATOR'),
  );
  const serverPerms = !isSystemTemplate ? sharingInfo?.currentUserPermissions : undefined;
  const userCode = user?.institutionalCode?.trim() ?? '';
  const coordPerm = userCode
    ? selectedRuleSet?.allowedCoordinatorIds?.find(
        (c) => typeof c === 'object' && c !== null && c.code === userCode,
      )
    : undefined;
  const coordRole = coordPerm && typeof coordPerm === 'object' ? coordPerm.role : undefined;
  const fallbackIsOwner = Boolean(
    !isSystemTemplate &&
    sharingInfo &&
    (sharingInfo.owner?.id === user?.id ||
      (Boolean(userCode) && sharingInfo.owner?.institutionalCode === userCode)),
  );
  const fallbackCanEdit = Boolean(
    sharingInfo &&
    (isAdmin ||
      fallbackIsOwner ||
      (isCollaborativeRole &&
        (sharingInfo.canAnyoneEdit ||
          (Boolean(userCode) && sharingInfo.editorCodes?.includes(userCode)) ||
          coordRole === 3))),
  );
  const fallbackCanComment = Boolean(
    fallbackCanEdit ||
    (sharingInfo &&
      isCollaborativeRole &&
      (sharingInfo.canAnyoneComment ||
        (Boolean(userCode) && sharingInfo.commenterCodes?.includes(userCode)) ||
        (coordRole !== undefined && coordRole >= 2))),
  );
  const fallbackCanManageSharing = Boolean(
    !isSystemTemplate && sharingInfo && (isAdmin || fallbackIsOwner),
  );
  const fallbackCanRequestAccess = Boolean(
    !isSystemTemplate && sharingInfo && !fallbackCanEdit && isCollaborativeRole,
  );

  const isOwner = serverPerms ? serverPerms.isOwner : fallbackIsOwner;
  const canEditRuleSet = isSystemTemplate || (serverPerms ? serverPerms.canEdit : fallbackCanEdit);
  const canCommentRuleSet =
    isSystemTemplate || (serverPerms ? serverPerms.canComment : fallbackCanComment);
  const canManageSharing =
    !isSystemTemplate && (serverPerms ? serverPerms.canManageSharing : fallbackCanManageSharing);
  const canRequestAccess =
    !isSystemTemplate &&
    Boolean(sharingInfo) &&
    (serverPerms ? serverPerms.canRequestAccess : fallbackCanRequestAccess);
  const canShareRuleSet =
    !isSystemTemplate && Boolean(sharingInfo) && (canManageSharing || canEditRuleSet);

  const baseManageable = selectedRuleSet ? selectedRuleSet.isManageable !== false : true;
  const isManageable = baseManageable && canEditRuleSet && canMutateCriteria;

  useEffect(() => {
    if (
      !onResumeDraftWizard ||
      !hasReadPermission ||
      !canMutateCriteria ||
      user?.roleCodes?.includes('STUDENT') ||
      (!isSystemTemplate &&
        (Boolean(isSharingPending) || Boolean(isSharingFetching) || Boolean(isSharingError))) ||
      versionsQuery.isPending ||
      versionsQuery.isFetching ||
      Boolean(versionsQuery.isError) ||
      !versionsData ||
      !selectedRuleSetId ||
      !selectedRuleSet ||
      selectedRuleSet.id !== selectedRuleSetId ||
      initialOpenDesigner ||
      showReuseLibrary ||
      showForm ||
      Boolean(editing) ||
      isShareModalOpen
    ) {
      return;
    }
    if (
      shouldResumeInCreateWizard({
        isSystemTemplate,
        isManageable: isManageable && canMutateCriteria,
        ruleSet: selectedRuleSet,
        versions,
      })
    ) {
      onResumeDraftWizard(selectedRuleSet.id, versions[0].id);
    }
  }, [
    canMutateCriteria,
    editing,
    hasReadPermission,
    initialOpenDesigner,
    isManageable,
    isShareModalOpen,
    isSharingError,
    isSharingFetching,
    isSharingPending,
    isSystemTemplate,
    onResumeDraftWizard,
    selectedRuleSet,
    selectedRuleSetId,
    showForm,
    showReuseLibrary,
    user?.roleCodes,
    versions,
    versionsData,
    versionsQuery.isError,
    versionsQuery.isFetching,
    versionsQuery.isPending,
  ]);

  const isDraft = selectedVersion?.status === 'DRAFT' && isManageable;
  const isEditable = isManageable && isVersionEditableInPlace(selectedVersion);
  const isPublishedAndEditable = isEditable && selectedVersion?.status === 'PUBLISHED';

  const isLoading = isSystemTemplate
    ? systemTemplatesQuery.isPending
    : ruleSetsQuery.isPending || ruleSetQuery.isPending;
  const queryError =
    (isSystemTemplate ? systemTemplatesQuery.error : (ruleSetsQuery.error ?? ruleSetQuery.error)) ??
    versionsQuery.error ??
    criteriaQuery.error;
  const visibleMessage = queryError ? { error: true, text: scoringErrorMessage(queryError) } : null;

  const handleSelectVersion = useCallback((versionId: string) => {
    setSelectedVersionId(versionId);
    setIsEditing(false);
    setLiveFormBlocks(null);
  }, []);

  const handleSelectSection = useCallback(
    (section: RuleSetDetailSection) => {
      if (isSavingRuleSet) {
        return;
      }
      if (section !== 'info' && isEditing) {
        setIsEditing(false);
      }
      if (section !== 'form') {
        setLastNonFormSection(section);
      }
      setActiveSection(section);
    },
    [isEditing, isSavingRuleSet],
  );

  const handleCloseFormSection = useCallback(() => {
    setActiveSection(lastNonFormSection);
  }, [lastNonFormSection]);

  const handleStartEditing = useCallback(() => {
    setActiveSection('info');
    setIsEditing(true);
  }, []);

  const setShowDeactivateVersionConfirm = useCallback((open: boolean) => {
    setDeactivateConfirmIntent(open ? 'deactivate' : null);
  }, []);

  const actions = useRuleSetDetailActions({
    criteria,
    formSync,
    onSelectSection: handleSelectSection,
    onSelectVersion: handleSelectVersion,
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
  });

  const handleSelectCommentTarget = useCallback(
    (targetId: string | null) => {
      if (!targetId) {
        return;
      }
      if (activeSection !== 'criteria') {
        setActiveSection('criteria');
        setTimeout(() => highlightCriterionRow(targetId), 80);
        return;
      }
      highlightCriterionRow(targetId);
    },
    [activeSection],
  );

  const handleRuleSetUpdated = useCallback(
    async (updated: ScoringRuleSet) => {
      queryClient.setQueryData<ScoringRuleSet>(scoringQueryKeys.ruleSet(updated.id), updated);
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
      setIsEditing(false);
    },
    [queryClient],
  );

  return {
    ...actions,
    activeCommentTarget,
    activeSection,
    canCommentRuleSet,
    canEditRuleSet,
    canManageSharing,
    canRequestAccess,
    canShareRuleSet,
    criteria,
    criteriaQuery,
    deactivateBlockedData,
    deactivateConfirmIntent,
    deleteCriterionId,
    deleteVersionBlocked,
    detailing,
    editing,
    formSync,
    handleCloseFormSection,
    handleRuleSetUpdated,
    handleSelectCommentTarget,
    handleSelectSection,
    handleSelectVersion,
    handleStartEditing,
    hasReadPermission,
    isCommentsOpen,
    isDraft,
    isEditable,
    isEditing,
    isLoading,
    isManageable,
    isOwner,
    isPublishedAndEditable,
    isRequestAccessOpen,
    isSavingRuleSet,
    isShareModalOpen,
    lastNonFormSection,
    previewing,
    queryClient,
    ruleSetComments,
    ruleSets,
    selectedRuleSet,
    selectedRuleSetId,
    selectedVersion,
    selectedVersionId,
    setActiveCommentTarget,
    setDeactivateBlockedData,
    setDeactivateConfirmIntent,
    setDeleteCriterionId,
    setDeleteVersionBlocked,
    setDetailing,
    setEditing,
    setIsCommentsOpen,
    setIsEditing,
    setIsRequestAccessOpen,
    setIsSavingRuleSet,
    setIsShareModalOpen,
    setLiveFormBlocks,
    setPreviewing,
    setShowActivateVersionConfirm,
    setShowCloneConfirmModal,
    setShowDeactivateVersionConfirm,
    setShowDeleteVersionConfirm,
    setShowEnglishBenchmarkModal,
    setShowForm,
    setShowPublishConfirm,
    setShowReuseLibrary,
    sharingInfo,
    showActivateVersionConfirm,
    showCloneConfirmModal,
    showDeactivateVersionConfirm: deactivateConfirmIntent !== null,
    showDeleteVersionConfirm,
    showEnglishBenchmarkModal,
    showForm,
    showPublishConfirm,
    showReuseLibrary,
    user,
    versionFormQuery,
    versions,
    versionsQuery,
    visibleMessage,
  };
}

export type RuleSetDetailVM = ReturnType<typeof useRuleSetDetail>;
