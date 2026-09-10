'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  Layers,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DetailSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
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
  type CreateRuleSetInput,
  type CriterionInput,
  type EvaluationCriterion,
  isVersionEditableInPlace,
  type RuleSetVersion,
  type ScoringRuleSet,
  type VersionDeactivateBlockedResponse,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

import { CriterionErrorBoundary } from '../criterion/criterion-error-boundary';
import { ScoringCriterionCard } from '../criterion/scoring-criterion-card';
import { ScoringCriterionForm } from '../criterion/scoring-criterion-form';
import { ScoringCriterionScoreExampleDialog } from '../criterion/scoring-criterion-score-example';
import { ScoringDefinitionsLibraryView } from '../definitions/scoring-definitions-library-view';
import { CopyCriteriaDialog } from '../dialogs/copy-criteria-dialog';
import { EditRuleSetDialog } from '../dialogs/edit-rule-set-dialog';
import { RuleSetSetup } from '../setup/rule-set-setup';
import { SystemTemplateSetup } from '../setup/system-template-setup';
import { CriteriaSummaryStickyBar } from '../summary/criteria-summary-sticky-bar';
import {
  Page,
  ScoringCriteriaCreateView,
  ScoringCriteriaManagerList,
} from './scoring-criteria-subviews';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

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
  onExit,
  openReuseLibrary = false,
  isSystemTemplate = false,
}: {
  initialRuleSetId?: string;
  initialVersionId?: string;
  onExit?: () => void;
  openReuseLibrary?: boolean;
  isSystemTemplate?: boolean;
}) {
  const queryClient = useQueryClient();
  const [selectedRuleSetId, setSelectedRuleSetId] = useState(initialRuleSetId ?? '');
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId ?? '');
  const [editing, setEditing] = useState<EvaluationCriterion | null>(null);
  const [previewing, setPreviewing] = useState<EvaluationCriterion | null>(null);
  const [showReuseLibrary, setShowReuseLibrary] = useState(openReuseLibrary);
  const [showForm, setShowForm] = useState(false);
  const [editingRuleSet, setEditingRuleSet] = useState(false);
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
  const [isScrollable, setIsScrollable] = useState(false);
  useEffect(() => {
    const checkScrollable = () => {
      setIsScrollable(
        document.documentElement.scrollHeight > document.documentElement.clientHeight + 100,
      );
    };
    checkScrollable();
    window.addEventListener('resize', checkScrollable);
    const observer = new MutationObserver(checkScrollable);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('resize', checkScrollable);
      observer.disconnect();
    };
  }, []);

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
  const isVersionUnused = selectedVersion?.usage?.isInUse === false;
  const saveMutation = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: CriterionInput }) =>
      saveCriterion(selectedVersionId, input, id),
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

  async function save(input: CriterionInput, id?: string) {
    try {
      await saveMutation.mutateAsync({ id, input });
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
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể xóa tiêu chí. Vui lòng thử lại.',
        id: 'delete-criterion-error',
      });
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
    try {
      await deleteVersionMutation.mutateAsync(selectedVersion.id);
      setShowDeleteVersionConfirm(false);
      setSelectedVersionId(versions.find((item) => item.id !== selectedVersion.id)?.id ?? '');
      queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(selectedVersion.id) });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
      notification.success(`Đã xóa vĩnh viễn phiên bản ${selectedVersion.versionNumber}.`);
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

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if ((showForm || Boolean(editing)) && isEditable) {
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
        />
      </CriterionErrorBoundary>
    );
  }

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
            CẤU HÌNH CHẤM ĐIỂM
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
            {isSystemTemplate ? 'Quản lý mẫu tiêu chí hệ thống' : 'Tiêu chí đánh giá'}
          </h1>
          <p className="mt-1 text-sm text-[#434651]">
            {isSystemTemplate
              ? 'Tạo, cấu hình và công bố các mẫu dùng chung trong toàn hệ thống.'
              : 'Quản lý bộ quy tắc có phiên bản, kiểm tra biên và công bố an toàn.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedRuleSet && requiresNewVersion && canUpdateCriteria ? (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => setShowCloneConfirmModal(true)}
              className="h-10 border-[#395ca5]/50 text-[#002b6b] hover:bg-[#e9efff]/60"
            >
              <Pencil aria-hidden="true" /> Chỉnh sửa bộ tiêu chí
            </Button>
          ) : null}
          {onExit ? (
            <Button
              type="button"
              variant="outline"
              onClick={onExit}
              className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
            >
              <ArrowLeft
                aria-hidden="true"
                className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1"
              />{' '}
              Quay lại danh sách
            </Button>
          ) : null}
        </div>
      </div>

      {visibleMessage && (
        <div
          role={visibleMessage.error ? 'alert' : 'status'}
          className={`mt-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${visibleMessage.error ? 'border-[#ffb4ab] bg-[#ffdad6] text-[#93000a]' : 'border-[#a8d5ba] bg-[#d7f5e5] text-[#0b6b3e]'}`}
        >
          {visibleMessage.error ? (
            <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />
          )}
          {visibleMessage.text}
        </div>
      )}

      {isLoading ? (
        <TableSkeleton className="mt-6" label="Đang tải tiêu chí đánh giá" rows={4} />
      ) : ruleSets.length === 0 && !isSystemTemplate ? (
        <RuleSetSetup
          onCreated={async () => {
            await queryClient.invalidateQueries({
              queryKey: scoringQueryKeys.ruleSetsRoot(),
            });
          }}
        />
      ) : ruleSets.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-14 text-center text-sm text-[#434651]">
          Chưa có mẫu hệ thống. Hãy tạo mẫu đầu tiên.
        </div>
      ) : (
        <>
          <section
            aria-label="Chọn bộ tiêu chí và phiên bản"
            className="mt-6 rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
          >
            {selectedRuleSet ? (
              <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3.5 text-xs">
                <span className="rounded-md bg-[#f2f4f7] px-2.5 py-1 font-medium text-[#434651]">
                  {selectedRuleSet.managingDepartment || 'Khoa Công nghệ thông tin'}
                </span>
                {selectedRuleSet.majorName ? (
                  <span className="rounded-md bg-[#f2f4f7] px-2.5 py-1 font-medium text-[#434651]">
                    Ngành: {selectedRuleSet.majorName}
                  </span>
                ) : null}
                {selectedRuleSet.authorName ? (
                  <span className="rounded-md bg-[#e9efff] px-2.5 py-1 font-medium text-[#002b6b]">
                    Tác giả: {selectedRuleSet.authorName}
                    {selectedRuleSet.authorRole ? ` (${selectedRuleSet.authorRole})` : ''}
                  </span>
                ) : null}
                <span
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    selectedRuleSet.publicationScope === 'SCHOOL_WIDE'
                      ? 'bg-[#d9e2ff] text-[#001944]'
                      : selectedRuleSet.publicationScope === 'SECTOR'
                        ? 'bg-[#fff3e0] text-[#735a00]'
                        : 'bg-[#e8edf5] text-[#395ca5]'
                  }`}
                >
                  Phạm vi:{' '}
                  {selectedRuleSet.publicationScope === 'SCHOOL_WIDE'
                    ? 'Toàn trường'
                    : selectedRuleSet.publicationScope === 'SECTOR'
                      ? 'Cấp Ngành'
                      : 'Cấp Khoa'}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold ${
                    selectedVersion?.status === 'ARCHIVED'
                      ? 'bg-slate-100 text-slate-600'
                      : selectedVersion?.isActive === false
                        ? 'bg-[#ffebee] text-[#ba1a1a]'
                        : selectedVersion?.status === 'PUBLISHED'
                          ? 'bg-[#e4f4e8] text-[#0b6b3e]'
                          : 'bg-[#fff3e0] text-[#735a00]'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      selectedVersion?.status === 'ARCHIVED'
                        ? 'bg-slate-400'
                        : selectedVersion?.isActive === false
                          ? 'bg-[#dc2626]'
                          : selectedVersion?.status === 'PUBLISHED'
                            ? 'bg-[#16a34a]'
                            : 'bg-[#f59e0b]'
                    }`}
                    aria-hidden="true"
                  />
                  {selectedVersion ? versionStatusLabel(selectedVersion) : 'Hoạt động'}
                </span>
                {!isSystemTemplate && canUpdateCriteria ? (
                  <button
                    type="button"
                    onClick={() => setEditingRuleSet(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#395ca5]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#002b6b] transition hover:border-[#002b6b] hover:bg-[#e9efff]/60"
                  >
                    <Pencil className="size-3.5" /> Sửa thông tin
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                  BỘ TIÊU CHÍ
                </span>
                <select
                  value={selectedRuleSetId}
                  onChange={(event) => setSelectedRuleSetId(event.target.value)}
                  className={fieldClass}
                >
                  {uniqueRuleSets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {isSystemTemplate ? '' : ` · ${item.programId}`}
                    </option>
                  ))}
                </select>
                <span className="mt-1.5 block text-xs text-[#747782]">
                  {selectedRuleSet?.description}
                </span>
              </label>
              <label>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#434651]">
                  PHIÊN BẢN
                </span>
                {versionsQuery.isPending ? (
                  <div role="status">
                    <span className="sr-only">Đang tải phiên bản tiêu chí</span>
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <select
                    value={selectedVersionId}
                    onChange={(event) => setSelectedVersionId(event.target.value)}
                    className={fieldClass}
                  >
                    {versions.map((item) => (
                      <option key={item.id} value={item.id}>
                        Phiên bản {item.versionNumber} · {versionStatusLabel(item)}
                      </option>
                    ))}
                  </select>
                )}
                {selectedVersion ? (
                  <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                    {canCreateCriteria && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => clone(selectedVersion.id)}
                        className="h-9 border-[#395ca5]/40 text-[#002b6b] hover:bg-[#e9efff]"
                      >
                        <Copy aria-hidden="true" className="mr-1.5 size-3.5" />
                        Tạo phiên bản mới từ bản này
                      </Button>
                    )}
                    {selectedVersion.status === 'PUBLISHED' && canUpdateCriteria && isManageable ? (
                      selectedVersion.isActive !== false ? (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => setShowDeactivateVersionConfirm(true)}
                          className="h-9 border-rose-300 text-rose-700 hover:bg-rose-50"
                        >
                          <Power aria-hidden="true" className="mr-1.5 size-3.5 text-rose-600" />
                          Dừng phiên bản
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => setShowActivateVersionConfirm(true)}
                          className="h-9 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        >
                          <RotateCcw
                            aria-hidden="true"
                            className="mr-1.5 size-3.5 text-emerald-600"
                          />
                          Kích hoạt lại phiên bản
                        </Button>
                      )
                    ) : null}
                    {versions.length > 1 && isVersionUnused && canDeleteCriteria ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy || !selectedVersion}
                        onClick={() => setShowDeleteVersionConfirm(true)}
                        className="h-9 border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                      >
                        <Trash2 aria-hidden="true" className="mr-1.5 size-3.5" />
                        Xóa phiên bản này
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </label>
            </div>
          </section>

          <CriteriaSummaryStickyBar criteria={criteria} />

          <section
            className="mt-6 overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            aria-labelledby="criteria-title"
          >
            <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2
                  id="criteria-title"
                  className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold text-[#191c1e]"
                >
                  Danh sách tiêu chí
                </h2>
                <p className="mt-1 text-sm text-[#747782]">
                  {criteria.length} tiêu chí ·{' '}
                  {isPublishedAndEditable
                    ? 'Đang chỉnh sửa trực tiếp bản đã công bố'
                    : selectedVersion?.status === 'PUBLISHED'
                      ? 'Phiên bản bất biến'
                      : 'Đang chỉnh sửa'}
                </p>
                {isPublishedAndEditable ? (
                  <p className="mt-1 text-xs text-[#735a00]">
                    Bộ tiêu chí chưa được gắn cho chương trình hay đợt xét tuyển nào, nên mọi thay
                    đổi có hiệu lực ngay mà không cần tạo phiên bản mới.
                  </p>
                ) : null}
              </div>
              {isEditable && canCreateCriteria && (
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowReuseLibrary(true)}
                    className="h-12 border-[#395ca5] bg-white px-4 text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Copy aria-hidden="true" /> Dùng lại tiêu chí cũ
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setShowForm(true);
                    }}
                    className="h-12 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                  >
                    <Plus aria-hidden="true" /> Thêm tiêu chí
                  </Button>
                </div>
              )}
            </header>
            {versionsQuery.isPending || criteriaQuery.isPending ? (
              <DetailSkeleton label="Đang tải danh sách tiêu chí" />
            ) : criteria.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#434651]">
                Phiên bản chưa có tiêu chí. Hãy thêm tiêu chí đầu tiên.
              </div>
            ) : (
              <div className="grid gap-4 bg-[#f7f9fc] p-4 sm:p-5">
                {criteria.map((criterion, index) => (
                  <ScoringCriterionCard
                    key={criterion.id}
                    criterion={criterion}
                    index={index}
                    isBusy={isBusy}
                    isEditable={isEditable}
                    onDelete={() => setDeleteCriterionId(criterion.id)}
                    onEdit={() => setEditing(criterion)}
                    onPreview={() => setPreviewing(criterion)}
                  />
                ))}
              </div>
            )}
            {isDraft && canApproveCriteria && (
              <footer className="flex flex-col items-end gap-4 border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                <Button
                  type="button"
                  disabled={isBusy || criteria.length === 0}
                  onClick={() => setShowPublishConfirm(true)}
                  className="h-12 bg-[#0b6b3e] px-4 text-white hover:bg-[#07522f]"
                >
                  {isBusy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Send aria-hidden="true" />
                  )}{' '}
                  Công bố phiên bản
                </Button>
              </footer>
            )}
          </section>
        </>
      )}
      {previewing ? (
        <ScoringCriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}
      {showReuseLibrary && selectedVersionId ? (
        <CopyCriteriaDialog
          targetVersionId={selectedVersionId}
          onClose={() => setShowReuseLibrary(false)}
          onCopied={async (copiedCount) => {
            await refreshSelection();
            setShowReuseLibrary(false);
            notification.success(`Đã sao chép ${copiedCount} tiêu chí vào phiên bản nháp.`);
          }}
        />
      ) : null}
      {editingRuleSet && selectedRuleSet ? (
        <EditRuleSetDialog
          ruleSet={selectedRuleSet}
          onClose={() => setEditingRuleSet(false)}
          onUpdated={async (updated) => {
            queryClient.setQueryData<ScoringRuleSet>(scoringQueryKeys.ruleSet(updated.id), updated);
            await queryClient.invalidateQueries({
              queryKey: scoringQueryKeys.ruleSetsRoot(),
            });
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
        description="Xóa tiêu chí này và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác."
        confirmText="Xóa tiêu chí"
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
        title="Xác nhận xóa phiên bản"
        description={`Xóa phiên bản ${selectedVersion?.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? Phiên bản này chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác.`}
        confirmText="Xóa phiên bản"
        isLoading={deleteVersionMutation.isPending}
        onConfirm={removeSelectedVersion}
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
          className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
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
                      {cycle.status === 'OPEN'
                        ? 'Đang nhận hồ sơ'
                        : cycle.status === 'SCHEDULED'
                          ? 'Đã lên lịch'
                          : cycle.status === 'DRAFT'
                            ? 'Bản nháp'
                            : cycle.status === 'CLOSED'
                              ? 'Đã đóng nhận hồ sơ'
                              : cycle.status}
                    </span>
                  </div>
                  {cycle.canReplace ? (
                    <Link
                      href={`/dashboard/admission-cycles/${cycle.cycleId}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#002b6b] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1a428a]"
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
        note="Nếu cần thay đổi sau khi công bố, bạn có thể tạo một phiên bản mới bất kỳ lúc nào."
        confirmText="Xác nhận công bố"
        isLoading={publishMutation.isPending}
        onConfirm={publish}
      />
      {isScrollable && onExit ? (
        <div className="mt-8 flex justify-end border-t border-[#e0e3e6]/60 pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={onExit}
            className="h-10 border-[#002b6b]/35 bg-white text-[#002b6b] shadow-xs transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
          >
            <ArrowLeft
              aria-hidden="true"
              className="mr-2 transition-transform duration-200 group-hover/button:-translate-x-1"
            />
            Quay lại danh sách
          </Button>
        </div>
      ) : null}
    </Page>
  );
}

export function ScoringCriteriaView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, canCreate, canUpdate, canDelete, canApprove, canRead } = useRbac();

  const actionParam = searchParams.get('action') ?? searchParams.get('mode');
  const templateKindParam = searchParams.get('templateKind') ?? searchParams.get('type');
  const cohortParam = searchParams.get('cohort') ?? searchParams.get('applicableCohort');
  const systemTemplateIdParam = searchParams.get('systemTemplateId');

  const [route, setRoute] = useState<
    | { mode: 'list' }
    | {
        mode: 'create';
        systemTemplateId?: string;
        templateKind?: CreateRuleSetInput['templateKind'];
        applicableCohort?: string;
      }
    | { mode: 'manage'; ruleSetId?: string; versionId?: string; openReuseLibrary?: boolean }
    | { mode: 'system-template-create' }
    | { mode: 'system-template-manage'; ruleSetId: string; versionId?: string }
  >(() => {
    if (actionParam === 'create') {
      return {
        mode: 'create',
        systemTemplateId: systemTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
      };
    }
    return { mode: 'list' };
  });

  const activeMainTab = searchParams.get('tab') === 'definitions' ? 'definitions' : 'sets';

  const handleMainTabChange = (tab: 'sets' | 'definitions') => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'definitions') {
      params.set('tab', 'definitions');
    } else {
      params.delete('tab');
    }
    const query = params.toString();
    router.replace(`/dashboard/scoring${query ? `?${query}` : ''}`);
  };

  const mainTabNav = (
    <div className="mb-6 flex border-b border-[#c4c6d2]">
      <button
        type="button"
        onClick={() => handleMainTabChange('sets')}
        className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
          activeMainTab === 'sets'
            ? 'border-[#002b6b] text-[#002b6b]'
            : 'border-transparent text-[#747782] hover:text-[#191c1e]'
        }`}
      >
        <Layers className="size-4" />
        Bộ tiêu chí xét tuyển
      </button>
      <button
        type="button"
        onClick={() => handleMainTabChange('definitions')}
        className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
          activeMainTab === 'definitions'
            ? 'border-[#002b6b] text-[#002b6b]'
            : 'border-transparent text-[#747782] hover:text-[#191c1e]'
        }`}
      >
        <BookOpen className="size-4" />
        Thư viện định nghĩa tiêu chí
      </button>
    </div>
  );

  const hasReadPermission = canRead('CRITERIA');
  const canCreateCriteria = canCreate('CRITERIA');
  const canUpdateCriteria = canUpdate('CRITERIA');
  const canDeleteCriteria = canDelete('CRITERIA');
  const canApproveCriteria = canApprove('CRITERIA');
  const canManageSystemTemplates = canCreateCriteria && canApproveCriteria;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (route.mode === 'create') {
    if (!canCreateCriteria) {
      return <AccessDeniedView />;
    }
    return (
      <ScoringCriteriaCreateView
        initialSystemTemplateId={route.systemTemplateId}
        initialTemplateKind={route.templateKind}
        initialApplicableCohort={route.applicableCohort}
        onCancel={() => setRoute({ mode: 'list' })}
        onCreated={async (ruleSet) => {
          await queryClient.invalidateQueries({
            queryKey: scoringQueryKeys.ruleSetsRoot(),
          });
          setRoute({
            mode: 'manage',
            ruleSetId: ruleSet.id,
            openReuseLibrary: false,
          });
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
        openReuseLibrary={route.openReuseLibrary}
        onExit={() => setRoute({ mode: 'list' })}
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
        isSystemTemplate
        onExit={() => setRoute({ mode: 'list' })}
      />
    );
  }

  if (activeMainTab === 'definitions') {
    return (
      <Page>
        {mainTabNav}
        <ScoringDefinitionsLibraryView />
      </Page>
    );
  }

  return (
    <ScoringCriteriaManagerList
      topNav={mainTabNav}
      canCreate={canCreateCriteria}
      canDeactivate={canApproveCriteria}
      canDelete={canDeleteCriteria}
      canManage={canUpdateCriteria}
      onCreate={(systemTemplateId) => setRoute({ mode: 'create', systemTemplateId })}
      onManage={(ruleSetId, versionId) =>
        setRoute({ mode: 'manage', ruleSetId, versionId, openReuseLibrary: false })
      }
      onReuse={(ruleSetId, versionId) =>
        setRoute({ mode: 'manage', ruleSetId, versionId, openReuseLibrary: true })
      }
      canManageSystemTemplates={canManageSystemTemplates}
      onCreateSystemTemplate={() => setRoute({ mode: 'system-template-create' })}
      onManageSystemTemplate={(ruleSetId) =>
        setRoute({ mode: 'system-template-manage', ruleSetId })
      }
    />
  );
}
