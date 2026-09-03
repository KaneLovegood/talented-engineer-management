'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FilePenLine, Sparkles } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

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

type IntakeMode = 'MANUAL' | 'AI' | null;

export function DeclareAchievementView() {
  const { user, isSystemAdmin, canRead, canCreate } = useRbac();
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

  console.log('achievementTypesQuery state:', {
    isPending: achievementTypesQuery.isPending,
    error: achievementTypesQuery.error,
    data: achievementTypesQuery.data,
    isStudent,
    hasReadPermission,
  });

  const loadError = achievementTypesQuery.error
    ? getApiErrorMessage(achievementTypesQuery.error, {
        fallback: 'Không thể tải cấu hình loại thành tích.',
      })
    : null;

  const [intakeMode, setIntakeMode] = useState<IntakeMode>(null);
  const [manualSeed, setManualSeed] = useState<AchievementInput | null>(null);
  const [manualAttachment, setManualAttachment] = useState<AchievementAttachment | null>(null);

  // Initialize mode from URL params if present
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'manual') {
      setIntakeMode('MANUAL');
    } else if (mode === 'ai') {
      setIntakeMode('AI');
    }
  }, [searchParams]);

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
    setIntakeMode('MANUAL');
  }

  function handleCancel() {
    if (searchParams.get('mode')) {
      // If we entered directly via query param, go back to achievements list
      router.push('/dashboard/achievements');
    } else {
      // Otherwise, return to selector cards
      setIntakeMode(null);
      setManualSeed(null);
      setManualAttachment(null);
    }
  }

  if (!hasReadPermission || !isStudent || !canCreateAchievement) {
    return <AccessDeniedView />;
  }

  const isLoadingTypes = achievementTypesQuery.isPending;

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

        {/* Page Titles */}
        <div className="mb-6">
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
            HỒ SƠ SINH VIÊN
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
            Khai báo thành tích mới
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#434651]">
            Chọn phương thức khai báo thông tin thành tích để bắt đầu gửi minh chứng lên hệ thống.
          </p>
        </div>

        {isLoadingTypes ? (
          <CardGridSkeleton count={2} label="Đang tải dữ liệu" />
        ) : loadError ? (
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
        ) : intakeMode === null ? (
          /* Select Mode Cards (Premium layout) */
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {/* Card 1: Manual Input */}
            <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#395ca5]/30 hover:shadow-md">
              <div className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#e9efff] text-[#002b6b] transition-colors duration-200 group-hover:bg-[#002b6b] group-hover:text-white">
                  <FilePenLine className="size-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Khai báo thủ công</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#434651]">
                    Tự tay nhập các thông tin thuộc tính của thành tích (tên bài báo, cấp chứng chỉ,
                    điểm số,...) và tải lên tệp minh chứng đi kèm.
                  </p>
                </div>
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  disabled={achievementTypes.length === 0}
                  onClick={() => setIntakeMode('MANUAL')}
                  className="h-10 w-full border border-[#002b6b] bg-white font-semibold text-[#002b6b] hover:bg-slate-50"
                >
                  Bắt đầu nhập thủ công
                </Button>
              </div>
            </div>

            {/* Card 2: AI Intake */}
            <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#395ca5]/20 bg-gradient-to-br from-white to-[#f5f8ff] p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#002b6b]/40 hover:shadow-md">
              <div className="space-y-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-[#e9efff] text-[#002b6b] transition-colors duration-200 group-hover:bg-[#002b6b] group-hover:text-white">
                  <Sparkles className="size-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">AI hỗ trợ từ minh chứng</h3>
                    <span className="rounded-md bg-[#002b6b] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                      Khuyên dùng ✨
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#434651]">
                    Tải trực tiếp các ảnh chụp hoặc tệp PDF minh chứng lên. AI sẽ tự động đọc, nhận
                    diện loại thành tích và trích xuất điền nháp toàn bộ thông tin cho bạn xác nhận
                    lại.
                  </p>
                </div>
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4">
                <Button
                  type="button"
                  disabled={achievementTypes.length === 0}
                  onClick={() => setIntakeMode('AI')}
                  className="h-10 w-full bg-[#002b6b] font-semibold text-white hover:bg-[#1a428a]"
                >
                  Sử dụng AI hỗ trợ
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* Intake mode panels */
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
        )}
      </div>
    </main>
  );
}
