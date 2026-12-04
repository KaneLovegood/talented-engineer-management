'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { FormSkeleton } from '@/components/ui/skeleton';
import {
  deleteAchievementEvidence,
  updateAchievement,
  uploadAchievementEvidence,
} from '@/features/achievements/api/achievements.api';
import { AchievementErrorBoundary } from '@/features/achievements/components/achievement-error-boundary';
import {
  AchievementGoogleForm,
  type AchievementGoogleFormSubmitData,
} from '@/features/achievements/components/achievement-google-form';
import { warehouseQueryKeys } from '@/features/achievements/hooks/achievement-warehouse.queries';
import {
  achievementByIdQueryOptions,
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

export function EditAchievementView() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead, canUpdate } = useRbac();

  const achievementId = String(params?.achievementId ?? '');
  const returnHref = searchParams.get('return') || '/dashboard/achievements';
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const hasReadPermission = canRead('ACHIEVEMENT');
  const canUpdateAchievement = isSystemAdmin || canUpdate('ACHIEVEMENT');

  const detailQuery = useQuery(
    achievementByIdQueryOptions(achievementId, hasReadPermission && isStudent),
  );
  const achievementTypesQuery = useQuery({
    ...achievementTypesQueryOptions(hasReadPermission && isStudent),
  });

  const achievement = detailQuery.data ?? null;
  const achievementTypes = achievementTypesQuery.data ?? [];
  const [isSaving, setIsSaving] = useState(false);

  if (!hasReadPermission || !isStudent || !canUpdateAchievement) {
    return <AccessDeniedView />;
  }

  const isLoading = detailQuery.isPending || achievementTypesQuery.isPending;
  const loadErrorValue = detailQuery.error ?? achievementTypesQuery.error;
  const loadError = loadErrorValue
    ? getApiErrorMessage(loadErrorValue, {
        fallback: 'Không thể tải thông tin thành tích để chỉnh sửa.',
      })
    : null;

  async function handleSubmitData({
    input,
    newFiles,
    removedEvidence,
  }: AchievementGoogleFormSubmitData) {
    if (!achievementId) {
      return;
    }
    setIsSaving(true);
    try {
      await updateAchievement(achievementId, input);

      // Tải tệp mới lên trước rồi mới xóa tệp cũ để tránh mất minh chứng nếu upload thất bại.
      for (const file of newFiles) {
        await uploadAchievementEvidence(achievementId, file);
      }

      for (const evidence of removedEvidence) {
        await deleteAchievementEvidence(evidence.fileId);
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() }),
        queryClient.invalidateQueries({ queryKey: ['achievements', 'by-id', achievementId] }),
        queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.summary() }),
      ]);

      notification.success('Đã cập nhật thành tích.');
      router.push(returnHref);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể cập nhật thành tích. Vui lòng thử lại.',
        id: 'update-achievement-error',
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <DriveSheetMain
      data-companion-full-view=""
      scrollClassName="bg-drive-bg"
      header={
        <div className="border-line bg-drive-surface border-b">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <BreadcrumbBack
              href={returnHref}
              parentLabel="Thành tích cá nhân"
              currentLabel="Chỉnh sửa thành tích"
              backLabel="Quay lại"
            />
            <span className="truncate text-sm font-semibold text-slate-800 sm:hidden dark:text-neutral-100">
              Chỉnh sửa thành tích
            </span>
          </div>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-[740px] px-4 py-6 sm:px-6">
        {isLoading ? (
          <FormSkeleton label="Đang tải biểu mẫu chỉnh sửa..." />
        ) : loadError || !achievement ? (
          <div
            role="alert"
            className="border-danger-soft bg-danger-soft text-danger rounded-xl border bg-white p-5"
          >
            <p className="font-semibold">Không thể tải thành tích để chỉnh sửa</p>
            <p className="mt-1 text-sm">
              {loadError || 'Thành tích không tồn tại hoặc bạn không có quyền truy cập.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void detailQuery.refetch();
                  void achievementTypesQuery.refetch();
                }}
                className="border-danger"
              >
                Thử lại
              </Button>
              <Button type="button" variant="outline" onClick={() => router.push(returnHref)}>
                Quay lại
              </Button>
            </div>
          </div>
        ) : (
          <AchievementErrorBoundary>
            <AchievementGoogleForm
              mode="edit"
              achievement={achievement}
              achievementTypes={achievementTypes}
              isSubmittingExternal={isSaving}
              onCancel={() => router.push(returnHref)}
              onSubmitData={handleSubmitData}
            />
          </AchievementErrorBoundary>
        )}
      </div>
    </DriveSheetMain>
  );
}
