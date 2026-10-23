'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import {
  getReviewerApplicationDetails,
  getReviewerApplicationRevision,
} from '@/features/achievements/api/achievements.api';
import { admissionCycleQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';

// Queries hồ sơ + revision mới, tách từ application-detail-view.tsx.
export function useDetailQueries() {
  const params = useParams();
  const cycleId = (params?.cycleId as string) || '';
  const applicationId = (params?.applicationId as string) || '';

  const { canRead, canApprove: canApproveRbac } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');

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

  const cycle = cycleQuery.data ?? null;

  /** Lỗi mạng không được diễn giải là đang xem bản mới nhất. */
  const revisionOnline = !revisionQuery.isError;

  return {
    applicationId,
    cycle,
    cycleId,
    cycleQuery,
    detail,
    detailQuery,
    canApprove,
    hasReadPermission,
    isStaleRevision,
    latestSubmissionRevision,
    revisionOnline,
    revisionQuery,
    setViewedSubmissionRevision,
    viewedSubmissionRevision,
  };
}

export type DetailQueries = ReturnType<typeof useDetailQueries>;
