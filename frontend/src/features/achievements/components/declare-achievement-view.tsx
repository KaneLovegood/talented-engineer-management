'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FilePenLine, Sparkles } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  createAchievement,
  createSubmittedAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { AiAchievementIntakePanel } from '@/features/achievements/components/ai-achievement-intake-panel';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  admissionCycleQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import type {
  AchievementAttachment,
  AchievementInput,
  AiAchievementBatchItem,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { pushPendingCriterionSelection } from '@/features/scoring/utils/criterion-preview';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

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

  // Khai báo từ luồng nộp hồ sơ: ?criterion=CODE&cycleId=ID&return=HREF.
  // Trang render đúng form câu hỏi của tiêu chí (như GV đã review) rồi quay lại.
  const criterionCodeParam = searchParams.get('criterion');
  const declareCycleId = searchParams.get('cycleId');
  const returnHref = searchParams.get('return') || '/dashboard/achievements';
  const isCriterionDeclare = Boolean(criterionCodeParam && declareCycleId);

  const cycleQuery = useQuery(admissionCycleQueryOptions(declareCycleId ?? '', isCriterionDeclare));
  const targetCriterion = isCriterionDeclare
    ? (cycleQuery.data?.criteria.find((item) => item.code === criterionCodeParam) ?? null)
    : null;

  const [manualSeed, setManualSeed] = useState<AchievementInput | null>(null);
  const [manualAttachment, setManualAttachment] = useState<AchievementAttachment | null>(null);

  // Gợi ý sẵn loại thành tích của tiêu chí để sinh viên vào thẳng form câu hỏi.
  const criterionSeed = useMemo<AchievementInput | null>(() => {
    if (manualSeed) {
      return manualSeed;
    }
    if (targetCriterion?.achievementTypeId) {
      return {
        achievementTypeId: targetCriterion.achievementTypeId,
        issuedDate: new Date().toISOString().slice(0, 10),
        issuer: '',
        title: '',
        attributes: {},
      };
    }
    return null;
  }, [manualSeed, targetCriterion]);

  /** Tự động check thành tích vừa tạo vào đúng tiêu chí của bản nháp (giữ UX như form inline cũ). */
  const appendToDraftSelections = async (criterionCode: string, ids: string[]) => {
    if (!declareCycleId) {
      return;
    }
    // Ghi marker trước để trang hồ sơ tự check ngay cả khi nháp server chưa
    // kịp đồng bộ (cache cũ) hoặc sinh viên chưa có hồ sơ nháp nào.
    pushPendingCriterionSelection({
      achievementIds: ids,
      createdAt: Date.now(),
      criterionCode,
      cycleId: declareCycleId,
    });
    const result = await appendAchievementsToDraftSelections(declareCycleId, criterionCode, ids);
    if (result === 'appended') {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(declareCycleId),
        }),
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() }),
      ]);
    }
  };

  const goBack = () => {
    router.push(returnHref);
  };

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
      router.push(returnHref);
    },
  });

  async function save(input: AchievementInput, id?: string, evidence?: { attachmentId?: string }) {
    await directSubmissionMutation.mutateAsync({ evidence, input });
  }

  /** Lưu kiểu luồng nộp hồ sơ: cho phép thiếu minh chứng, tự check vào đúng tiêu chí rồi quay lại. */
  async function saveForCriterion(
    input: AchievementInput,
    _id?: string,
    evidence?: { attachmentId?: string },
  ) {
    try {
      let created: StudentAchievement;
      if (evidence?.attachmentId) {
        created = await createSubmittedAchievement({
          ...input,
          attachmentId: evidence.attachmentId,
        });
      } else {
        created = await createAchievement(input);
      }
      if (created?.id && targetCriterion) {
        const check = isAchievementBelowFloor(created, targetCriterion);
        if (!check.isBelow) {
          await appendToDraftSelections(targetCriterion.code, [created.id]);
          notification.success('Đã khai báo thành tích và tự động chọn vào hồ sơ!');
        } else {
          notification.warning(
            `Đã tạo thành tích nhưng điểm (${check.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${check.floor}) của tiêu chí "${targetCriterion.name}". Hãy chọn thủ công trong hồ sơ nếu phù hợp.`,
          );
        }
      }
      goBack();
    } catch (error) {
      notifyApiError(error, { fallback: 'Không thể tạo thành tích. Vui lòng thử lại.' });
      throw error;
    }
  }

  async function handleAiCreatedForCriterion(newAchievements: StudentAchievement[]) {
    if (targetCriterion && newAchievements?.length) {
      await appendToDraftSelections(
        targetCriterion.code,
        newAchievements.map((item) => item.id),
      );
      notification.success('Đã nộp thành tích qua AI và tự động chọn vào hồ sơ!');
    }
    goBack();
  }

  function useManualFallback(item: AiAchievementBatchItem, draft: AchievementInput) {
    setManualSeed(draft);
    setManualAttachment(item.file);
    setSelectedMode('MANUAL');
  }

  function handleCancel() {
    goBack();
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
          className="border-danger-soft bg-danger-soft text-danger mt-6 rounded-xl border p-5"
        >
          <p className="font-semibold">Không thể tải cấu hình loại thành tích</p>
          <p className="mt-1 text-sm">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void achievementTypesQuery.refetch()}
            className="border-danger mt-4"
          >
            Thử lại
          </Button>
        </div>
      );
    }

    if (isCriterionDeclare) {
      if (cycleQuery.isPending) {
        return <CardGridSkeleton count={2} label="Đang tải thông tin tiêu chí" />;
      }
      if (!targetCriterion) {
        return (
          <div
            role="alert"
            className="border-danger-soft bg-danger-soft text-danger mt-6 rounded-xl border p-5"
          >
            <p className="font-semibold">Không tìm thấy tiêu chí cần khai báo</p>
            <p className="mt-1 text-sm">
              Tiêu chí này có thể đã thay đổi. Vui lòng quay lại hồ sơ và thử lại.
            </p>
            <Button type="button" variant="outline" onClick={goBack} className="border-danger mt-4">
              Quay lại hồ sơ
            </Button>
          </div>
        );
      }
      return (
        <div className="mt-6">
          <AchievementErrorBoundary>
            {intakeMode === 'MANUAL' ? (
              <AchievementForm
                key={`${targetCriterion.code}-${manualAttachment?.id ?? 'manual-new'}`}
                achievement={null}
                achievementTypes={achievementTypes}
                criterion={targetCriterion}
                directSubmission={true}
                initialAttachment={manualAttachment}
                initialInput={criterionSeed ?? undefined}
                onCancel={goBack}
                onSave={saveForCriterion}
                onUploadAttachment={(file, onProgress) =>
                  uploadAchievementAttachment(file, { onProgress })
                }
              />
            ) : (
              <AiAchievementIntakePanel
                achievementTypes={achievementTypes}
                onAchievementsCreated={(created) => void handleAiCreatedForCriterion(created)}
                onClose={goBack}
                onManualFallback={useManualFallback}
              />
            )}
          </AchievementErrorBoundary>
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
    <main className="bg-bg text-fg min-h-dvh pt-24 pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Header Navigation */}
        <div className="mb-6 flex items-center justify-between">
          <BackButton
            fallbackUrl={returnHref}
            title={
              isCriterionDeclare ? 'Quay lại hồ sơ xét tuyển' : 'Quay lại danh sách thành tích'
            }
          />
        </div>

        {/* Page Titles & Mode Switch */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
              {targetCriterion ? `Khai báo: ${targetCriterion.name}` : 'Khai báo thành tích mới'}
            </h1>
            <p className="text-fg-muted mt-1 max-w-2xl text-sm">
              {targetCriterion?.description ||
                targetCriterion?.condition ||
                (intakeMode === 'AI'
                  ? 'Tải lên tài liệu minh chứng để AI tự động trích xuất và điền nháp thông tin thành tích.'
                  : 'Nhập thông tin theo các thành tích của bạn và kèm theo minh chứng đính kèm.')}
            </p>
          </div>

          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedMode('MANUAL')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                intakeMode === 'MANUAL'
                  ? 'bg-accent text-white shadow-xs'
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
                  ? 'bg-accent text-white shadow-xs'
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
