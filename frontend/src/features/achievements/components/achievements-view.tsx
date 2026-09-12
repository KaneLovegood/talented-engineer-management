'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileBadge, PlusCircle, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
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
  const evidenceSaver = useSaveAchievement();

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
    <main className="flex min-h-dvh flex-col bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Title & Declare Button */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
              <FileBadge className="size-7 shrink-0 text-[#002b6b] sm:size-8" />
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
                className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
              >
                <PlusCircle className="mr-1.5 size-4" /> Khai báo thành tích mới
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
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 id="achievement-list-title" className="text-lg font-semibold">
                Danh sách đã khai báo
              </h2>
              <p className="text-[13px] text-[#747782]">{achievements.length} thành tích</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              disabled={isFetching}
              onClick={() => void refetchAll()}
            >
              <RefreshCw aria-hidden="true" className={isFetching ? 'animate-spin' : ''} /> Làm mới
            </Button>
          </div>
          <div className="mb-4 grid gap-3 rounded-xl border border-[#c4c6d2] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-[#434651]">
              TRẠNG THÁI
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm font-normal"
              >
                <option value="ALL">Tất cả</option>
                <option value="PENDING">Chờ duyệt</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="REJECTED">Bị từ chối</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="DRAFT">Bản nháp</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-[#434651]">
              LOẠI THÀNH TÍCH
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm font-normal"
              >
                <option value="ALL">Tất cả</option>
                {achievementTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#434651]">TỪ NGÀY</span>
              <DateInput
                value={issuedFrom}
                onChange={(val) => setIssuedFrom(val)}
                placeholder="dd/mm/yyyy"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-[#434651]">ĐẾN NGÀY</span>
              <DateInput
                value={issuedTo}
                onChange={(val) => setIssuedTo(val)}
                placeholder="dd/mm/yyyy"
              />
            </div>
          </div>
          {isLoading ? (
            <CardGridSkeleton count={3} label="Đang tải thành tích" />
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-[#93000a]"
            >
              <p className="font-semibold">Không thể tải dữ liệu</p>
              <p className="mt-1 text-sm">{loadError}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => void refetchAll()}
                className="mt-4 border-[#93000a]"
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
