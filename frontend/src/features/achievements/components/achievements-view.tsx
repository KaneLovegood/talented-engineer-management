'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Award,
  Calendar,
  ChevronDown,
  FileBadge,
  Filter,
  Plus,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DateInput, isoToDisplay } from '@/components/ui/date-input';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  deleteAchievement,
  updateAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AchievementsList } from '@/features/achievements/components/achievements-list';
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
import { cn } from '@/lib/utils';

const statusDisplayNames: Record<string, string> = {
  ALL: 'Tất cả',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  DRAFT: 'Bản nháp',
};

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
  const [editing, setEditing] = useState<StudentAchievement | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [issuedFrom, setIssuedFrom] = useState('');
  const [issuedTo, setIssuedTo] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const evidenceSaver = useSaveAchievement();

  const activeFiltersCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (issuedFrom || issuedTo ? 1 : 0);

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AchievementInput }) =>
      updateAchievement(id, input),
    onSuccess: (saved) => {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      setEditing(null);
      notification.success('Đã cập nhật thành tích.');
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể cập nhật thành tích. Vui lòng thử lại.',
        id: 'update-achievement-error',
      }),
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
  const filteredAchievements = useMemo(
    () =>
      achievements.filter((achievement) => {
        const issuedDate = achievement.issuedDate.slice(0, 10);
        return (
          (statusFilter === 'ALL' || achievement.status === statusFilter) &&
          (typeFilter === 'ALL' || achievement.achievementType.id === typeFilter) &&
          (!issuedFrom || issuedDate >= issuedFrom) &&
          (!issuedTo || issuedDate <= issuedTo)
        );
      }),
    [achievements, issuedFrom, issuedTo, statusFilter, typeFilter],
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
    await Promise.all([achievementTypesQuery.refetch(), achievementsQuery.refetch()]);
  }

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Title & Declare Button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-accent flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
              <FileBadge className="text-accent size-7 shrink-0 sm:size-8" />
              <span>Quản lý thành tích cá nhân</span>
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Xem, chỉnh sửa, xóa và theo dõi trạng thái phê duyệt của các thành tích học thuật bạn
              đã gửi lên.
            </p>
          </div>
          {canCreateAchievement ? (
            <Link href="/dashboard/achievements/declare">
              <Button
                type="button"
                title="Khai báo thành tích mới"
                aria-label="Khai báo thành tích mới"
                className="bg-accent hover:bg-accent-strong grid size-10 place-items-center rounded-xl p-0 text-white shadow-xs transition-all"
              >
                <Plus className="size-5" />
              </Button>
            </Link>
          ) : null}
        </div>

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
          {/* Header row: Title & Actions */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="achievement-list-title" className="text-lg font-bold text-slate-900">
                Danh sách đã khai báo
              </h2>
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                {filteredAchievements.length === achievements.length
                  ? `${achievements.length} thành tích`
                  : `${filteredAchievements.length} / ${achievements.length} thành tích`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsFilterOpen((prev) => !prev)}
                className={cn(
                  'h-9 gap-1.5 rounded-[9px] border-[#E4E8EF] text-xs font-semibold shadow-xs transition-colors',
                  isFilterOpen || activeFiltersCount > 0
                    ? 'border-blue-500/40 bg-blue-50 text-blue-600 hover:bg-blue-100/60'
                    : 'bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                <Filter className="size-3.5" />
                <span>Bộ lọc</span>
                {activeFiltersCount > 0 && (
                  <span className="flex size-4.5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
                    {activeFiltersCount}
                  </span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isFetching}
                onClick={() => void refetchAll()}
                className="h-9 gap-1.5 rounded-[9px] border-[#E4E8EF] bg-white text-xs font-semibold text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn('size-3.5', isFetching && 'animate-spin text-blue-600')}
                />
                <span>Làm mới</span>
              </Button>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeFiltersCount > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Đang lọc theo:</span>
              {statusFilter !== 'ALL' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  <span>Trạng thái:</span>
                  <strong className="font-semibold text-blue-900">
                    {statusDisplayNames[statusFilter] || statusFilter}
                  </strong>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                    title="Bỏ lọc trạng thái"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              )}
              {typeFilter !== 'ALL' && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  <span>Loại:</span>
                  <strong className="font-semibold text-blue-900">
                    {achievementTypes.find((t) => t.id === typeFilter)?.name || typeFilter}
                  </strong>
                  <button
                    type="button"
                    onClick={() => setTypeFilter('ALL')}
                    className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                    title="Bỏ lọc loại thành tích"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              )}
              {(issuedFrom || issuedTo) && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                  <span>Thời gian:</span>
                  <strong className="font-semibold text-blue-900">
                    {issuedFrom ? isoToDisplay(issuedFrom) : '...'} —{' '}
                    {issuedTo ? isoToDisplay(issuedTo) : '...'}
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      setIssuedFrom('');
                      setIssuedTo('');
                    }}
                    className="ml-0.5 grid size-3.5 place-items-center rounded-full text-blue-600 hover:bg-blue-200"
                    title="Bỏ lọc thời gian"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setTypeFilter('ALL');
                  setIssuedFrom('');
                  setIssuedTo('');
                }}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline"
              >
                Xóa tất cả bộ lọc
              </button>
            </div>
          )}

          {/* Collapsible Modern Filter Panel */}
          {isFilterOpen && (
            <div className="animate-in fade-in mb-4 rounded-[14px] border border-[#E4E8EF] bg-white p-3.5 shadow-xs duration-150 sm:p-4">
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {/* 1. Trạng thái */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Activity className="size-3.5 text-slate-400" />
                    <span>Trạng thái</span>
                  </label>
                  <div className="relative">
                    <select
                      value={statusFilter}
                      onChange={(event) => setStatusFilter(event.target.value)}
                      className="h-10 w-full cursor-pointer appearance-none rounded-[9px] border border-[#E4E8EF] bg-[#F6F8FB] pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                    >
                      <option value="ALL">Tất cả trạng thái</option>
                      <option value="PENDING">Chờ duyệt</option>
                      <option value="APPROVED">Đã duyệt</option>
                      <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                      <option value="REJECTED">Bị từ chối</option>
                      <option value="DRAFT">Bản nháp</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>

                {/* 2. Loại thành tích */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Award className="size-3.5 text-slate-400" />
                    <span>Loại thành tích</span>
                  </label>
                  <div className="relative">
                    <select
                      value={typeFilter}
                      onChange={(event) => setTypeFilter(event.target.value)}
                      className="h-10 w-full cursor-pointer appearance-none truncate rounded-[9px] border border-[#E4E8EF] bg-[#F6F8FB] pr-8 pl-3 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:text-sm"
                    >
                      <option value="ALL">Tất cả loại thành tích</option>
                      {achievementTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>

                {/* 3. Từ ngày */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Calendar className="size-3.5 text-slate-400" />
                    <span>Từ ngày</span>
                  </label>
                  <DateInput
                    value={issuedFrom}
                    onChange={(val) => setIssuedFrom(val)}
                    placeholder="dd/mm/yyyy"
                    className="!h-10 !rounded-[9px] !border-[#E4E8EF] !bg-[#F6F8FB] !pl-3 text-xs font-medium !text-slate-700 hover:!border-slate-300 focus:!border-blue-500 focus:!bg-white focus:!ring-2 focus:!ring-blue-500/20 sm:text-sm"
                  />
                </div>

                {/* 4. Đến ngày */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Calendar className="size-3.5 text-slate-400" />
                    <span>Đến ngày</span>
                  </label>
                  <DateInput
                    value={issuedTo}
                    onChange={(val) => setIssuedTo(val)}
                    placeholder="dd/mm/yyyy"
                    className="!h-10 !rounded-[9px] !border-[#E4E8EF] !bg-[#F6F8FB] !pl-3 text-xs font-medium !text-slate-700 hover:!border-slate-300 focus:!border-blue-500 focus:!bg-white focus:!ring-2 focus:!ring-blue-500/20 sm:text-sm"
                  />
                </div>
              </div>

              {/* Reset button inside panel if active */}
              {activeFiltersCount > 0 && (
                <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Đang áp dụng{' '}
                    <strong className="font-semibold text-slate-700">{activeFiltersCount}</strong>{' '}
                    bộ lọc
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setStatusFilter('ALL');
                      setTypeFilter('ALL');
                      setIssuedFrom('');
                      setIssuedTo('');
                    }}
                    className="h-8 gap-1.5 rounded-[7px] text-xs font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Đặt lại bộ lọc</span>
                  </Button>
                </div>
              )}
            </div>
          )}
          {isLoading ? (
            <CardGridSkeleton count={3} label="Đang tải thành tích" />
          ) : loadError ? (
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
      </div>
    </main>
  );
}
