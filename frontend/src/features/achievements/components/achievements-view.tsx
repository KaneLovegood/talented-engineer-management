'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, FilePenLine, RefreshCw, Shield, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApplicationSkeleton, CardGridSkeleton } from '@/components/ui/skeleton';
import {
  createSubmittedAchievement,
  deleteAchievement,
  updateAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AchievementsList } from '@/features/achievements/components/achievements-list';
import { AiAchievementIntakePanel } from '@/features/achievements/components/ai-achievement-intake-panel';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  myAchievementsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useSaveAchievement } from '@/features/achievements/hooks/use-save-achievement';
import type {
  AchievementAttachment,
  AchievementInput,
  AiAchievementBatchItem,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useViewportActivation } from '@/hooks/use-viewport-activation';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

type IntakeMode = 'MANUAL' | 'AI' | null;

export function AchievementsView() {
  const { user, isSystemAdmin, canRead, canCreate, canUpdate, canDelete, canApprove } = useRbac();
  const queryClient = useQueryClient();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  const hasReadPermission = canRead('ACHIEVEMENT');
  const canCreateAchievement = canCreate('ACHIEVEMENT');
  const canUpdateAchievement = canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = canDelete('ACHIEVEMENT');
  const canApproveAchievement = canApprove('ACHIEVEMENT');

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
  const [intakeMode, setIntakeMode] = useState<IntakeMode>(null);
  const [manualSeed, setManualSeed] = useState<AchievementInput | null>(null);
  const [manualAttachment, setManualAttachment] = useState<AchievementAttachment | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [issuedFrom, setIssuedFrom] = useState('');
  const [issuedTo, setIssuedTo] = useState('');
  const applicationSection = useViewportActivation<HTMLDivElement>();
  const evidenceSaver = useSaveAchievement();

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AchievementInput }) =>
      updateAchievement(id, input),
    onSuccess: (saved) => {
      queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) =>
        current.map((item) => (item.id === saved.id ? saved : item)),
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      closeIntake();
      notification.success('Đã cập nhật thành tích.');
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể cập nhật thành tích. Vui lòng thử lại.',
        id: 'update-achievement-error',
      }),
  });

  const directSubmissionMutation = useMutation({
    mutationFn: async ({
      evidence,
      input,
    }: {
      evidence?: { attachmentId?: string };
      input: AchievementInput;
    }) => {
      const attachmentId = evidence?.attachmentId ?? null;
      if (!attachmentId) throw new Error('ATTACHMENT_REQUIRED');
      return createSubmittedAchievement({ ...input, attachmentId });
    },
    onSuccess: (created) => {
      addAchievements([created]);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      closeIntake();
      notification.success('Đã nộp thành tích để xét duyệt.');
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

  function addAchievements(created: StudentAchievement[]) {
    queryClient.setQueryData<StudentAchievement[]>(achievementQueryKeys.mine(), (current = []) => {
      const createdIds = new Set(created.map((item) => item.id));
      return [...created, ...current.filter((item) => !createdIds.has(item.id))];
    });
  }

  function closeIntake() {
    setEditing(null);
    setIntakeMode(null);
    setManualSeed(null);
    setManualAttachment(null);
  }

  async function save(input: AchievementInput, id?: string, evidence?: { attachmentId?: string }) {
    if (id) {
      await updateMutation.mutateAsync({ id, input });
      return;
    }
    await directSubmissionMutation.mutateAsync({ evidence, input });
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
    if (failed?.status === 'rejected') throw failed.reason;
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

  function useManualFallback(item: AiAchievementBatchItem, draft: AchievementInput) {
    setEditing(null);
    setManualSeed(draft);
    setManualAttachment(item.file);
    setIntakeMode('MANUAL');
    window.setTimeout(() =>
      document.getElementById('achievement-intake-panel')?.scrollIntoView({ behavior: 'smooth' }),
    );
  }

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
              HỒ SƠ SINH VIÊN
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
              Thành tích và minh chứng
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#434651]">
              Khai báo thủ công hoặc dùng AI đọc minh chứng, sau đó kiểm tra trước khi nộp xét
              duyệt.
            </p>
          </div>
          {canCreateAchievement ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                disabled={achievementTypes.length === 0}
                onClick={() => {
                  setEditing(null);
                  setManualSeed(null);
                  setManualAttachment(null);
                  setIntakeMode('MANUAL');
                }}
                className="h-10 border-[#002b6b] px-4 text-[#002b6b]"
              >
                <FilePenLine aria-hidden="true" /> Khai báo thủ công
              </Button>
              <Button
                type="button"
                disabled={achievementTypes.length === 0}
                onClick={() => {
                  setEditing(null);
                  setIntakeMode('AI');
                }}
                className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
              >
                <Sparkles aria-hidden="true" /> AI hỗ trợ từ minh chứng
              </Button>
            </div>
          ) : null}
        </div>

        <section aria-label="Quy trình nộp thành tích" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            ['01', 'Chọn cách khai báo', 'Nhập thủ công hoặc tải nhiều tệp để AI hỗ trợ.'],
            [
              '02',
              'Kiểm tra dữ liệu',
              'Đối chiếu metadata với tệp minh chứng và chỉnh sửa nếu cần.',
            ],
            ['03', 'Nộp xét duyệt', 'Xác nhận để tạo thành tích ở trạng thái chờ duyệt.'],
          ].map(([number, title, description]) => (
            <div key={number} className="rounded-xl border border-[#c4c6d2] bg-[#f2f4f7] p-4">
              <span className="text-[12px] font-bold text-[#395ca5]">BƯỚC {number}</span>
              <p className="mt-1 font-semibold">{title}</p>
              <p className="mt-1 text-[13px] text-[#434651]">{description}</p>
            </div>
          ))}
        </section>

        <div ref={applicationSection.targetRef} className="mt-6">
          {applicationSection.isActivated ? (
            <StudentApplicationStepper
              achievements={achievements}
              onApplicationChanged={() =>
                queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() })
              }
            />
          ) : (
            <ApplicationSkeleton />
          )}
        </div>

        {intakeMode && (
          <div id="achievement-intake-panel" className="mt-6 scroll-mt-24">
            <AchievementErrorBoundary>
              {intakeMode === 'MANUAL' ? (
                <AchievementForm
                  key={editing?.id ?? manualAttachment?.id ?? 'manual-new'}
                  achievement={editing}
                  achievementTypes={achievementTypes}
                  directSubmission={!editing}
                  initialAttachment={manualAttachment}
                  initialInput={manualSeed}
                  onCancel={closeIntake}
                  onSave={save}
                  onUploadAttachment={(file, onProgress) =>
                    uploadAchievementAttachment(file, { onProgress })
                  }
                />
              ) : (
                <AiAchievementIntakePanel
                  achievementTypes={achievementTypes}
                  onAchievementsCreated={addAchievements}
                  onClose={closeIntake}
                  onManualFallback={useManualFallback}
                />
              )}
            </AchievementErrorBoundary>
          </div>
        )}

        <section aria-labelledby="achievement-list-title" className="mt-8">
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
            <label className="text-xs font-semibold text-[#434651]">
              TỪ NGÀY
              <input
                type="date"
                value={issuedFrom}
                onChange={(event) => setIssuedFrom(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-semibold text-[#434651]">
              ĐẾN NGÀY
              <input
                type="date"
                value={issuedTo}
                onChange={(event) => setIssuedTo(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm font-normal"
              />
            </label>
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
                setManualSeed(null);
                setManualAttachment(null);
                setIntakeMode('MANUAL');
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
