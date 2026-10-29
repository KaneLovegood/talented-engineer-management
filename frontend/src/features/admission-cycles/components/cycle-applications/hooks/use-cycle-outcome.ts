'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { confirmReviewerApplication } from '@/features/achievements/api/achievements.api';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { notification } from '@/lib/notification';

// Xác nhận kết quả (xếp lớp / tiếp tục học / hoàn thành) + xác nhận hàng loạt,
// tách từ admission-cycle-applications-view.tsx (không đổi logic).
export function useCycleOutcome(cycleId: string) {
  const queryClient = useQueryClient();
  const [outcomeApp, setOutcomeApp] = useState<any | null>(null);

  const confirmMutation = useMutation({
    mutationFn: (app: any) => confirmReviewerApplication(app.id),
    onSuccess: (_data, app: any) => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.endSummary(cycleId) });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', app?.id],
      });
      notification.success('Đã xác nhận hồ sơ thành công.');
      setOutcomeApp(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const bulkConfirmMutation = useMutation({
    mutationFn: async (apps: any[]) => {
      const settled = await Promise.allSettled(
        apps.map((app) => confirmReviewerApplication(app.id)),
      );
      return {
        failed: settled.filter((r) => r.status === 'rejected').length,
        total: apps.length,
      };
    },
    onSuccess: ({ failed, total }) => {
      const succeeded = total - failed;
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.endSummary(cycleId) });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      if (failed === 0) {
        notification.success(`Đã xác nhận ${succeeded} hồ sơ đạt.`);
      } else if (succeeded === 0) {
        notification.error('Không thể xác nhận hồ sơ. Vui lòng thử lại.');
      } else {
        notification.warning(`Đã xác nhận ${succeeded}/${total} hồ sơ, ${failed} hồ sơ thất bại.`);
      }
      setIsBulkConfirmOpen(false);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  return {
    bulkConfirmMutation,
    confirmMutation,
    isBulkConfirmOpen,
    outcomeApp,
    setIsBulkConfirmOpen,
    setOutcomeApp,
  };
}

export type CycleOutcome = ReturnType<typeof useCycleOutcome>;
