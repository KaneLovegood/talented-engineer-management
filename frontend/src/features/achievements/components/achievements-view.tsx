'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileBadge, Plus } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import {
  deleteAchievement,
  updateAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AchievementsFilters } from '@/features/achievements/components/achievements-filters';
import { AchievementsList } from '@/features/achievements/components/achievements-list';
import { DeclareAchievementChoiceModal } from '@/features/achievements/components/declare-achievement-choice-modal';
import {
  achievementWarehouseSummaryQueryOptions,
  warehouseQueryKeys,
} from '@/features/achievements/hooks/achievement-warehouse.queries';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  myAchievementsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useSaveAchievement } from '@/features/achievements/hooks/use-save-achievement';
import type {
  AchievementInput,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

export function AchievementsView() {
  const { user, canRead, canCreate, canUpdate, canDelete } = useRbac();
  const queryClient = useQueryClient();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  const hasReadPermission = canRead('ACHIEVEMENT');
  const canCreateAchievement = canCreate('ACHIEVEMENT');
  const canUpdateAchievement = canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = canDelete('ACHIEVEMENT');

  const achievementTypesQuery = useQuery({
    ...achievementTypesQueryOptions(isStudent),
    enabled: hasReadPermission,
  });
  const achievementsQuery = useQuery({
    ...myAchievementsQueryOptions(isStudent),
    enabled: hasReadPermission,
  });
  const achievementTypes = achievementTypesQuery.data ?? [];
  const achievements = achievementsQuery.data ?? [];
  const warehouseSummaryQuery = useQuery({
    ...achievementWarehouseSummaryQueryOptions(hasReadPermission && isStudent),
  });
  const warehouseSummary = warehouseSummaryQuery.data ?? null;
  const [isChoiceModalOpen, setIsChoiceModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentAchievement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [evidenceFilter, setEvidenceFilter] = useState('ALL');
  const [issuedFrom, setIssuedFrom] = useState('');
  const [issuedTo, setIssuedTo] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const evidenceSaver = useSaveAchievement();

  const activeFiltersCount =
    (searchQuery.trim() ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (yearFilter !== 'ALL' ? 1 : 0) +
    (evidenceFilter !== 'ALL' ? 1 : 0) +
    (issuedFrom || issuedTo ? 1 : 0);

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setYearFilter('ALL');
    setEvidenceFilter('ALL');
    setIssuedFrom('');
    setIssuedTo('');
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AchievementInput }) =>
      updateAchievement(id, input),
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể cập nhật thành tích. Vui lòng thử lại.',
        id: 'update-achievement-error',
      }),
    onSuccess: (saved) => {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      void queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.summary() });
      setEditing(null);
      notification.success('Đã cập nhật thành tích.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAchievement,
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể xóa thành tích. Vui lòng thử lại.',
        id: 'delete-achievement-error',
      }),
    onSuccess: (_, id) => {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.filter((item) => item.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      notification.success('Đã xóa thành tích.');
    },
  });

  const isLoading = achievementTypesQuery.isPending || achievementsQuery.isPending;
  const isFetching = achievementTypesQuery.isFetching || achievementsQuery.isFetching;
  const loadErrorValue = achievementTypesQuery.error ?? achievementsQuery.error;
  const loadError = loadErrorValue
    ? getApiErrorMessage(loadErrorValue, {
        fallback: 'Không thể tải danh sách thành tích.',
      })
    : null;
  const busyId = deleteMutation.isPending ? (deleteMutation.variables ?? null) : null;
  const allAchievementTypes = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const t of achievementTypes) {
      map.set(t.id, { id: t.id, name: t.name });
    }
    for (const a of achievements) {
      if (a.achievementType && !map.has(a.achievementType.id)) {
        map.set(a.achievementType.id, { id: a.achievementType.id, name: a.achievementType.name });
      }
    }
    return Array.from(map.values());
  }, [achievementTypes, achievements]);

  const filteredAchievements = useMemo(
    () =>
      achievements.filter((achievement) => {
        const issuedDate = achievement.issuedDate ? achievement.issuedDate.slice(0, 10) : '';
        const matchesType = typeFilter === 'ALL' || achievement.achievementType?.id === typeFilter;
        const matchesDate =
          (!issuedFrom || issuedDate >= issuedFrom) && (!issuedTo || issuedDate <= issuedTo);

        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !q ||
          (achievement.title && achievement.title.toLowerCase().includes(q)) ||
          (achievement.achievementType?.name &&
            achievement.achievementType.name.toLowerCase().includes(q)) ||
          (achievement.issuer && achievement.issuer.toLowerCase().includes(q));

        const matchesYear =
          yearFilter === 'ALL' || String(achievement.achievementYear ?? 1) === yearFilter;

        const matchesEvidence =
          evidenceFilter === 'ALL' ||
          (evidenceFilter === 'HAS_EVIDENCE' && (achievement.evidence?.length ?? 0) > 0) ||
          (evidenceFilter === 'NO_EVIDENCE' && (achievement.evidence?.length ?? 0) === 0);

        return matchesType && matchesDate && matchesSearch && matchesYear && matchesEvidence;
      }),
    [achievements, issuedFrom, issuedTo, typeFilter, searchQuery, yearFilter, evidenceFilter],
  );

  async function save(input: AchievementInput, id?: string) {
    if (id) {
      await updateMutation.mutateAsync({ id, input });
    }
  }

  async function upload(id: string, file: File) {
    const results = await evidenceSaver.uploadFiles(id, [file]);
    const uploaded = results.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    if (uploaded.length) {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.map((item) =>
          item.id === id ? { ...item, evidence: [...item.evidence, ...uploaded] } : item,
        ),
      );
      notification.success('Đã tải minh chứng lên.');
    }
    const failed = results.find((result) => result.status === 'rejected');
    if (failed?.status === 'rejected') {
      throw failed.reason;
    }
  }

  async function replaceEvidence(
    id: string,
    files: File[],
    removed: StudentAchievement['evidence'],
  ) {
    const results = await evidenceSaver.replaceEvidence(id, files, removed);
    if (results.some((result) => result.status === 'rejected')) {
      throw new Error('Một hoặc nhiều tệp tải lên thất bại; các tệp cũ vẫn được giữ nguyên.');
    }
    await queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
    notification.success('Đã cập nhật tệp minh chứng.');
  }

  async function remove(id: string) {
    await deleteMutation.mutateAsync(id).catch(() => undefined);
  }

  async function refetchAll() {
    await Promise.all([
      achievementTypesQuery.refetch(),
      achievementsQuery.refetch(),
      warehouseSummaryQuery.refetch(),
    ]);
  }

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={FileBadge}
          title="Quản lý thành tích cá nhân"
          subtitle="Quản lý các thành tích bạn đã tải lên."
          actions={
            canCreateAchievement ? (
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/achievements/declare" />}
                title="Khai báo thành tích mới"
                aria-label="Khai báo thành tích mới"
                className="bg-accent hover:bg-accent-strong flex h-9.5 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold text-white shadow-xs transition-all active:scale-[0.99] sm:h-8 sm:w-auto sm:rounded-lg sm:px-3"
              >
                <Plus className="size-3.5" />
                <span>Khai báo thành tích</span>
              </Button>
            ) : null
          }
        />

        {/* Edit Achievement Form in-place */}
        {editing && (
          <div id="achievement-edit-panel" className="scroll-mt-24">
            <AchievementErrorBoundary>
              <AchievementForm
                key={editing.id}
                achievement={editing}
                achievementTypes={achievementTypes}
                directSubmission={false}
                onCancel={() => setEditing(null)}
                onSave={save}
                onUploadAttachment={(file, onProgress) =>
                  uploadAchievementAttachment(file, { onProgress })
                }
              />
            </AchievementErrorBoundary>
          </div>
        )}

        {/* Achievements List and filters */}
        <section aria-labelledby="achievement-list-title" className="flex flex-1 flex-col">
          <AchievementsFilters
            activeFiltersCount={activeFiltersCount}
            allAchievementTypes={allAchievementTypes}
            evidenceFilter={evidenceFilter}
            isFetching={isFetching}
            isFilterOpen={isFilterOpen}
            issuedFrom={issuedFrom}
            issuedTo={issuedTo}
            onRefetchAll={() => void refetchAll()}
            onResetFilters={handleResetFilters}
            searchQuery={searchQuery}
            setEvidenceFilter={setEvidenceFilter}
            setIsFilterOpen={setIsFilterOpen}
            setIssuedFrom={setIssuedFrom}
            setIssuedTo={setIssuedTo}
            setSearchQuery={setSearchQuery}
            setTypeFilter={setTypeFilter}
            setYearFilter={setYearFilter}
            typeFilter={typeFilter}
            yearFilter={yearFilter}
          />

          {loadError ? (
            <div
              role="alert"
              className="border-danger-soft bg-danger-soft text-danger rounded-xl border p-5"
            >
              <p className="font-semibold">Không thể tải dữ liệu</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refetchAll()}
                className="border-danger mt-4"
              >
                Thử lại
              </Button>
            </div>
          ) : (
            <AchievementsList
              achievements={filteredAchievements}
              totalCount={achievements.length}
              isLoading={isLoading}
              isFetching={isFetching}
              onResetFilters={handleResetFilters}
              busyId={busyId}
              uploads={evidenceSaver.uploads}
              onDelete={remove}
              onEdit={(achievement) => {
                setEditing(achievement);
                window.scrollTo({ behavior: 'smooth', top: 0 });
              }}
              onUpload={upload}
              onReplace={replaceEvidence}
            />
          )}
        </section>
        <DeclareAchievementChoiceModal
          isOpen={isChoiceModalOpen}
          onClose={() => setIsChoiceModalOpen(false)}
          summary={warehouseSummary}
        />
      </div>
    </main>
  );
}
