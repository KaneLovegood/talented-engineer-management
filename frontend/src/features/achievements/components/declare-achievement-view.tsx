'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { FormSkeleton } from '@/components/ui/skeleton';
import {
  createAchievement,
  createSubmittedAchievement,
  uploadAchievementAttachment,
  uploadAchievementEvidence,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import {
  AchievementGoogleForm,
  type AchievementGoogleFormSubmitData,
} from '@/features/achievements/components/achievement-google-form';
import {
  achievementWarehouseSummaryQueryOptions,
  warehouseQueryKeys,
} from '@/features/achievements/hooks/achievement-warehouse.queries';
import {
  achievementQueryKeys,
  achievementTypesQueryOptions,
  admissionCycleQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import { getCriterionDeclarationBlock } from '@/features/achievements/lib/criterion-declaration-limit';
import type {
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

  // Giữ prefetch tóm tắt kho cá nhân để đồng bộ badge/quota sau khi tạo mới.
  useQuery({
    ...achievementWarehouseSummaryQueryOptions(!isCriterionDeclare && hasReadPermission),
  });

  const cycleQuery = useQuery(admissionCycleQueryOptions(declareCycleId ?? '', isCriterionDeclare));
  const targetCriterion = isCriterionDeclare
    ? (cycleQuery.data?.criteria.find((item) => item.code === criterionCodeParam) ?? null)
    : null;

  const criterionSeed = useMemo<AchievementInput | null>(() => {
    if (targetCriterion?.achievementTypeId) {
      return {
        achievementTypeId: targetCriterion.achievementTypeId,
        attributes: {},
        issuedDate: new Date().toISOString().slice(0, 10),
        issuer: '',
        title: '',
      };
    }
    return null;
  }, [targetCriterion]);

  const [isSaving, setIsSaving] = useState(false);

  const goBack = () => {
    router.push(returnHref);
  };

  async function persistCreatedAchievement(
    input: AchievementInput,
    newFiles: File[],
  ): Promise<StudentAchievement> {
    let created: StudentAchievement;
    if (newFiles.length > 0) {
      const firstAttachment = await uploadAchievementAttachment(newFiles[0]);
      if (firstAttachment.duplicate) {
        notification.warning(
          'Tệp này trùng với minh chứng bạn đã tải trước đó; hệ thống đã dùng lại tệp cũ.',
          { id: 'duplicate-direct-achievement-attachment' },
        );
      }
      created = await createSubmittedAchievement({
        ...input,
        attachmentId: firstAttachment.id,
      });
      for (const extraFile of newFiles.slice(1)) {
        const extra = await uploadAchievementEvidence(created.id, extraFile);
        created = { ...created, evidence: [...(created.evidence ?? []), extra] };
      }
    } else {
      created = await createAchievement(input);
    }
    return created;
  }

  async function handleSubmitData({ input, newFiles }: AchievementGoogleFormSubmitData) {
    setIsSaving(true);
    try {
      if (isCriterionDeclare && declareCycleId && targetCriterion) {
        const declarationBlock = await getCriterionDeclarationBlock(
          declareCycleId,
          targetCriterion.code,
        );
        if (declarationBlock) {
          notification.error(declarationBlock);
          return;
        }
      }

      const created = await persistCreatedAchievement(input, newFiles);

      queryClient.setQueryData<StudentAchievement[]>(
        achievementQueryKeys.mine(),
        (current = []) => [created, ...current.filter((item) => item.id !== created.id)],
      );
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      void queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.summary() });

      if (isCriterionDeclare && declareCycleId && targetCriterion && created?.id) {
        const check = isAchievementBelowFloor(created, targetCriterion);
        if (!check.isBelow) {
          await appendAchievementsToDraftSelections(declareCycleId, targetCriterion.code, [
            created.id,
          ]);
          notification.success('Đã thêm minh chứng vào bản nháp hồ sơ.');
        } else {
          notification.warning(
            `Đã tạo thành tích nhưng điểm (${check.score ?? 'không đạt'}) dưới điểm sàn tối thiểu (${check.floor}) của tiêu chí "${targetCriterion.name}". Hãy chọn thủ công trong hồ sơ nếu phù hợp.`,
          );
        }
      } else {
        notification.success('Đã lưu thành tích mới.');
      }

      goBack();
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tạo thành tích. Vui lòng thử lại.',
        id: 'create-achievement-error',
      });
    } finally {
      setIsSaving(false);
    }
  }

  if (!hasReadPermission || !isStudent || !canCreateAchievement) {
    return <AccessDeniedView />;
  }

  const currentLabel = targetCriterion ? targetCriterion.name : 'Khai báo thành tích';
  const parentLabel = isCriterionDeclare ? 'Hồ sơ xét tuyển' : 'Thành tích cá nhân';
  const backLabel = isCriterionDeclare
    ? 'Quay lại hồ sơ xét tuyển'
    : 'Quay lại danh sách thành tích';

  return (
    <DriveSheetMain
      data-companion-full-view=""
      scrollClassName="bg-drive-bg"
      header={
        <div className="border-line bg-drive-surface border-b">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <BreadcrumbBack
              href={returnHref}
              parentLabel={parentLabel}
              currentLabel={currentLabel}
              backLabel={backLabel}
            />
            <span className="truncate text-sm font-semibold text-slate-800 sm:hidden dark:text-neutral-100">
              {currentLabel}
            </span>
          </div>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-[740px] px-4 py-6 sm:px-6">
        {achievementTypesQuery.isPending ? (
          <FormSkeleton label="Đang tải dữ liệu biểu mẫu..." />
        ) : loadError ? (
          <div
            role="alert"
            className="border-danger-soft bg-danger-soft text-danger rounded-xl border bg-white p-5"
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
        ) : isCriterionDeclare && cycleQuery.isPending ? (
          <FormSkeleton label="Đang tải thông tin tiêu chí..." />
        ) : isCriterionDeclare && !targetCriterion ? (
          <div
            role="alert"
            className="border-danger-soft bg-danger-soft text-danger rounded-xl border bg-white p-5"
          >
            <p className="font-semibold">Không tìm thấy tiêu chí cần nộp minh chứng</p>
            <p className="mt-1 text-sm">
              Tiêu chí này có thể đã thay đổi. Vui lòng quay lại hồ sơ và thử lại.
            </p>
            <Button type="button" variant="outline" onClick={goBack} className="border-danger mt-4">
              Quay lại hồ sơ
            </Button>
          </div>
        ) : (
          <AchievementErrorBoundary>
            <AchievementGoogleForm
              mode="create"
              achievement={null}
              achievementTypes={achievementTypes}
              criterion={targetCriterion}
              initialInput={criterionSeed}
              isSubmittingExternal={isSaving}
              onCancel={goBack}
              onSubmitData={handleSubmitData}
            />
          </AchievementErrorBoundary>
        )}
      </div>
    </DriveSheetMain>
  );
}
