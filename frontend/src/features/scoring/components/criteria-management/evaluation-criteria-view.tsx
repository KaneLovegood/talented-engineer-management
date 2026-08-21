'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  FilePlus,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DetailSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import type { CriteriaProfileDetail } from '@/features/programs/types/programs.types';
import {
  cloneVersion,
  deleteCriterion,
  deleteVersion,
  publishVersion,
  saveCriterion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  criteriaQueryOptions,
  criterionCatalogQueryOptions,
  ruleSetQueryOptions,
  ruleSetsQueryOptions,
  scoringQueryKeys,
  systemTemplatesManagementQueryOptions,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  CriterionInput,
  EvaluationCriterion,
  RuleSetVersion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

import { CopyCriteriaDialog } from './copy-criteria-dialog';
import { CriteriaSummaryStickyBar } from './criteria-summary-sticky-bar';
import {
  EvaluationCriteriaCreateView,
  EvaluationCriteriaManagerList,
  EvaluationCriteriaReadOnlyView,
  Page,
} from './evaluation-criteria-subviews';
import { CriterionConfigurationCard } from './evaluation-criterion-card';
import { EvaluationCriterionFormDialog } from './evaluation-criterion-form-dialog';
import { CriterionScoreExampleDialog } from './evaluation-criterion-score-example';
import { EditRuleSetDialog } from './edit-rule-set-dialog';
import { RuleSetSetup } from './rule-set-setup';
import { SystemTemplateSetup } from './system-template-setup';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: 'Điểm rèn luyện',
  GPA: 'Điểm trung bình',
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

function versionStatusLabel(version: RuleSetVersion, ruleSet: ScoringRuleSet | null): string {
  if (version.status === 'ARCHIVED') {
    return 'Đã lưu trữ';
  }
  if (version.status === 'DRAFT') {
    return 'Bản nháp';
  }
  return ruleSet?.isActive === false ? 'Dừng hoạt động' : 'Hoạt động';
}

function toSystemTemplateCriterion(
  item: CriteriaProfileDetail['items'][number],
): EvaluationCriterion {
  return {
    id: item.code,
    versionId: 'SYSTEM',
    code: item.code,
    categoryCode: null,
    criterionTypeCode: null,
    name: item.name,
    description: `Điều kiện: ${item.condition}. Điểm: ${item.pointsDescription}.`,
    maxScore: 0,
    weight: 1,
    fallbackScore: 0,
    isMandatory: false,
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: '',
    updatedAt: '',
  };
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
  const { user } = useAuthSession();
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
  const [showArchiveVersionConfirm, setShowArchiveVersionConfirm] = useState(false);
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

  const canManage = user.roleCodes.some((roleCode) =>
    ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
  );
  const ruleSetsQuery = useQuery(
    ruleSetsQueryOptions({ limit: 50 }, canManage && !isSystemTemplate),
  );
  const ruleSetQuery = useQuery(
    ruleSetQueryOptions(
      initialRuleSetId ?? '',
      canManage && !isSystemTemplate && Boolean(initialRuleSetId),
    ),
  );
  const systemTemplatesQuery = useQuery(
    systemTemplatesManagementQueryOptions(canManage && isSystemTemplate),
  );
  const listedRuleSets = ruleSetsQuery.data?.items ?? [];
  const ruleSets = isSystemTemplate
    ? (systemTemplatesQuery.data ?? [])
    : ruleSetQuery.data && !listedRuleSets.some((item) => item.id === ruleSetQuery.data.id)
      ? [ruleSetQuery.data, ...listedRuleSets]
      : listedRuleSets;
  const uniqueRuleSets = useMemo(() => {
    const seen = new Set<string>();
    return ruleSets.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [ruleSets]);
  const criterionCatalogQuery = useQuery(criterionCatalogQueryOptions());
  const criterionCatalog = criterionCatalogQuery.data ?? [];
  const versionsQuery = useQuery(versionsQueryOptions(selectedRuleSetId));
  const versions = versionsQuery.data ?? [];
  const criteriaQuery = useQuery(criteriaQueryOptions(selectedVersionId));
  const criteria = criteriaQuery.data ?? [];
  const criterionLabels = useMemo(() => {
    const labels = new Map<string, string>();
    criterionCatalog.forEach((category) => {
      labels.set(category.code, category.label);
      category.criterionTypes.forEach((criterionType) => {
        labels.set(criterionType.code, criterionType.label);
      });
    });
    return labels;
  }, [criterionCatalog]);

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
  const isPermanentVersionDelete =
    (selectedVersion?.status === 'DRAFT' || selectedVersion?.status === 'ARCHIVED') &&
    !selectedVersion.publishedAt;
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
  const cloneMutation = useMutation({ mutationFn: cloneVersion });
  const publishMutation = useMutation({ mutationFn: publishVersion });
  const isBusy =
    saveMutation.isPending ||
    deleteMutation.isPending ||
    deleteVersionMutation.isPending ||
    cloneMutation.isPending ||
    publishMutation.isPending;
  const isLoading =
    canManage &&
    (isSystemTemplate
      ? systemTemplatesQuery.isPending
      : ruleSetsQuery.isPending || ruleSetQuery.isPending);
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
      throw new Error(scoringErrorMessage(error));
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

  async function clone() {
    try {
      const version = await cloneMutation.mutateAsync(selectedRuleSetId);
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

  async function removeSelectedVersion() {
    if (!selectedVersion || !selectedRuleSet) {
      return;
    }
    try {
      await deleteVersionMutation.mutateAsync(selectedVersion.id);
      setShowArchiveVersionConfirm(false);
      setSelectedVersionId(versions.find((item) => item.id !== selectedVersion.id)?.id ?? '');
      queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(selectedVersion.id) });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.versions(selectedRuleSetId),
      });
      notification.success(
        isPermanentVersionDelete
          ? `Đã xóa vĩnh viễn phiên bản ${selectedVersion.versionNumber}.`
          : `Đã lưu trữ phiên bản ${selectedVersion.versionNumber}.`,
      );
    } catch (error) {
      notifyApiError(error, {
        fallback: isPermanentVersionDelete
          ? 'Không thể xóa vĩnh viễn phiên bản này.'
          : 'Không thể lưu trữ phiên bản này.',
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
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.systemTemplates(),
        }),
        queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.systemTemplatesManagement(),
        }),
      ]);
      notification.success(`Đã công bố phiên bản ${published.versionNumber}.`);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể công bố phiên bản. Vui lòng thử lại.',
        id: 'publish-scoring-version-error',
      });
      await refreshSelection();
    }
  }

  if (!canManage) {
    return (
      <Page>
        <div role="alert" className="rounded-xl border border-[#ffb4ab] bg-white p-6">
          <LockKeyhole aria-hidden="true" className="size-7 text-[#ba1a1a]" />
          <h1 className="mt-3 text-xl font-semibold">Không có quyền cấu hình tiêu chí</h1>
          <p className="mt-1 text-sm text-[#434651]">
            Theo phân quyền hệ thống, chỉ Chủ nhiệm ngành hoặc Quản trị khoa được cấu hình tiêu chí.
          </p>
        </div>
      </Page>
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
            {isSystemTemplate ? 'Quản lý mẫu tiêu chí hệ thống' : 'Tiêu chí đánh giá động'}
          </h1>
          <p className="mt-1 text-sm text-[#434651]">
            {isSystemTemplate
              ? 'Tạo, cấu hình và công bố các mẫu dùng chung trong toàn hệ thống.'
              : 'Quản lý bộ quy tắc có phiên bản, kiểm tra biên và công bố an toàn.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedRuleSet && selectedVersion?.status === 'PUBLISHED' ? (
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
                {!isSystemTemplate && canManage ? (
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
                        Phiên bản {item.versionNumber} · {versionStatusLabel(item, selectedRuleSet)}
                      </option>
                    ))}
                  </select>
                )}
                {versions.length > 1 &&
                selectedVersion &&
                (selectedVersion.status !== 'ARCHIVED' || isPermanentVersionDelete) ? (
                  <div className="mt-3 flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isBusy || !selectedVersion}
                      onClick={() => setShowArchiveVersionConfirm(true)}
                      className="h-9 border-[#ba1a1a]/45 text-[#93000a] hover:bg-[#ffdad6]"
                    >
                      <Trash2 aria-hidden="true" />{' '}
                      {isPermanentVersionDelete
                        ? 'Xóa phiên bản này'
                        : 'Lưu trữ phiên bản này'}
                    </Button>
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
                  {selectedVersion?.status === 'PUBLISHED'
                    ? 'Phiên bản bất biến'
                    : 'Đang chỉnh sửa'}
                </p>
              </div>
              {isDraft && (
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
                {criteria.map((criterion) => (
                  <CriterionConfigurationCard
                    key={criterion.id}
                    criterion={criterion}
                    categoryLabel={
                      criterion.categoryCode
                        ? criterionLabels.get(criterion.categoryCode)
                        : undefined
                    }
                    criterionTypeLabel={
                      criterion.criterionTypeCode
                        ? criterionLabels.get(criterion.criterionTypeCode)
                        : undefined
                    }
                    existingCriteria={criteria}
                    isBusy={isBusy}
                    isDraft={isDraft}
                    isEditing={editing?.id === criterion.id}
                    onCancelEdit={() => setEditing(null)}
                    onEdit={() => setEditing(criterion)}
                    onPreview={() => setPreviewing(criterion)}
                    onRemove={() => setDeleteCriterionId(criterion.id)}
                    onSave={save}
                  />
                ))}
              </div>
            )}
            {isDraft && (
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
        <CriterionScoreExampleDialog criterion={previewing} onClose={() => setPreviewing(null)} />
      ) : null}
      {showForm && isDraft && !editing ? (
        <EvaluationCriterionFormDialog
          criterion={editing}
          existingCriteria={criteria}
          onClose={() => {
            setEditing(null);
            setShowForm(false);
          }}
          onSave={save}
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
            queryClient.setQueryData<ScoringRuleSet>(
              scoringQueryKeys.ruleSet(updated.id),
              updated,
            );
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
        isOpen={showArchiveVersionConfirm}
        onClose={() => setShowArchiveVersionConfirm(false)}
        variant={isPermanentVersionDelete ? 'danger' : 'archive'}
        title={
          isPermanentVersionDelete
            ? 'Xác nhận xóa phiên bản'
            : 'Xác nhận lưu trữ phiên bản'
        }
        description={
          isPermanentVersionDelete
            ? `Xóa phiên bản ${selectedVersion?.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? Thao tác này không thể hoàn tác.`
            : `Lưu trữ phiên bản ${selectedVersion?.versionNumber}? Phiên bản sẽ ẩn khỏi danh sách sử dụng nhưng dữ liệu lịch sử vẫn được giữ nguyên.`
        }
        confirmText={isPermanentVersionDelete ? 'Xóa phiên bản' : 'Lưu trữ phiên bản'}
        isLoading={deleteVersionMutation.isPending}
        onConfirm={removeSelectedVersion}
      />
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

export function EvaluationCriteriaView() {
  const queryClient = useQueryClient();
  const { user } = useAuthSession();
  const [route, setRoute] = useState<
    | { mode: 'list' }
    | { mode: 'create'; systemTemplateId?: string }
    | { mode: 'manage'; ruleSetId?: string; versionId?: string; openReuseLibrary?: boolean }
    | { mode: 'system-template-create' }
    | { mode: 'system-template-manage'; ruleSetId: string; versionId?: string }
  >({ mode: 'list' });
  const canManage = user.roleCodes.some((roleCode) =>
    ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
  );
  const canDeactivate = user.roleCodes.some((roleCode) =>
    ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
  );
  const canDelete = user.roleCodes.some((roleCode) =>
    ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
  );
  const canManageSystemTemplates = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

  if (!canManage && !canDeactivate) {
    return <EvaluationCriteriaReadOnlyView canCreate={false} onCreate={() => undefined} />;
  }

  if (route.mode === 'create') {
    return (
      <EvaluationCriteriaCreateView
        initialSystemTemplateId={route.systemTemplateId}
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

  return (
    <EvaluationCriteriaManagerList
      canCreate={canManage}
      canDeactivate={canDeactivate}
      canDelete={canDelete}
      canManage={canManage}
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
