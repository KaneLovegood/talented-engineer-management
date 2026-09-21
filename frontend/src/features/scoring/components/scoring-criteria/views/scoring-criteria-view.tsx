'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  AlertCircle,
  Archive,
  BookOpen,
  CheckCircle2,
  ClipboardList,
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
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DetailSkeleton, TableSkeleton } from '@/components/ui/skeleton';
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
import { ScoringCriteriaTable } from '../criterion/scoring-criteria-table';
import { ScoringCriterionForm } from '../criterion/scoring-criterion-form';
import { ScoringCriterionScoreExampleDialog } from '../criterion/scoring-criterion-score-example';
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

  const HeaderIcon = isSystemTemplate ? BookOpen : ClipboardList;

  return (
    <Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <HeaderIcon className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
                {selectedRuleSet?.name ||
                  (isSystemTemplate ? 'Mẫu tiêu chí hệ thống' : 'Chi tiết bộ tiêu chí')}
              </h1>
              {selectedRuleSet?.programId && (
                <span className="rounded border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                  {selectedRuleSet.programId}
                </span>
              )}
              {versions.length > 1 ? (
                <select
                  value={selectedVersionId}
                  onChange={(e) => setSelectedVersionId(e.target.value)}
                  className="h-7 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-700 outline-none"
                  aria-label="Chọn phiên bản"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.versionNumber} ({versionStatusLabel(v)})
                    </option>
                  ))}
                </select>
              ) : selectedVersion ? (
                <span className="rounded-md border border-slate-200/80 bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  v{selectedVersion.versionNumber}
                </span>
              ) : null}
              {selectedVersion && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    selectedVersion.status === 'ARCHIVED'
                      ? 'border border-slate-200 bg-slate-100 text-slate-600'
                      : selectedVersion.status === 'PUBLISHED'
                        ? 'border border-emerald-200/80 bg-emerald-50 text-emerald-700'
                        : selectedVersion.status === 'DRAFT'
                          ? 'border border-amber-200/80 bg-amber-50 text-amber-700'
                          : 'border border-rose-200/80 bg-rose-50 text-rose-700'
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
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedRuleSet?.managingDepartment || 'Khoa Công nghệ thông tin'}
              {selectedRuleSet?.majorName ? ` · Ngành: ${selectedRuleSet.majorName}` : ''}
              {selectedRuleSet?.authorName ? ` · Tác giả: ${selectedRuleSet.authorName}` : ''}
              {selectedRuleSet?.description ? ` — ${selectedRuleSet.description}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isSystemTemplate && canUpdateCriteria && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingRuleSet(true)}
              className="border-accent/40 text-accent hover:border-accent hover:bg-accent-soft h-10 text-xs font-semibold"
            >
              <Pencil aria-hidden="true" className="mr-1.5 size-3.5" />
              Sửa thông tin
            </Button>
          )}

          {canCreateCriteria && selectedVersion && (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => clone(selectedVersion.id)}
              className="border-accent/40 text-accent hover:bg-accent-soft h-10 text-xs font-semibold"
            >
              <Copy aria-hidden="true" className="mr-1.5 size-3.5" />
              Tạo phiên bản mới
            </Button>
          )}

          {selectedVersion?.status === 'PUBLISHED' && canUpdateCriteria && isManageable ? (
            selectedVersion.isActive !== false ? (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => setShowDeactivateVersionConfirm(true)}
                className="h-10 border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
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
                className="h-10 border-emerald-300 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                <RotateCcw aria-hidden="true" className="mr-1.5 size-3.5 text-emerald-600" />
                Kích hoạt lại
              </Button>
            )
          ) : null}

          {versions.length > 1 && isVersionUnused && canDeleteCriteria && selectedVersion ? (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => setShowDeleteVersionConfirm(true)}
              className="border-danger/45 text-danger hover:bg-danger-soft h-10 text-xs font-semibold"
            >
              <Trash2 aria-hidden="true" className="mr-1.5 size-3.5" />
              Xóa phiên bản
            </Button>
          ) : null}

          {onExit ? <BackButton onClick={onExit} title="Quay lại danh sách" /> : null}
        </div>
      </div>

      {visibleMessage && (
        <div
          role={visibleMessage.error ? 'alert' : 'status'}
          className={`mt-5 flex items-start gap-2 rounded-lg border p-3 text-sm ${visibleMessage.error ? 'border-danger-soft bg-danger-soft text-danger' : 'bg-ok-soft bg-ok-soft text-ok'}`}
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
        <div className="border-line-strong text-fg-muted mt-6 rounded-xl border border-dashed bg-white px-6 py-14 text-center text-sm">
          Chưa có mẫu hệ thống. Hãy tạo mẫu đầu tiên.
        </div>
      ) : (
        <>
          <CriteriaSummaryStickyBar criteria={criteria} />

          <section
            className="border-line-strong mt-6 overflow-hidden rounded-xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            aria-labelledby="criteria-title"
          >
            <header className="border-line flex flex-col gap-4 border-b px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2
                  id="criteria-title"
                  className="text-fg font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-semibold"
                >
                  Danh sách tiêu chí
                </h2>
                <p className="text-fg-subtle mt-1 text-sm">
                  {criteria.length} tiêu chí ·{' '}
                  {isPublishedAndEditable
                    ? 'Đang chỉnh sửa trực tiếp bản đã công bố'
                    : selectedVersion?.status === 'PUBLISHED'
                      ? 'Phiên bản bất biến'
                      : 'Đang chỉnh sửa'}
                </p>
                {isPublishedAndEditable ? (
                  <p className="text-warn mt-1 text-xs">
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
                    className="border-accent text-accent hover:bg-accent-soft h-12 bg-white px-4"
                  >
                    <Copy aria-hidden="true" /> Dùng lại tiêu chí cũ
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setShowForm(true);
                    }}
                    className="bg-accent hover:bg-accent-strong h-12 px-4 text-white"
                  >
                    <Plus aria-hidden="true" /> Thêm tiêu chí
                  </Button>
                </div>
              )}
            </header>
            {versionsQuery.isPending || criteriaQuery.isPending ? (
              <DetailSkeleton label="Đang tải danh sách tiêu chí" />
            ) : criteria.length === 0 ? (
              <div className="text-fg-muted px-6 py-14 text-center text-sm">
                Phiên bản chưa có tiêu chí. Hãy thêm tiêu chí đầu tiên.
              </div>
            ) : (
              <div className="p-4 sm:p-5">
                <ScoringCriteriaTable
                  criteria={criteria}
                  isBusy={isBusy}
                  isEditable={isEditable}
                  onDelete={(criterionId) => setDeleteCriterionId(criterionId)}
                  onEdit={(criterion) => setEditing(criterion)}
                  onPreview={(criterion) => setPreviewing(criterion)}
                />
              </div>
            )}
            {isDraft && canApproveCriteria && (
              <footer className="border-line bg-bg flex flex-col items-end gap-4 border-t px-5 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                <Button
                  type="button"
                  disabled={isBusy || criteria.length === 0}
                  onClick={() => setShowPublishConfirm(true)}
                  className="bg-ok hover:bg-ok h-12 px-4 text-white"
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
        title={
          versions.length <= 1 ? 'Xác nhận xóa phiên bản và bộ tiêu chí' : 'Xác nhận xóa phiên bản'
        }
        description={
          versions.length <= 1
            ? `Đây là phiên bản cuối cùng của bộ tiêu chí. Xóa phiên bản này cũng sẽ xóa bộ tiêu chí "${selectedRuleSet?.name}". Thao tác này không thể hoàn tác.`
            : `Xóa phiên bản ${selectedVersion?.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? Phiên bản này chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác.`
        }
        confirmText={versions.length <= 1 ? 'Xóa phiên bản và bộ tiêu chí' : 'Xóa phiên bản'}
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
        note="Nếu cần thay đổi sau khi công bố, bạn có thể tạo một phiên bản mới bất kỳ lúc nào."
        confirmText="Xác nhận công bố"
        isLoading={publishMutation.isPending}
        onConfirm={publish}
      />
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
  const nameParam = searchParams.get('name') ?? searchParams.get('ruleSetName');
  const descriptionParam = searchParams.get('description');
  const ruleSetIdParam = searchParams.get('ruleSetId') ?? searchParams.get('id');
  const versionIdParam = searchParams.get('versionId');

  const [route, setRoute] = useState<
    | { mode: 'list' }
    | {
        mode: 'create';
        systemTemplateId?: string;
        templateKind?: CreateRuleSetInput['templateKind'];
        applicableCohort?: string;
        name?: string;
        description?: string;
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
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      };
    }
    if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      return {
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        openReuseLibrary: false,
      };
    }
    return { mode: 'list' };
  });

  useEffect(() => {
    if (actionParam === 'create') {
      setRoute({
        mode: 'create',
        systemTemplateId: systemTemplateIdParam ?? undefined,
        templateKind: (templateKindParam as CreateRuleSetInput['templateKind']) ?? undefined,
        applicableCohort: cohortParam ?? undefined,
        name: nameParam ?? undefined,
        description: descriptionParam ?? undefined,
      });
    } else if (actionParam === 'manage' || ruleSetIdParam || versionIdParam) {
      setRoute({
        mode: 'manage',
        ruleSetId: ruleSetIdParam ?? undefined,
        versionId: versionIdParam ?? undefined,
        openReuseLibrary: false,
      });
    } else if (!actionParam && !ruleSetIdParam && !versionIdParam) {
      setRoute((prev) =>
        prev.mode === 'create' || prev.mode === 'manage' ? { mode: 'list' } : prev,
      );
    }
  }, [
    actionParam,
    ruleSetIdParam,
    versionIdParam,
    systemTemplateIdParam,
    templateKindParam,
    cohortParam,
    nameParam,
    descriptionParam,
  ]);

  const tabParam = searchParams.get('tab');
  const activeMainTab: 'sets' | 'definitions' | 'archived' =
    tabParam === 'definitions' || tabParam === 'archived' ? tabParam : 'sets';

  const handleMainTabChange = (tab: 'sets' | 'definitions' | 'archived') => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === 'definitions') {
      params.set('tab', 'definitions');
    } else if (tab === 'archived') {
      params.set('tab', 'archived');
    } else {
      params.delete('tab');
    }
    const query = params.toString();
    router.replace(`/dashboard/scoring${query ? `?${query}` : ''}`);
  };

  const mainTabNav = (
    <div className="border-line-strong mb-6 flex border-b">
      <button
        type="button"
        onClick={() => handleMainTabChange('sets')}
        className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
          activeMainTab === 'sets'
            ? 'border-accent text-accent'
            : 'text-fg-subtle hover:text-fg border-transparent'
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
            ? 'border-accent text-accent'
            : 'text-fg-subtle hover:text-fg border-transparent'
        }`}
      >
        <BookOpen className="size-4" />
        Thư viện mẫu
      </button>
      <button
        type="button"
        onClick={() => handleMainTabChange('archived')}
        className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold transition ${
          activeMainTab === 'archived'
            ? 'border-accent text-accent'
            : 'text-fg-subtle hover:text-fg border-transparent'
        }`}
      >
        <Archive className="size-4" />
        Lưu trữ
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
        initialName={route.name}
        initialDescription={route.description}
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
        onExit={() => {
          router.replace('/dashboard/scoring');
          setRoute({ mode: 'list' });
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
        isSystemTemplate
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

  return (
    <ScoringCriteriaManagerList
      topNav={mainTabNav}
      isArchivedTab={activeMainTab === 'archived'}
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
