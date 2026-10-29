'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileBadge } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { FormSkeleton } from '@/components/ui/skeleton';
import {
  createAchievement,
  createSubmittedAchievement,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import { AchievementForm } from '@/features/achievements/components/achievement-form';
import { achievementWarehouseSummaryQueryOptions } from '@/features/achievements/hooks/achievement-warehouse.queries';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  admissionCycleQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import { getCriterionDeclarationBlock } from '@/features/achievements/lib/criterion-declaration-limit';
import type {
  AchievementAttachment,
  AchievementInput,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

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

  // Khai báo từ luồng nộp hồ sơ: ?criterion=CODE&cycleId=ID&return=HREF.
  const criterionCodeParam = searchParams.get('criterion');
  const declareCycleId = searchParams.get('cycleId');
  const returnHref = searchParams.get('return') || '/dashboard/achievements';
  const isCriterionDeclare = Boolean(criterionCodeParam && declareCycleId);

  const warehouseSummaryQuery = useQuery({
    ...achievementWarehouseSummaryQueryOptions(!isCriterionDeclare && hasReadPermission),
  });
  const warehouseSummary = warehouseSummaryQuery.data ?? null;

  const cycleQuery = useQuery(admissionCycleQueryOptions(declareCycleId ?? '', isCriterionDeclare));
  const targetCriterion = isCriterionDeclare
    ? (cycleQuery.data?.criteria.find((item) => item.code === criterionCodeParam) ?? null)
    : null;

  const [manualSeed] = useState<AchievementInput | null>(null);
  const [manualAttachment] = useState<AchievementAttachment | null>(null);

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
    await appendAchievementsToDraftSelections(declareCycleId, criterionCode, ids);
  };

  const createMutation = useMutation({
    mutationFn: createAchievement,
    onSuccess: (saved) => {
      queryClient.setQueryData<StudentAchievement[]>(
        achievementQueryKeys.mine(),
        (current = []) => [saved, ...current],
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      notification.success('Đã lưu thành tích mới.');
      router.push(returnHref);
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: 'Không thể tạo thành tích. Vui lòng thử lại.',
        id: 'create-achievement-error',
      }),
  });

  const goBack = () => {
    router.push(returnHref);
  };

  async function save(input: AchievementInput, _id?: string) {
    await createMutation.mutateAsync(input);
  }

  /** Lưu kiểu luồng nộp hồ sơ: cho phép thiếu minh chứng, tự check vào đúng tiêu chí rồi quay lại. */
  async function saveForCriterion(
    input: AchievementInput,
    _id?: string,
    evidence?: { attachmentId?: string },
  ) {
    try {
      // Only approved submitted evidence is immutable.
      if (declareCycleId && targetCriterion) {
        const declarationBlock = await getCriterionDeclarationBlock(
          declareCycleId,
          targetCriterion.code,
        );
        if (declarationBlock) {
          notification.error(declarationBlock);
          return;
        }
      }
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

  function handleCancel() {
    goBack();
  }

  if (!hasReadPermission || !isStudent || !canCreateAchievement) {
    return <AccessDeniedView />;
  }

  const isLoadingTypes = achievementTypesQuery.isPending;

  function renderContent() {
    if (isLoadingTypes) {
      return <FormSkeleton label="Đang tải dữ liệu biểu mẫu..." />;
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
        return <FormSkeleton label="Đang tải thông tin tiêu chí..." />;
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
          </AchievementErrorBoundary>
        </div>
      );
    }

    return (
      <div className="mt-6">
        <AchievementErrorBoundary>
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
        </AchievementErrorBoundary>
      </div>
    );
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <PageHeader
          icon={FileBadge}
          title={targetCriterion ? `Khai báo: ${targetCriterion.name}` : 'Khai báo thành tích mới'}
          subtitle={
            targetCriterion?.description ||
            targetCriterion?.condition ||
            'Nhập thông tin theo các thành tích của bạn và kèm theo minh chứng đính kèm.'
          }
          backButton={
            <BackButton
              fallbackUrl={returnHref}
              title={
                isCriterionDeclare ? 'Quay lại hồ sơ xét tuyển' : 'Quay lại danh sách thành tích'
              }
            />
          }
        />

        {renderContent()}
      </div>
    </main>
  );
}
