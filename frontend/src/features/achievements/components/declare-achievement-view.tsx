'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FilePenLine, Sparkles } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  createSubmittedAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AiAchievementIntakePanel } from '@/features/achievements/components/ai-achievement-intake-panel';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  AchievementAttachment,
  AchievementInput,
  AiAchievementBatchItem,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

type IntakeMode = 'MANUAL' | 'AI';

export function DeclareAchievementView() {
  const { user, canRead, canCreate } = useRbac();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const hasReadPermission = canRead('ACHIEVEMENT');
  const canCreateAchievement = canCreate('ACHIEVEMENT');

  const achievementTypesQuery = useQuery({
    ...achievementTypesQueryOptions(hasReadPermission),
  });
  const achievementTypes = achievementTypesQuery.data ?? [];

  const loadError = achievementTypesQuery.error
    ? getApiErrorMessage(achievementTypesQuery.error, {
        fallback: 'Không thể tải cấu hình loại thành tích.',
      })
    : null;

  const modeParam = searchParams.get('mode');
  const [selectedMode, setSelectedMode] = useState<IntakeMode | null>(null);
  const intakeMode: IntakeMode = selectedMode ?? (modeParam === 'ai' ? 'AI' : 'MANUAL');

  const [manualSeed, setManualSeed] = useState<AchievementInput | null>(null);
  const [manualAttachment, setManualAttachment] = useState<AchievementAttachment | null>(null);

  const directSubmissionMutation = useMutation({
    mutationFn: async ({
      evidence,
      input,
    }: {
      evidence?: { attachmentId?: string };
      input: AchievementInput;
    }) => {
      const attachmentId = evidence?.attachmentId ?? null;
      if (!attachmentId) {
        throw new Error('ATTACHMENT_REQUIRED');
      }
      return createSubmittedAchievement({ ...input, attachmentId });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      notification.success('Đã nộp thành tích để xét duyệt.');
      router.push('/dashboard/achievements');
    },
  });

  async function save(input: AchievementInput, id?: string, evidence?: { attachmentId?: string }) {
    await directSubmissionMutation.mutateAsync({ evidence, input });
  }

  function useManualFallback(item: AiAchievementBatchItem, draft: AchievementInput) {
    setManualSeed(draft);
    setManualAttachment(item.file);
    setSelectedMode('MANUAL');
  }

  function handleCancel() {
    router.push('/dashboard/achievements');
  }

  if (!hasReadPermission || !isStudent || !canCreateAchievement) {
    return <AccessDeniedView />;
  }

  const isLoadingTypes = achievementTypesQuery.isPending;

  function renderContent() {
    if (isLoadingTypes) {
      return <CardGridSkeleton count={2} label="Đang tải dữ liệu" />;
    }

    if (loadError) {
      return (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-[#93000a]"
        >
          <p className="font-semibold">Không thể tải cấu hình loại thành tích</p>
          <p className="mt-1 text-sm">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void achievementTypesQuery.refetch()}
            className="mt-4 border-[#93000a]"
          >
            Thử lại
          </Button>
        </div>
      );
    }

    return (
      <div className="mt-6">
        <AchievementErrorBoundary>
          {intakeMode === 'MANUAL' ? (
            <AchievementForm
              key={manualAttachment?.id ?? 'manual-new'}
              achievement={null}
              achievementTypes={achievementTypes}
              directSubmission={true}
              initialAttachment={manualAttachment}
              initialInput={manualSeed}
              onCancel={handleCancel}
              onSave={save}
              onUploadAttachment={(file, onProgress) =>
                uploadAchievementAttachment(file, { onProgress })
              }
            />
          ) : (
            <AiAchievementIntakePanel
              achievementTypes={achievementTypes}
              onAchievementsCreated={() => {
                void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
                notification.success('Đã nộp các thành tích thành công.');
                router.push('/dashboard/achievements');
              }}
              onClose={handleCancel}
              onManualFallback={useManualFallback}
            />
          )}
        </AchievementErrorBoundary>
      </div>
    );
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Header Navigation */}
        <div className="mb-6 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={() => router.push('/dashboard/achievements')}
            className="text-slate-650 flex items-center gap-1.5 text-sm hover:text-[#002b6b]"
          >
            <ArrowLeft className="size-4" /> Quay lại danh sách thành tích
          </Button>
        </div>

        {/* Page Titles & Mode Switch */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
              Khai báo thành tích mới
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#434651]">
              {intakeMode === 'AI'
                ? 'Tải lên tài liệu minh chứng để AI tự động trích xuất và điền nháp thông tin thành tích.'
                : 'Nhập thông tin theo các thành tích của bạn và kèm theo minh chứng đính kèm.'}
            </p>
          </div>

          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedMode('MANUAL')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                intakeMode === 'MANUAL'
                  ? 'bg-[#002b6b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FilePenLine className="size-3.5" /> Khai báo thủ công
            </button>
            <button
              type="button"
              onClick={() => setSelectedMode('AI')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                intakeMode === 'AI'
                  ? 'bg-[#002b6b] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="size-3.5 text-amber-500" /> AI hỗ trợ ✨
            </button>
          </div>
        </div>

        {renderContent()}
      </div>
    </main>
  );
}
