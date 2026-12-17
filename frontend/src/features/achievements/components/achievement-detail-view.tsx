'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import { DetailSkeleton } from '@/components/ui/skeleton';
import {
  deleteAchievement,
  downloadAchievementEvidence,
} from '@/features/achievements/api/achievements.api';
import { formatKstnYear } from '@/features/achievements/components/achievement-detail-modal';
import { AchievementGoogleFormEvidenceCard } from '@/features/achievements/components/achievement-google-form-evidence';
import { warehouseQueryKeys } from '@/features/achievements/hooks/achievement-warehouse.queries';
import {
  achievementByIdQueryOptions,
  achievementQueryKeys,
  achievementTypesQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import {
  bridgeAchievementAttributes,
  resolveAchievementSchemaFields,
} from '@/features/achievements/lib/achievement-form-utils';
import type {
  AchievementEvidence,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';
import { CriterionSubmittedAnswers } from '@/features/admission-cycles/components/application-detail/ui/criterion-submitted-answers';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

export function AchievementDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead, canUpdate, canDelete } = useRbac();

  const achievementId = String(params?.achievementId ?? '');
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const hasReadPermission = canRead('ACHIEVEMENT');
  const canUpdateAchievement = isSystemAdmin || canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = isSystemAdmin || canDelete('ACHIEVEMENT');

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<{
    originalName: string;
    sizeBytes: number;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const detailQuery = useQuery(
    achievementByIdQueryOptions(achievementId, hasReadPermission && isStudent),
  );
  const achievementTypesQuery = useQuery({
    ...achievementTypesQueryOptions(hasReadPermission && isStudent),
  });
  const achievement = detailQuery.data ?? null;
  const achievementTypes = achievementTypesQuery.data ?? [];

  const resolvedFields = useMemo(
    () =>
      achievement
        ? resolveAchievementSchemaFields({
            achievement,
            achievementTypes:
              achievementTypes.length > 0
                ? achievementTypes
                : achievement.achievementType
                  ? [achievement.achievementType]
                  : [],
          })
        : [],
    [achievement, achievementTypes],
  );

  const bridgedAttributes = useMemo(
    () => (achievement ? bridgeAchievementAttributes(achievement.attributes, resolvedFields) : {}),
    [achievement, resolvedFields],
  );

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
      void queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.summary() });
      notification.success('Đã xóa thành tích.');
      router.push('/dashboard/achievements');
    },
  });

  const handlePreview = async (evidence: AchievementEvidence) => {
    try {
      setLoadingPreviewId(evidence.fileId);
      const response = await apiClient.get<Blob>(
        `/achievement-evidence/${evidence.fileId}/download`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        originalName: evidence.originalName,
        sizeBytes: evidence.sizeBytes,
        url,
      });
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải bản xem trước minh chứng. Vui lòng thử lại.',
        id: 'preview-achievement-evidence-error',
      });
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const handleDownload = async (evidence: AchievementEvidence) => {
    try {
      await downloadAchievementEvidence(evidence.fileId, evidence.originalName);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải tệp minh chứng xuống.',
        id: 'download-achievement-evidence-error',
      });
    }
  };

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  const displayTitle = achievement
    ? cleanAchievementTitle(
        achievement.title && achievement.title !== 'Thành tích'
          ? achievement.title
          : achievement.achievementType?.name || achievement.title,
        achievement.numericValue,
      )
    : 'Chi tiết thành tích';

  const editHref = achievement
    ? `/dashboard/achievements/${achievement.id}/edit?return=${encodeURIComponent(
        `/dashboard/achievements/${achievement.id}`,
      )}`
    : '/dashboard/achievements';

  const formattedSubmissionDate =
    achievement && (achievement.submittedAt || achievement.createdAt)
      ? new Intl.DateTimeFormat('vi-VN').format(
          new Date(achievement.submittedAt || achievement.createdAt),
        )
      : '—';

  return (
    <DriveSheetMain
      data-companion-full-view=""
      scrollClassName="bg-drive-bg"
      header={
        <div className="border-line bg-drive-surface border-b">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <BreadcrumbBack
              href="/dashboard/achievements"
              parentLabel="Thành tích cá nhân"
              currentLabel={displayTitle}
              backLabel="Quay lại kho thành tích"
            />
            {achievement && (
              <div className="flex items-center gap-2">
                {canUpdateAchievement && (
                  <Button
                    nativeButton={false}
                    render={<Link href={editHref} />}
                    variant="drive-primary"
                    shape="pill"
                    size="pill-sm"
                  >
                    <Pencil className="mr-1.5 size-3.5" aria-hidden="true" />
                    <span>Chỉnh sửa</span>
                  </Button>
                )}
                {canDeleteAchievement && (
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="pill-sm"
                    disabled={deleteMutation.isPending}
                    onClick={() => setIsDeleteOpen(true)}
                    className="border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="mr-1.5 size-3.5" aria-hidden="true" />
                    <span>Xóa</span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      }
    >
      <div className="mx-auto w-full max-w-[740px] space-y-4 px-4 py-6 sm:px-6">
        {detailQuery.isPending ? (
          <DetailSkeleton label="Đang tải chi tiết thành tích..." />
        ) : detailQuery.isError || !achievement ? (
          <div className="rounded-xl border border-[#dadce0] bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-10 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              Không thể tải chi tiết thành tích
            </h2>
            <p role="alert" className="mt-1 text-xs text-slate-500">
              {getApiErrorMessage(detailQuery.error, {
                fallback: 'Thành tích không tồn tại hoặc bạn không có quyền truy cập.',
              })}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" onClick={() => void detailQuery.refetch()}>
                Thử lại
              </Button>
              <Button
                nativeButton={false}
                render={<Link href="/dashboard/achievements" />}
                variant="drive-primary"
                shape="pill"
              >
                Quay lại kho thành tích
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Thẻ tiêu đề biểu mẫu chuẩn Google Forms */}
            <section className="overflow-hidden rounded-xl border border-[#dadce0] bg-white shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
              <div className="bg-drive-blue h-2.5 w-full" aria-hidden="true" />
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-1.5">
                  {achievement.achievementType?.name && (
                    <span className="bg-drive-blue-container/70 text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold">
                      {achievement.achievementType.name}
                    </span>
                  )}
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {formatKstnYear(achievement.achievementYear)}
                  </span>
                </div>

                <h1 className="mt-2 font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-neutral-100">
                  {displayTitle}
                </h1>

                <p className="mt-2 text-xs text-slate-500 dark:text-neutral-400">
                  Ngày nộp thành tích:{' '}
                  <strong className="text-slate-700">{formattedSubmissionDate}</strong>
                </p>
                {achievement.achievementType?.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-neutral-400">
                    {achievement.achievementType.description}
                  </p>
                )}
              </div>
            </section>

            {achievement.reviewerComment && (
              <DismissibleNotice
                role="status"
                dismissKey={achievement.id}
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-900 shadow-2xs"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <div>
                  <p className="text-xs font-bold uppercase">Phản hồi từ giảng viên</p>
                  <p className="mt-0.5 leading-relaxed">{achievement.reviewerComment}</p>
                </div>
              </DismissibleNotice>
            )}

            {/* Các thẻ câu trả lời chuẩn Google Forms */}
            <CriterionSubmittedAnswers fields={resolvedFields} formAttributes={bridgedAttributes} />

            {/* Thẻ minh chứng đính kèm */}
            <AchievementGoogleFormEvidenceCard
              mode="readonly"
              existingEvidence={achievement.evidence}
              loadingPreviewId={loadingPreviewId}
              onDownloadExisting={handleDownload}
              onPreviewExisting={handlePreview}
            />
          </>
        )}

        {achievement && (
          <ConfirmationModal
            isOpen={isDeleteOpen}
            variant="destructive"
            title="Xác nhận xóa thành tích"
            description={
              <span>
                Bạn có chắc chắn muốn xóa thành tích{' '}
                <strong>&ldquo;{achievement.title}&rdquo;</strong> khỏi kho thành tích cá nhân?
              </span>
            }
            note="Lưu ý: Nếu thành tích này đã từng được đính kèm vào một Hồ sơ xét tuyển đã nộp, bản lưu hồ sơ xét tuyển đó vẫn sẽ được giữ nguyên độc lập không bị ảnh hưởng."
            confirmText="Xác nhận xóa"
            cancelText="Hủy bỏ"
            isLoading={deleteMutation.isPending}
            onClose={() => setIsDeleteOpen(false)}
            onConfirm={async () => {
              setIsDeleteOpen(false);
              await deleteMutation.mutateAsync(achievement.id).catch(() => undefined);
            }}
          />
        )}

        <FilePreviewModal file={previewFile} onClose={closePreview} />
      </div>
    </DriveSheetMain>
  );
}
