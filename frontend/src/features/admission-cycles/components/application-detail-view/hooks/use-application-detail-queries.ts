'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  getReviewerApplicationDetails,
  getReviewerApplicationRevision,
} from '@/features/achievements/api/achievements.api';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { notification } from '@/lib/notification';

export function useApplicationDetailQueries(
  cycleId: string,
  applicationId: string,
  hasReadPermission: boolean,
) {
  const queryClient = useQueryClient();

  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const detailQuery = useQuery({
    enabled: hasReadPermission && Boolean(applicationId),
    queryFn: () => getReviewerApplicationDetails(applicationId),
    queryKey: ['reviewer', 'application-detail', applicationId],
    // Bản đang duyệt không tự bị thay nội dung do background refetch; chỉ đổi
    // khi giảng viên bấm "Tải bản mới" có chủ đích.
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    staleTime: Number.POSITIVE_INFINITY,
  });

  // Kênh phát hiện bản nộp mới: poll mỗi 10s khi tab hiển thị; kiểm tra ngay
  // khi focus/reconnect. Không tự thay detail đang duyệt khi có bản mới.
  const revisionQuery = useQuery({
    enabled: hasReadPermission && Boolean(applicationId),
    queryFn: () => getReviewerApplicationRevision(applicationId),
    queryKey: ['reviewer', 'application-revision', applicationId],
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  // Revision của bản đang xem. Chỉ cập nhật khi bấm "Tải bản mới".
  const [viewedSubmissionRevision, setViewedSubmissionRevision] = useState<number | null>(null);
  const detail = detailQuery.data ?? null;
  useEffect(() => {
    if (
      detail &&
      viewedSubmissionRevision === null &&
      typeof detail.submissionRevision === 'number'
    ) {
      setViewedSubmissionRevision(detail.submissionRevision);
    }
  }, [detail, viewedSubmissionRevision]);
  const latestSubmissionRevision =
    revisionQuery.data?.submissionRevision ?? (detail as any)?.submissionRevision ?? null;
  const isStaleRevision =
    viewedSubmissionRevision !== null &&
    latestSubmissionRevision !== null &&
    latestSubmissionRevision > viewedSubmissionRevision;

  /** Lỗi mạng không được diễn giải là đang xem bản mới nhất. */
  const revisionOnline = !revisionQuery.isError;

  const invalidateDetail = () => {
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'application-detail', applicationId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'applications', cycleId],
    });
    void queryClient.invalidateQueries({
      queryKey: admissionCycleQueryKeys.applications(cycleId),
    });
  };

  /** Revision client đã xem, gửi kèm mọi thao tác duyệt/chốt để chống ghi đè. */
  const revisionGuard = (): {
    expectedReviewRevision?: number;
    expectedSubmissionRevision?: number;
  } => ({
    expectedReviewRevision: (detail as any)?.reviewRevision,
    expectedSubmissionRevision: viewedSubmissionRevision ?? (detail as any)?.submissionRevision,
  });

  const isRevisionConflict = (err: unknown): boolean => {
    const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
    return code === 'APPLICATION_SUBMISSION_CHANGED' || code === 'APPLICATION_REVIEW_CHANGED';
  };

  /** Chặn thao tác dựa trên bản cũ; lỗi 409 cũng kích hoạt cùng banner. */
  const guardStaleRevision = (): boolean => {
    if (isStaleRevision) {
      notification.error('Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.');
      return true;
    }
    return false;
  };

  const handleRevisionConflict = () => {
    void revisionQuery.refetch();
  };

  /**
   * Tải bản mới có chủ đích: chỉ lúc này detail mới bị thay. Giữ nháp cho dòng
   * fingerprint không đổi, cảnh báo nháp ở dòng đã đổi thay vì tự gắn sang
   * minh chứng mới.
   */
  const reloadNewRevision = async () => {
    try {
      const previousAchievements: any[] = (detail as any)?.achievements ?? [];
      const previousFingerprint = new Map(
        previousAchievements.map((ach: any) => [
          String(ach.id),
          String(ach.contentFingerprint ?? ''),
        ]),
      );
      const fresh = await getReviewerApplicationDetails(applicationId);
      queryClient.setQueryData(['reviewer', 'application-detail', applicationId], fresh);
      const freshRevision =
        typeof fresh?.submissionRevision === 'number' ? fresh.submissionRevision : null;
      if (freshRevision !== null) {
        setViewedSubmissionRevision(freshRevision);
      }
      const changedCriteria = new Set<string>();
      for (const ach of (fresh?.achievements ?? []) as any[]) {
        const previous = previousFingerprint.get(String(ach.id));
        if (previous !== undefined && previous !== String(ach.contentFingerprint ?? '')) {
          const criterion = (fresh?.criteria ?? []).find((c: any) => c.code === ach.criterionCode);
          changedCriteria.add(criterion?.name ?? ach.criterionCode);
        }
      }
      if (changedCriteria.size > 0) {
        notification.warning(
          `Bản mới đã thay đổi minh chứng ở: ${[...changedCriteria].join(', ')}. Kiểm tra lại nhận xét nháp trước khi duyệt.`,
        );
      } else {
        notification.success('Đã tải bản mới nhất của hồ sơ.');
      }
      await queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      await queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
    } catch {
      notification.error('Không tải được bản mới. Vui lòng thử lại.');
    }
  };

  return {
    cycle: cycleQuery.data ?? null,
    cycleQuery,
    detail,
    detailQuery,
    guardStaleRevision,
    handleRevisionConflict,
    invalidateDetail,
    isRevisionConflict,
    isStaleRevision,
    latestSubmissionRevision,
    reloadNewRevision,
    revisionGuard,
    revisionOnline,
    revisionQuery,
    viewedSubmissionRevision,
  };
}

export type ApplicationDetailQueries = ReturnType<typeof useApplicationDetailQueries>;
