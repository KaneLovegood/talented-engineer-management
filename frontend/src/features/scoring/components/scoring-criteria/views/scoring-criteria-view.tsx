'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertCircle,
  BookCopy,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Info,
  KeyRound,
  Languages,
  LoaderCircle,
  MessageSquare,
  MoreHorizontal,
  PauseCircle,
  Pencil,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  activateVersion,
  cloneVersion,
  deactivateVersion,
  deleteCriterion,
  deleteVersion,
  extractDeleteBlockedPayload,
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
  versionFormTemplateQueryOptions,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import { useRuleSetComments } from '@/features/scoring/hooks/scoring-comments.queries';
import { useRuleSetSharing } from '@/features/scoring/hooks/scoring-sharing.queries';
import {
  type BlockingCycleInfo,
  type CreateRuleSetInput,
  type CriterionInput,
  type EvaluationCriterion,
  isVersionEditableInPlace,
  type RuleSetVersion,
  type ScoringDeleteBlockedState,
  type ScoringRuleSet,
  type ScoringRuleSetListResponse,
  type VersionDeactivateBlockedResponse,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';
import { computeFormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';
import { notification, notifyApiError } from '@/lib/notification';

import { ScoringCommentsSidebar } from '../comments/scoring-comments-sidebar';
import { CriterionErrorBoundary } from '../criterion/criterion-error-boundary';
import { ScoringCriteriaTable } from '../criterion/scoring-criteria-table';
import { ScoringCriterionDetailDrawer } from '../criterion/scoring-criterion-detail-drawer';
import { ScoringCriterionForm } from '../criterion/scoring-criterion-form';
import { ScoringCriterionScoreExampleDialog } from '../criterion/scoring-criterion-score-example';
import { EnglishBenchmarkModal } from '../dialogs/english-benchmark-modal';
import { RequestAccessDialog } from '../dialogs/request-access-dialog';
import {
  buildBlockedStateFromErrorPayload,
  buildBlockedStateFromVersionUsage,
  ScoringDeleteBlockedModal,
} from '../dialogs/scoring-delete-blocked-modal';
import { ScoringRuleSetShareModal } from '../dialogs/scoring-rule-set-share-modal';
import { RuleSetTemplateDesignerView } from '../rule-set-template-designer-view';
import { RuleSetSetup } from '../setup/rule-set-setup';
import { SystemTemplateSetup } from '../setup/system-template-setup';
import type { WizardStep } from '../setup/wizard/wizard.types';
import {
  buildWizardUrl,
  parseWizardStepParam,
  shouldResumeInCreateWizard,
} from '../setup/wizard/wizard-routing';
import { FormTemplateSyncBadge, FormTemplateSyncBanner } from '../ui/form-template-sync-banner';
import { ScoringCriteriaReuseView } from './scoring-criteria-reuse-view';
import {
  Page,
  ScoringCriteriaCreateView,
  ScoringCriteriaManagerList,
} from './scoring-criteria-subviews';
import { SystemTemplatesLibraryView } from './system-templates-library-view';

function versionStatusLabel(version: RuleSetVersion): string {
  if (version.status === 'ARCHIVED') {
    return 'Đã lưu trữ';
  }
  if (version.status === 'DRAFT') {
    return 'Bản nháp';
  }
  if (version.isActive === false) {
    return 'Dừng hoạt động';
  }
  return 'Đang hoạt động';
}

function EvaluationCriteriaManageView({
  initialRuleSetId,
  initialVersionId,
  initialOpenShare = false,
  initialOpenDesigner = false,
  onExit,
  onOpenReuse,
  onResumeDraftWizard,
  isSystemTemplate = false,
}: {
  initialRuleSetId?: string;
  initialVersionId?: string;
  initialOpenShare?: boolean;
  initialOpenDesigner?: boolean;
  onExit?: () => void;
  onOpenReuse?: (ruleSetId: string, versionId: string) => void;
  onResumeDraftWizard?: (ruleSetId: string, versionId: string) => void;
  isSystemTemplate?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedRuleSetId, setSelectedRuleSetId] = useState(initialRuleSetId ?? '');
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId ?? '');
  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);
  const [detailing, setDetailing] = useState<EvaluationCriterion | null>(null);
  const [showReuseLibrary, setShowReuseLibrary] = useState(false);
  const [showTemplateDesigner, setShowTemplateDesigner] = useState(Boolean(initialOpenDesigner));
  const [showForm, setShowForm] = useState(false);
  const [showEnglishBenchmarkModal, setShowEnglishBenchmarkModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingRuleSet, setIsSavingRuleSet] = useState(false);
  const [showCloneConfirmModal, setShowCloneConfirmModal] = useState(false);
  const [deleteCriterionId, setDeleteCriterionId] = useState<string | null>(null);
  const [showDeleteVersionConfirm, setShowDeleteVersionConfirm] = useState(false);
  const [deleteVersionBlocked, setDeleteVersionBlocked] =
    useState<ScoringDeleteBlockedState | null>(null);
  const [showDeactivateVersionConfirm, setShowDeactivateVersionConfirm] = useState(false);
  const [showActivateVersionConfirm, setShowActivateVersionConfirm] = useState(false);
  const [deactivateBlockedData, setDeactivateBlockedData] = useState<{
    blockingCycleCount: number;
    cycles: BlockingCycleInfo[];
  } | null>(null);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(Boolean(initialOpenShare));

  useEffect(() => {
    if (initialOpenShare) {
      setIsShareModalOpen(true);
    }
  }, [initialOpenShare]);
  useEffect(() => {
    if (initialOpenDesigner) {
      setShowTemplateDesigner(true);
    }
  }, [initialOpenDesigner]);
  const [isRequestAccessOpen, setIsRequestAccessOpen] = useState(false);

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
  const formSync = useMemo(
    () =>
      computeFormTemplateSyncStatus({
        criteria,
        formTemplate: versionFormQuery.data?.applicationFormTemplate ?? null,
        templateKind: selectedRuleSet?.templateKind,
      }),
    [criteria, selectedRuleSet?.templateKind, versionFormQuery.data?.applicationFormTemplate],
  );
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [activeCommentTarget, setActiveCommentTarget] = useState<{
    targetId: string;
    targetLabel: string;
  } | null>(null);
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

  const isOwner = Boolean(
    !isSystemTemplate &&
    sharingInfo &&
    (sharingInfo.owner?.id === user?.id ||
      (Boolean(user?.institutionalCode) &&
        sharingInfo.owner?.institutionalCode === user?.institutionalCode) ||
      user?.roleCodes.includes('SYSTEM_ADMINISTRATOR')),
  );
  const userCode = user?.institutionalCode?.trim();
  const coordPerm = selectedRuleSet?.allowedCoordinatorIds?.find(
    (c) => typeof c === 'object' && c !== null && c.code === userCode,
  );
  const coordRole = coordPerm && typeof coordPerm === 'object' ? coordPerm.role : undefined;

  const hasExplicitEditorAccess = Boolean(
    !isSystemTemplate &&
    (user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      (sharingInfo &&
        (sharingInfo.canAnyoneEdit ||
          (Boolean(userCode) && sharingInfo.editorCodes?.includes(userCode)) ||
          coordRole === 3))),
  );
  const canEditRuleSet = isSystemTemplate
    ? true
    : Boolean(sharingInfo && (isOwner || hasExplicitEditorAccess));
  const canCommentRuleSet = Boolean(
    canEditRuleSet ||
    (!isSystemTemplate &&
      sharingInfo &&
      (sharingInfo.canAnyoneComment ||
        (Boolean(userCode) && sharingInfo.commenterCodes?.includes(userCode)) ||
        (coordRole !== undefined && coordRole >= 2))),
  );
  const canShareRuleSet =
    !isSystemTemplate &&
    Boolean(sharingInfo) &&
    (isOwner ||
      Boolean(user?.roleCodes.includes('SYSTEM_ADMINISTRATOR')) ||
      hasExplicitEditorAccess);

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
      showTemplateDesigner ||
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
    showTemplateDesigner,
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

  const handleSelectCommentTarget = (targetId: string | null) => {
    if (!targetId) {
      return;
    }
    const el = document.getElementById(`criterion-row-${targetId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ring-2', 'ring-accent', 'ring-offset-2');
      setTimeout(() => {
        el.classList.remove('ring-2', 'ring-accent', 'ring-offset-2');
      }, 2500);
    }
  };

  if (user?.roleCodes?.includes('STUDENT')) {
    return (
      <AccessDeniedView
        title="Truy cập bị từ chối"
        message="Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí."
      />
    );
  }

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (showTemplateDesigner && selectedRuleSet && selectedVersionId) {
    return (
      <RuleSetTemplateDesignerView
        ruleSet={selectedRuleSet}
        versionId={selectedVersionId}
        versionNumber={selectedVersion?.versionNumber}
        criteria={criteria}
        canSave={isEditable}
        onExit={() => setShowTemplateDesigner(false)}
      />
    );
  }

  if (showReuseLibrary && selectedVersionId) {
    return (
      <ScoringCriteriaReuseView
        targetRuleSet={selectedRuleSet}
        targetVersionId={selectedVersionId}
        onExit={() => setShowReuseLibrary(false)}
        onCopied={async (copiedCount) => {
          await refreshSelection();
          setShowReuseLibrary(false);
          notification.success(`Đã sao chép ${copiedCount} tiêu chí vào phiên bản nháp.`);
        }}
      />
    );
  }

  if (showForm || Boolean(editing)) {
    return (
      <CriterionErrorBoundary>
        <ScoringCriterionForm
          key={editing?.id ?? 'new'}
          criterion={editing}
          existingCriteria={criteria}
          ruleSetName={selectedRuleSet?.name}
          versionNumber={selectedVersion?.versionNumber}
          onClose={() => {
            setEditing(null);
            setShowForm(false);
          }}
          onSave={save}
          onDelete={isEditable ? remove : undefined}
        />
      </CriterionErrorBoundary>
    );
  }

  const HeaderIcon = isSystemTemplate ? BookOpen : ClipboardList;

  return (
    <Page>
      <PageHeader
        backButton={onExit ? <BackButton onClick={onExit} title="Quay lại danh sách" /> : undefined}
        icon={HeaderIcon}
        title={
          selectedRuleSet?.name ||
          (isSystemTemplate ? 'Mẫu tiêu chí hệ thống' : 'Chi tiết bộ tiêu chí')
        }
        badge={
          <>
            {selectedRuleSet?.entryCohortCode && (
              <span className="rounded-md border border-slate-200/90 bg-slate-100/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {selectedRuleSet.entryCohortCode}
              </span>
            )}
            {versions.length > 1 ? (
              <select
                value={selectedVersionId}
                onChange={(e) => setSelectedVersionId(e.target.value)}
                className="focus:border-accent h-7 cursor-pointer rounded-md border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-700 shadow-2xs outline-none"
                aria-label="Chọn phiên bản"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber} ({versionStatusLabel(v)})
                  </option>
                ))}
              </select>
            ) : selectedVersion ? (
              <span className="rounded-md border border-slate-200/90 bg-slate-100/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                v{selectedVersion.versionNumber}
              </span>
            ) : null}
            {selectedVersion && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  selectedVersion.status === 'ARCHIVED'
                    ? 'border-slate-200 bg-slate-100 text-slate-600'
                    : selectedVersion.status === 'PUBLISHED'
                      ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                      : selectedVersion.status === 'DRAFT'
                        ? 'border-amber-200/80 bg-amber-50 text-amber-700'
                        : 'border-rose-200/80 bg-rose-50 text-rose-700'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    selectedVersion.status === 'ARCHIVED'
                      ? 'bg-slate-400'
                      : selectedVersion.status === 'PUBLISHED'
                        ? 'bg-emerald-500'
                        : selectedVersion.status === 'DRAFT'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                  }`}
                  aria-hidden="true"
                />
                {versionStatusLabel(selectedVersion)}
              </span>
            )}
          </>
        }
        subtitle={selectedRuleSet?.description}
        actions={
          isEditing ? (
            <>
              <SimpleTooltip content="Hủy" side="bottom">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  disabled={isSavingRuleSet}
                  onClick={() => setIsEditing(false)}
                  aria-label="Hủy"
                  className="border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
                >
                  <X className="size-4" />
                </Button>
              </SimpleTooltip>
              <SimpleTooltip content="Lưu thay đổi" side="bottom">
                <Button
                  type="submit"
                  form="rule-set-form"
                  size="icon-lg"
                  disabled={isSavingRuleSet}
                  aria-label="Lưu thay đổi"
                  className="bg-accent hover:bg-accent-strong text-white shadow-xs"
                >
                  {isSavingRuleSet ? (
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                </Button>
              </SimpleTooltip>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {!isSystemTemplate && selectedRuleSet ? (
                <Button
                  type="button"
                  variant={isCommentsOpen ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setIsCommentsOpen(!isCommentsOpen)}
                  className={
                    isCommentsOpen
                      ? 'bg-accent text-accent-contrast hover:bg-accent/90 relative flex items-center gap-1.5 rounded-lg shadow-2xs'
                      : 'relative flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50'
                  }
                  title="Bật / tắt bảng nhận xét"
                >
                  <MessageSquare className="size-4" />
                  <span>Nhận xét</span>
                  {ruleSetComments.length > 0 ? (
                    <span className="ml-0.5 grid size-5 place-items-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-700">
                      {ruleSetComments.length}
                    </span>
                  ) : null}
                </Button>
              ) : null}
              {!isSystemTemplate && selectedRuleSet ? (
                canShareRuleSet ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsShareModalOpen(true)}
                    className="relative flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                  >
                    <Share2 className="size-4" />
                    <span>Chia sẻ</span>
                    {sharingInfo?.pendingRequestsCount && sharingInfo.pendingRequestsCount > 0 ? (
                      <span className="ml-0.5 grid size-5 place-items-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                        {sharingInfo.pendingRequestsCount}
                      </span>
                    ) : null}
                  </Button>
                ) : !canEditRuleSet ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsRequestAccessOpen(true)}
                    className="flex items-center gap-1.5 rounded-lg border-amber-300 bg-amber-50 text-amber-800 shadow-2xs hover:bg-amber-100"
                  >
                    <KeyRound className="size-4" />
                    <span>Yêu cầu quyền truy cập</span>
                  </Button>
                ) : null
              ) : null}
              {!isSystemTemplate && isManageable && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    type="button"
                    aria-label="Thao tác"
                    title="Thao tác"
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                      className:
                        'flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50',
                    })}
                  >
                    <MoreHorizontal className="size-3.5 text-slate-500" />
                    <span>Thao tác</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="bottom" align="end" className="min-w-[200px]">
                    <DropdownMenuItem disabled={isBusy} onClick={() => setIsEditing(true)}>
                      <Pencil className="size-4" aria-hidden="true" />
                      <span>Chỉnh sửa</span>
                    </DropdownMenuItem>

                    {selectedVersion && (
                      <DropdownMenuItem disabled={isBusy} onClick={() => clone(selectedVersion.id)}>
                        <Copy className="size-4" aria-hidden="true" />
                        <span>Tạo phiên bản mới</span>
                      </DropdownMenuItem>
                    )}

                    {selectedVersion && <DropdownMenuSeparator />}

                    {selectedVersion?.status === 'PUBLISHED' ? (
                      selectedVersion.isActive !== false ? (
                        <DropdownMenuItem
                          disabled={isBusy}
                          onClick={() => setShowDeactivateVersionConfirm(true)}
                          className="text-amber-700 focus:bg-amber-50 focus:text-amber-800"
                        >
                          <PauseCircle className="size-4 text-amber-600" aria-hidden="true" />
                          <span>Dừng phiên bản</span>
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          disabled={isBusy}
                          onClick={() => setShowActivateVersionConfirm(true)}
                          className="text-emerald-600 focus:bg-emerald-50 focus:text-emerald-700"
                        >
                          <RotateCcw className="size-4 text-emerald-600" aria-hidden="true" />
                          <span>Kích hoạt lại</span>
                        </DropdownMenuItem>
                      )
                    ) : null}

                    {selectedVersion && (
                      <DropdownMenuItem
                        disabled={isBusy}
                        onClick={() => {
                          if (selectedVersion.usage?.isInUse && selectedRuleSet) {
                            setDeleteVersionBlocked(
                              buildBlockedStateFromVersionUsage(
                                selectedRuleSet,
                                selectedVersion,
                                'version',
                              ),
                            );
                            return;
                          }
                          setShowDeleteVersionConfirm(true);
                        }}
                        className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                      >
                        <Trash2 className="size-4 text-rose-600" aria-hidden="true" />
                        <span>{versions.length <= 1 ? 'Xóa bộ tiêu chí' : 'Xóa phiên bản'}</span>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )
        }
      />

      {visibleMessage && (
        <div
          role={visibleMessage.error ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${visibleMessage.error ? 'border-danger-soft bg-danger-soft text-danger' : 'bg-ok-soft text-ok'}`}
        >
          {visibleMessage.error ? (
            <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />
          )}
          {visibleMessage.text}
        </div>
      )}

      {!isSystemTemplate && !canEditRuleSet && selectedRuleSet ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <Info className="size-4 shrink-0 text-amber-600" />
          <span>
            {canCommentRuleSet
              ? 'Bạn đang ở chế độ xem và nhận xét. Bạn có thể thêm bình luận hoặc góp ý trên các tiêu chí.'
              : 'Bạn đang ở chế độ xem. Bạn có thể yêu cầu quyền nhận xét hoặc chỉnh sửa.'}
          </span>
        </div>
      ) : null}

      {isLoading ? (
        <TableSkeleton label="Đang tải tiêu chí đánh giá" rows={4} />
      ) : ruleSets.length === 0 && !isSystemTemplate ? (
        <RuleSetSetup
          onCreated={async () => {
            await queryClient.invalidateQueries({
              queryKey: scoringQueryKeys.ruleSetsRoot(),
            });
          }}
        />
      ) : ruleSets.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
          <span className="bg-accent/10 text-accent grid size-12 place-items-center rounded-xl">
            <BookOpen aria-hidden="true" className="size-6" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">Chưa có mẫu hệ thống</h2>
          <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
            Hãy bắt đầu bằng cách tạo mẫu tiêu chí hệ thống đầu tiên.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {!isSystemTemplate && selectedRuleSet ? (
            <RuleSetSetup
              mode="detail"
              ruleSet={selectedRuleSet}
              isEditable={isEditable}
              isEditing={isEditing}
              onSavingChange={setIsSavingRuleSet}
              onUpdated={async (updated) => {
                queryClient.setQueryData<ScoringRuleSet>(
                  scoringQueryKeys.ruleSet(updated.id),
                  updated,
                );
                await queryClient.invalidateQueries({
                  queryKey: scoringQueryKeys.ruleSetsRoot(),
                });
                setIsEditing(false);
              }}
            />
          ) : null}

          {isEditable && formSync.severity !== 'ok' ? (
            <FormTemplateSyncBanner
              status={formSync}
              onOpenDesigner={() => setShowTemplateDesigner(true)}
            />
          ) : null}

          <section
            className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
            aria-labelledby="criteria-title"
          >
            <header className="flex flex-col gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2
                  id="criteria-title"
                  className="text-base font-semibold text-slate-900 sm:text-lg"
                >
                  Danh sách tiêu chí
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {criteria.length} tiêu chí ·{' '}
                  {isPublishedAndEditable
                    ? 'Đang chỉnh sửa trực tiếp bản đã công bố'
                    : selectedVersion?.status === 'PUBLISHED'
                      ? 'Phiên bản bất biến'
                      : 'Đang chỉnh sửa'}
                </p>
                {isPublishedAndEditable ? (
                  <p className="mt-1 text-xs text-amber-600">
                    Bộ tiêu chí chưa được gắn cho chương trình hay đợt xét tuyển nào, nên mọi thay
                    đổi có hiệu lực ngay mà không cần tạo phiên bản mới.
                  </p>
                ) : null}
              </div>
              {isEditable || (isDraft && isManageable) || (isManageable && selectedRuleSet) ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEnglishBenchmarkModal(true)}
                    title="Xem bảng quy chuẩn mức điểm tiếng Anh theo CEFR"
                    className="flex items-center gap-1.5 rounded-lg border-blue-200 bg-white text-blue-700 shadow-2xs hover:bg-blue-50 hover:text-blue-800"
                  >
                    <Languages aria-hidden="true" className="size-4 shrink-0 text-blue-600" />
                    <span>Chuẩn tiếng Anh</span>
                  </Button>
                  {isEditable ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (onOpenReuse && selectedRuleSetId && selectedVersionId) {
                            onOpenReuse(selectedRuleSetId, selectedVersionId);
                          } else {
                            setShowReuseLibrary(true);
                          }
                        }}
                        title="Dùng lại tiêu chí cũ"
                        className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                      >
                        <BookCopy aria-hidden="true" className="size-4 shrink-0" />
                        <span>Dùng lại</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing(null);
                          setShowForm(true);
                        }}
                        className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                      >
                        <Plus aria-hidden="true" className="size-4 shrink-0" />
                        <span>Thêm tiêu chí</span>
                      </Button>
                    </>
                  ) : null}
                  {isDraft && isManageable ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isBusy || criteria.length === 0}
                      title={
                        criteria.length === 0
                          ? 'Cần thêm ít nhất 1 tiêu chí trước khi có thể công bố phiên bản.'
                          : 'Công bố phiên bản'
                      }
                      onClick={() => {
                        if (formSync.orphanedCodes.length > 0) {
                          notification.error(
                            'Mẫu đơn xét tuyển còn gắn tiêu chí đã bị xóa. Vui lòng cập nhật mẫu đơn trước khi công bố.',
                          );
                          setShowTemplateDesigner(true);
                          return;
                        }
                        setShowPublishConfirm(true);
                      }}
                      className="flex items-center gap-1.5 rounded-lg border-emerald-200 bg-white text-emerald-700 shadow-2xs hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <LoaderCircle
                          aria-hidden="true"
                          className="size-4 shrink-0 animate-spin text-emerald-600"
                        />
                      ) : (
                        <CheckCircle2
                          aria-hidden="true"
                          className="size-4 shrink-0 text-emerald-600"
                        />
                      )}
                      <span>{isBusy ? 'Đang công bố...' : 'Công bố'}</span>
                    </Button>
                  ) : null}
                  {isManageable && selectedRuleSet && selectedVersionId ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowTemplateDesigner(true)}
                      title="Mở trình thiết kế mẫu đơn xét tuyển của phiên bản bộ tiêu chí (thêm khối, gán tiêu chí, định dạng)"
                      className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                    >
                      <PenTool aria-hidden="true" className="size-4 shrink-0" />
                      <span>Thiết kế mẫu đơn</span>
                      <FormTemplateSyncBadge status={formSync} />
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </header>
            {versionsQuery.isLoading || (Boolean(selectedVersionId) && criteriaQuery.isLoading) ? (
              <TableSkeleton rows={4} label="Đang tải danh sách tiêu chí..." />
            ) : criteria.length === 0 ? (
              <div className="flex min-h-72 flex-col items-center justify-center p-8 text-center">
                <span className="bg-accent/10 text-accent grid size-12 place-items-center rounded-xl">
                  <ClipboardList aria-hidden="true" className="size-6" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900">
                  Chưa có tiêu chí nào
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-5 text-slate-500">
                  Phiên bản nháp này hiện chưa có tiêu chí đánh giá. Bạn có thể thêm tiêu chí mới
                  hoặc dùng lại tiêu chí từ các bộ tiêu chí trước.
                </p>
                {isEditable && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (onOpenReuse && selectedRuleSetId && selectedVersionId) {
                          onOpenReuse(selectedRuleSetId, selectedVersionId);
                        } else {
                          setShowReuseLibrary(true);
                        }
                      }}
                      title="Dùng lại tiêu chí cũ"
                      className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                    >
                      <BookCopy aria-hidden="true" className="size-4 shrink-0" />
                      <span>Dùng lại</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditing(null);
                        setShowForm(true);
                      }}
                      className="flex items-center gap-1.5 rounded-lg border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
                    >
                      <Plus aria-hidden="true" className="size-4 shrink-0" />
                      <span>Thêm tiêu chí đầu tiên</span>
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <ScoringCriteriaTable
                className="p-4 sm:p-5"
                criteria={criteria}
                isBusy={isBusy}
                isEditable={isEditable}
                onDelete={
                  isEditable ? (criterionId) => setDeleteCriterionId(criterionId) : undefined
                }
                onEdit={(criterion) => setEditing(criterion)}
                onPreview={(criterion) => openCriterionPreviewFromCriterion(criterion)}
                onDetail={(criterion) => setDetailing(criterion)}
                onComment={(criterion) => {
                  setActiveCommentTarget({ targetId: criterion.id, targetLabel: criterion.name });
                  setIsCommentsOpen(true);
                }}
              />
            )}
            {isDraft && isManageable && (
              <footer className="border-t border-slate-200 bg-slate-50/60 px-5 py-3.5 sm:px-6">
                <p className="text-xs text-slate-500">
                  {criteria.length === 0
                    ? 'Cần thêm ít nhất 1 tiêu chí trước khi có thể công bố phiên bản.'
                    : 'Sau khi công bố, phiên bản này sẽ được kích hoạt và khóa chỉnh sửa để đảm bảo toàn vẹn dữ liệu.'}
                </p>
              </footer>
            )}
          </section>
        </div>
      )}
      {previewing ? (
        <ScoringCriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}
      {detailing ? (
        <ScoringCriterionDetailDrawer
          criterion={detailing}
          isEditable={isEditable}
          onClose={() => setDetailing(null)}
          onEdit={(criterion) => {
            setDetailing(null);
            setEditing(criterion);
          }}
        />
      ) : null}
      <ConfirmationModal
        isOpen={showCloneConfirmModal}
        onClose={() => setShowCloneConfirmModal(false)}
        variant="edit"
        title="Tạo phiên bản mới để chỉnh sửa"
        description={
          <>
            Bộ tiêu chí này đã được công bố. Để chỉnh sửa, hệ thống sẽ tạo một{' '}
            <strong>phiên bản mới</strong> dựa trên phiên bản hiện tại mà không làm ảnh hưởng đến
            phiên bản đang áp dụng.
          </>
        }
        note="Thay đổi trên phiên bản mới chỉ có hiệu lực chính thức sau khi bạn nhấn Công bố phiên bản."
        confirmText="Tạo phiên bản mới"
        isLoading={cloneMutation.isPending}
        onConfirm={async () => {
          setShowCloneConfirmModal(false);
          await clone();
        }}
      />
      <ConfirmationModal
        isOpen={Boolean(deleteCriterionId)}
        onClose={() => setDeleteCriterionId(null)}
        variant="danger"
        title="Xác nhận xóa tiêu chí"
        description={(() => {
          const item = criteria.find((c) => c.id === deleteCriterionId);
          return item
            ? `Xóa tiêu chí "${item.name}" và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.`
            : 'Xóa tiêu chí này và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.';
        })()}
        confirmText="Xóa tiêu chí"
        cancelText="Hủy bỏ"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteCriterionId) {
            void remove(deleteCriterionId);
          }
        }}
      />
      <ConfirmationModal
        isOpen={showDeleteVersionConfirm}
        onClose={() => setShowDeleteVersionConfirm(false)}
        variant="danger"
        title={
          versions.length <= 1 ? 'Xác nhận xóa phiên bản và bộ tiêu chí' : 'Xác nhận xóa phiên bản'
        }
        description={
          versions.length <= 1
            ? `Đây là phiên bản cuối cùng của bộ tiêu chí. Xóa phiên bản này cũng sẽ xóa bộ tiêu chí "${selectedRuleSet?.name}". ${selectedVersion?.usage?.isInUse === false ? 'Phiên bản này hiện chưa được gắn cho đợt xét tuyển hay dữ liệu liên kết nào.' : 'Thao tác này chỉ thực hiện được khi phiên bản chưa phát sinh dữ liệu liên kết.'} Thao tác này không thể hoàn tác.`
            : `Xóa phiên bản v${selectedVersion?.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? ${selectedVersion?.usage?.isInUse === false ? 'Phiên bản này hiện chưa được gắn cho đợt xét tuyển hay dữ liệu liên kết nào.' : 'Thao tác này chỉ thực hiện được khi phiên bản chưa phát sinh dữ liệu liên kết.'} Thao tác này không thể hoàn tác.`
        }
        confirmText={versions.length <= 1 ? 'Xóa phiên bản và bộ tiêu chí' : 'Xóa phiên bản'}
        isLoading={deleteVersionMutation.isPending}
        onConfirm={removeSelectedVersion}
      />
      <ScoringDeleteBlockedModal
        blocked={deleteVersionBlocked}
        onClose={() => setDeleteVersionBlocked(null)}
        onProceedDelete={() => {
          setDeleteVersionBlocked(null);
          void queryClient.invalidateQueries({
            queryKey: scoringQueryKeys.versions(selectedRuleSetId),
          });
          setShowDeleteVersionConfirm(true);
        }}
      />
      <ConfirmationModal
        isOpen={showDeactivateVersionConfirm}
        onClose={() => setShowDeactivateVersionConfirm(false)}
        variant="warning"
        title={`Dừng hoạt động phiên bản ${selectedVersion?.versionNumber}?`}
        description="Dừng hoạt động phiên bản này sẽ ngăn không cho gán mới vào các chương trình hay đợt xét tuyển. Các đợt đã hoàn thành hoặc đã hủy vẫn giữ dữ liệu để tra cứu. Thao tác này chỉ áp dụng riêng cho phiên bản này, không làm dừng các phiên bản khác trong bộ tiêu chí."
        confirmText="Dừng phiên bản"
        isLoading={deactivateVersionMutation.isPending}
        onConfirm={handleDeactivateVersion}
      />
      <ConfirmationModal
        isOpen={showActivateVersionConfirm}
        onClose={() => setShowActivateVersionConfirm(false)}
        variant="success"
        title={`Kích hoạt lại phiên bản ${selectedVersion?.versionNumber}?`}
        description="Phiên bản này sẽ có thể được chọn để áp dụng cho các chương trình và đợt xét tuyển mới."
        confirmText="Kích hoạt lại"
        isLoading={activateVersionMutation.isPending}
        onConfirm={handleActivateVersion}
      />
      {deactivateBlockedData ? (
        <div
          role="dialog"
          aria-modal="true"
          className="animate-in fade-in bg-fg/50 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setDeactivateBlockedData(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-in zoom-in-95 w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-700">
                <AlertCircle className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Không thể dừng hoạt động phiên bản
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Phiên bản này hiện còn được sử dụng bởi{' '}
                  <strong>{deactivateBlockedData.blockingCycleCount}</strong> đợt xét tuyển chưa kết
                  thúc. Chỉ có thể dừng phiên bản khi mọi đợt liên quan đã công bố kết quả hoặc đã
                  hủy.
                </p>
              </div>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
              {deactivateBlockedData.cycles.map((cycle) => (
                <div
                  key={cycle.cycleId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs shadow-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{cycle.name}</p>
                    <span className="mt-0.5 inline-block rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      {cycle.status === 'IN_PROGRESS'
                        ? 'Đang diễn ra'
                        : cycle.status === 'DRAFT'
                          ? 'Nháp'
                          : cycle.status === 'PUBLISHED'
                            ? 'Đã công bố'
                            : cycle.status}
                    </span>
                  </div>
                  {cycle.canReplace ? (
                    <Link
                      href={`/dashboard/admission-cycles/${cycle.cycleId}`}
                      className="bg-accent hover:bg-accent-strong inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      Thay tiêu chí <ExternalLink className="size-3" />
                    </Link>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">
                      Không thể thay tiêu chí
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeactivateBlockedData(null)}
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      <ConfirmationModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        variant="success"
        title="Xác nhận công bố phiên bản"
        description={`Công bố phiên bản ${selectedVersion?.versionNumber}? Sau khi công bố, cấu hình tiêu chí của phiên bản này sẽ được khóa chỉnh sửa để đảm bảo tính an toàn dữ liệu.`}
        note={
          formSync.unassignedCriteria.length > 0
            ? `Lưu ý: Có ${formSync.unassignedCriteria.length} tiêu chí chưa gán lên mẫu đơn giấy (${formSync.unassignedCriteria.map((c) => c.name).join(', ')}). Nếu đây là chủ đích, bạn vẫn có thể công bố.`
            : 'Nếu cần thay đổi sau khi công bố, bạn có thể tạo một phiên bản mới bất kỳ lúc nào.'
        }
        confirmText="Xác nhận công bố"
        isLoading={publishMutation.isPending}
        onConfirm={publish}
      />
      {selectedRuleSet && !isSystemTemplate && (
        <>
          <ScoringRuleSetShareModal
            ruleSetId={selectedRuleSet.id}
            isOpen={isShareModalOpen}
            onClose={() => {
              setIsShareModalOpen(false);
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                if (url.searchParams.has('modal') || url.searchParams.has('openShare')) {
                  url.searchParams.delete('modal');
                  url.searchParams.delete('openShare');
                  window.history.replaceState({}, '', url.toString());
                }
              }
            }}
            canManageSharing={Boolean(isOwner || user?.roleCodes.includes('SYSTEM_ADMINISTRATOR'))}
          />
          <RequestAccessDialog
            ruleSetId={selectedRuleSet.id}
            ruleSetName={selectedRuleSet.name}
            isOpen={isRequestAccessOpen}
            onClose={() => setIsRequestAccessOpen(false)}
          />
          <ScoringCommentsSidebar
            ruleSetId={selectedRuleSet.id}
            isOpen={isCommentsOpen}
            onClose={() => setIsCommentsOpen(false)}
            canComment={canCommentRuleSet}
            isOwnerOrAdmin={isOwner || (user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ?? false)}
            currentUserId={user?.id}
            activeTarget={activeCommentTarget}
            onClearActiveTarget={() => setActiveCommentTarget(null)}
            onSelectTarget={handleSelectCommentTarget}
          />
        </>
      )}
      <EnglishBenchmarkModal
        isOpen={showEnglishBenchmarkModal}
        onClose={() => setShowEnglishBenchmarkModal(false)}
      />
    </Page>
  );
}

export function ScoringCriteriaView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, canCreate, canUpdate, canDelete, canRead } = useRbac();

  const actionParam = searchParams.get('action') ?? searchParams.get('mode');
  const templateKindParam = searchParams.get('templateKind') ?? searchParams.get('type');
  const cohortParam = searchParams.get('cohort') ?? searchParams.get('applicableCohort');
  const systemTemplateIdParam = searchParams.get('systemTemplateId');
  const sourceRuleSetIdParam = searchParams.get('sourceRuleSetId');
  const libraryTemplateIdParam = searchParams.get('libraryTemplateId');
  const openDesignerParam = searchParams.get('openDesigner') === 'true';
  const nameParam = searchParams.get('name') ?? searchParams.get('ruleSetName');
  const descriptionParam = searchParams.get('description');
  const facultyCodeParam = searchParams.get('facultyCode');
  const majorCodeParam = searchParams.get('majorCode');
  const ruleSetIdParam = searchParams.get('ruleSetId') ?? searchParams.get('id');
  const versionIdParam = searchParams.get('versionId');
  const stepParam = parseWizardStepParam(searchParams.get('step'));

  const [route, setRoute] = useState<
    | { mode: 'list' }
    | {
        mode: 'create';
        ruleSetId?: string;
        versionId?: string;
        step?: WizardStep;
        systemTemplateId?: string;
        sourceRuleSetId?: string;
        libraryTemplateId?: string;
        templateKind?: CreateRuleSetInput['templateKind'];
        applicableCohort?: string;
        facultyCode?: string;
        majorCode?: string;
        name?: string;
        description?: string;
      }
    | { mode: 'manage'; ruleSetId?: string; versionId?: string }
    | { mode: 'reuse'; ruleSetId?: string; versionId?: string }
    | { mode: 'system-template-create' }
    | { mode: 'system-template-manage'; ruleSetId: string; versionId?: string }
  >(() => {
    if (actionParam === 'reuse' && (ruleSetIdParam || versionIdParam)) {
      return {
        mode: 'reuse',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      };
    }
    if (actionParam === 'create') {
      return {
        mode: 'create',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        step: stepParam,
        systemTemplateId: systemTemplateIdParam ?? undefined,
        sourceRuleSetId: sourceRuleSetIdParam ?? undefined,
        libraryTemplateId: libraryTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
        facultyCode: facultyCodeParam ?? undefined,
        majorCode: majorCodeParam ?? undefined,
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      };
    }
    if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      return {
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      };
    }
    return { mode: 'list' };
  });

  useEffect(() => {
    if (actionParam === 'reuse' && (ruleSetIdParam || versionIdParam)) {
      setRoute({
        mode: 'reuse',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      });
    } else if (actionParam === 'create') {
      setRoute({
        mode: 'create',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        step: stepParam,
        systemTemplateId: systemTemplateIdParam ?? undefined,
        sourceRuleSetId: sourceRuleSetIdParam ?? undefined,
        libraryTemplateId: libraryTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
        facultyCode: facultyCodeParam ?? undefined,
        majorCode: majorCodeParam ?? undefined,
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      });
    } else if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      setRoute({
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
      });
    } else if (!actionParam && !ruleSetIdParam && !versionIdParam) {
      setRoute((prev) =>
        prev.mode === 'create' || prev.mode === 'manage' || prev.mode === 'reuse'
          ? { mode: 'list' }
          : prev,
      );
    }
  }, [
    actionParam,
    ruleSetIdParam,
    versionIdParam,
    stepParam,
    systemTemplateIdParam,
    sourceRuleSetIdParam,
    libraryTemplateIdParam,
    templateKindParam,
    cohortParam,
    nameParam,
    descriptionParam,
    facultyCodeParam,
    majorCodeParam,
  ]);

  const tabParam = searchParams.get('tab');
  const activeMainTab: 'all' | 'active' | 'draft' | 'inactive' | 'definitions' =
    tabParam === 'active' ||
    tabParam === 'draft' ||
    tabParam === 'inactive' ||
    tabParam === 'definitions'
      ? tabParam
      : 'all';

  const handleMainTabChange = (tab: 'all' | 'active' | 'draft' | 'inactive' | 'definitions') => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'all') {
      params.delete('tab');
    } else {
      params.set('tab', tab);
    }
    const query = params.toString();
    router.replace(`/dashboard/scoring${query ? `?${query}` : ''}`);
  };

  const mainTabs = [
    { dotColor: null, key: 'all', label: 'Tất cả' },
    { dotColor: 'bg-emerald-500', key: 'active', label: 'Đang hoạt động' },
    { dotColor: 'bg-amber-500', key: 'draft', label: 'Bản nháp' },
    { dotColor: 'bg-slate-400', key: 'inactive', label: 'Dừng hoạt động' },
    { dotColor: null, key: 'definitions', label: 'Thư viện mẫu' },
  ] as const;

  const mainTabNav = (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label="Danh sách bộ tiêu chí"
      role="tablist"
    >
      {mainTabs.map((mainTab) => {
        const isSelected = activeMainTab === mainTab.key;
        return (
          <button
            key={mainTab.key}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => handleMainTabChange(mainTab.key)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
              isSelected
                ? 'bg-accent-soft text-accent font-semibold shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
            }`}
          >
            {mainTab.dotColor && (
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isSelected ? 'ring-2 ring-white/60' : ''
                } ${mainTab.dotColor}`}
              />
            )}
            <span>{mainTab.label}</span>
          </button>
        );
      })}
    </div>
  );

  if (user?.roleCodes?.includes('STUDENT')) {
    return (
      <AccessDeniedView
        title="Truy cập bị từ chối"
        message="Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí."
      />
    );
  }

  const hasReadPermission = canRead('CRITERIA');
  const canCreateCriteria = canCreate('CRITERIA');
  const canUpdateCriteria = canUpdate('CRITERIA');
  const canDeleteCriteria = canDelete('CRITERIA');
  const canDeactivateCriteria = canUpdateCriteria;
  const canManageSystemTemplates = canCreateCriteria;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  const openWizardRoute = (ruleSetId: string, versionId?: string) => {
    router.replace(buildWizardUrl({ ruleSetId, versionId }));
    setRoute({ mode: 'create', ruleSetId, versionId });
  };

  const openActivatedManageRoute = (ruleSetId: string, versionId?: string) => {
    const versionQuery = versionId ? `&versionId=${encodeURIComponent(versionId)}` : '';
    router.replace(
      `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(ruleSetId)}${versionQuery}`,
    );
    setRoute({ mode: 'manage', ruleSetId, versionId });
  };

  if (route.mode === 'create') {
    if (route.ruleSetId ? !canCreateCriteria && !canUpdateCriteria : !canCreateCriteria) {
      return <AccessDeniedView />;
    }
    return (
      <ScoringCriteriaCreateView
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialStep={route.step}
        initialSystemTemplateId={route.systemTemplateId}
        initialSourceRuleSetId={route.sourceRuleSetId}
        initialLibraryTemplateId={route.libraryTemplateId}
        initialTemplateKind={route.templateKind}
        initialApplicableCohort={route.applicableCohort}
        initialFacultyCode={route.facultyCode}
        initialMajorCode={route.majorCode}
        initialName={route.name}
        initialDescription={route.description}
        onCancel={() => {
          if (
            actionParam === 'create' ||
            ruleSetIdParam ||
            versionIdParam ||
            Boolean(route.ruleSetId) ||
            Boolean(stepParam) ||
            libraryTemplateIdParam ||
            sourceRuleSetIdParam ||
            systemTemplateIdParam
          ) {
            router.replace('/dashboard/scoring');
          }
          setRoute({ mode: 'list' });
        }}
        onActivated={openActivatedManageRoute}
        onNonResumableDraft={openActivatedManageRoute}
        onCreated={async (ruleSet) => {
          await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
          openActivatedManageRoute(ruleSet.id, ruleSet.latestVersion?.id);
        }}
      />
    );
  }

  if (route.mode === 'manage') {
    return (
      <EvaluationCriteriaManageView
        key={`${route.ruleSetId}-${route.versionId ?? 'default'}`}
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialOpenDesigner={openDesignerParam}
        initialOpenShare={
          searchParams.get('modal') === 'share' || searchParams.get('openShare') === 'true'
        }
        onResumeDraftWizard={openWizardRoute}
        onOpenReuse={(ruleSetId, versionId) => {
          router.push(
            `/dashboard/scoring?action=reuse&ruleSetId=${encodeURIComponent(ruleSetId)}&versionId=${encodeURIComponent(versionId)}`,
          );
          setRoute({ mode: 'reuse', ruleSetId, versionId });
        }}
        onExit={() => {
          router.replace('/dashboard/scoring');
          setRoute({ mode: 'list' });
        }}
      />
    );
  }

  if (route.mode === 'reuse' && route.versionId) {
    return (
      <ScoringCriteriaReuseView
        key={`${route.ruleSetId}-${route.versionId}`}
        targetRuleSetId={route.ruleSetId}
        targetVersionId={route.versionId}
        onExit={() => {
          router.push(
            `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(route.ruleSetId ?? '')}&versionId=${encodeURIComponent(route.versionId ?? '')}`,
          );
          setRoute({ mode: 'manage', ruleSetId: route.ruleSetId, versionId: route.versionId });
        }}
        onCopied={async (copiedCount) => {
          await queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] === 'scoring',
          });
          notification.success(`Đã sao chép ${copiedCount} tiêu chí vào phiên bản nháp.`);
          router.push(
            `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(route.ruleSetId ?? '')}&versionId=${encodeURIComponent(route.versionId ?? '')}`,
          );
          setRoute({ mode: 'manage', ruleSetId: route.ruleSetId, versionId: route.versionId });
        }}
      />
    );
  }

  if (route.mode === 'system-template-create') {
    if (!canManageSystemTemplates) {
      return <AccessDeniedView />;
    }
    return (
      <SystemTemplateSetup
        onCancel={() => setRoute({ mode: 'list' })}
        onCreated={async (template) => {
          await queryClient.invalidateQueries({
            queryKey: scoringQueryKeys.systemTemplates(),
          });
          setRoute({
            mode: 'system-template-manage',
            ruleSetId: template.id,
          });
        }}
      />
    );
  }

  if (route.mode === 'system-template-manage') {
    return (
      <EvaluationCriteriaManageView
        key={`${route.ruleSetId}-${route.versionId ?? 'default'}`}
        initialRuleSetId={route.ruleSetId}
        initialVersionId={route.versionId}
        initialOpenShare={
          searchParams.get('modal') === 'share' || searchParams.get('openShare') === 'true'
        }
        isSystemTemplate
        onOpenReuse={(ruleSetId, versionId) => {
          router.push(
            `/dashboard/scoring?action=reuse&ruleSetId=${encodeURIComponent(ruleSetId)}&versionId=${encodeURIComponent(versionId)}`,
          );
          setRoute({ mode: 'reuse', ruleSetId, versionId });
        }}
        onExit={() => setRoute({ mode: 'list' })}
      />
    );
  }

  if (activeMainTab === 'definitions') {
    return (
      <SystemTemplatesLibraryView
        topNav={mainTabNav}
        canCreate={canCreateCriteria}
        canManageSystemTemplates={canManageSystemTemplates}
        onCreate={(systemTemplateId) => setRoute({ mode: 'create', systemTemplateId })}
        onManageSystemTemplate={(ruleSetId) =>
          setRoute({ mode: 'system-template-manage', ruleSetId })
        }
        onCreateSystemTemplate={() => setRoute({ mode: 'system-template-create' })}
      />
    );
  }

  const statusTab: 'PUBLISHED' | 'DRAFT' | 'INACTIVE' | 'ALL' =
    activeMainTab === 'all'
      ? 'ALL'
      : activeMainTab === 'draft'
        ? 'DRAFT'
        : activeMainTab === 'inactive'
          ? 'INACTIVE'
          : 'PUBLISHED';

  const findCachedRuleSet = (ruleSetId: string, versionId?: string): ScoringRuleSet | undefined => {
    const isFresh = (queryKey: readonly unknown[]) =>
      typeof queryClient.getQueryState === 'function'
        ? queryClient.getQueryState(queryKey)?.isInvalidated !== true
        : true;

    const listEntries =
      typeof queryClient.getQueriesData === 'function'
        ? queryClient.getQueriesData<ScoringRuleSetListResponse>({
            queryKey: scoringQueryKeys.ruleSetsRoot(),
          })
        : [];
    const findByIdInList = (wantFresh: boolean) =>
      listEntries
        .filter(([key]) => isFresh(key) === wantFresh)
        .flatMap(([, data]) => data?.items ?? [])
        .find((item) => item.id === ruleSetId);

    const directKey =
      typeof scoringQueryKeys.ruleSet === 'function' ? scoringQueryKeys.ruleSet(ruleSetId) : null;
    const direct =
      directKey && typeof queryClient.getQueryData === 'function'
        ? queryClient.getQueryData<ScoringRuleSet>(directKey)
        : undefined;
    const validDirect = direct?.id === ruleSetId ? direct : undefined;
    const directFresh = directKey ? isFresh(directKey) : false;

    const cached =
      findByIdInList(true) ??
      (directFresh ? validDirect : undefined) ??
      findByIdInList(false) ??
      validDirect;

    if (!cached || (versionId && cached.latestVersion?.id !== versionId)) {
      return undefined;
    }
    return cached;
  };

  return (
    <ScoringCriteriaManagerList
      topNav={mainTabNav}
      statusTab={statusTab}
      canCreate={canCreateCriteria}
      canDeactivate={canDeactivateCriteria}
      canDelete={canDeleteCriteria}
      canManage={canUpdateCriteria}
      onCopyRuleSet={(ruleSet) => setRoute({ mode: 'create', sourceRuleSetId: ruleSet.id })}
      onCreate={(systemTemplateId) => setRoute({ mode: 'create', systemTemplateId })}
      onManage={(ruleSetId, versionId) => {
        const cached = findCachedRuleSet(ruleSetId, versionId);
        if (
          shouldResumeInCreateWizard({
            isManageable:
              (canCreateCriteria || canUpdateCriteria) && cached?.isManageable !== false,
            ruleSet: cached,
          })
        ) {
          openWizardRoute(ruleSetId, versionId);
          return;
        }
        setRoute({ mode: 'manage', ruleSetId, versionId });
      }}
      canManageSystemTemplates={canManageSystemTemplates}
      onCreateSystemTemplate={() => setRoute({ mode: 'system-template-create' })}
      onManageSystemTemplate={(ruleSetId) =>
        setRoute({ mode: 'system-template-manage', ruleSetId })
      }
    />
  );
}
