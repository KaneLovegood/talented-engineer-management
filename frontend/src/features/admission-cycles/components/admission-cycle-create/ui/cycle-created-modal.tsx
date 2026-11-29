'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  admissionCycleErrorMessage,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface CycleCreatedModalProps {
  cycle: AdmissionCycle | null;
  hasUpdatePermission: boolean;
}

/**
 * Post-creation confirmation modal explaining that the newly created cycle is saved as an
 * inactive draft, offering immediate activation (`IN_PROGRESS`) or further editing (`/edit`).
 */
export function CycleCreatedModal({ cycle, hasUpdatePermission }: CycleCreatedModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activateError, setActivateError] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    setActivateError(null);
    setIsNavigating(false);
  }, [cycle?.id]);

  const activateMutation = useMutation({
    mutationFn: (cycleId: string) => updateAdmissionCycleStatus(cycleId, 'IN_PROGRESS'),
    onError: (error: unknown) => {
      const msg = admissionCycleErrorMessage(error);
      setActivateError(msg);
      notification.error(msg);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã mở đợt xét tuyển thành công.');
      setIsNavigating(true);
      router.push(`/dashboard/admission-cycles/${updated.id}`);
      router.refresh();
    },
  });

  if (!cycle) {
    return null;
  }

  const isBusy = activateMutation.isPending || isNavigating;

  const handleEditMore = () => {
    if (isBusy) {
      return;
    }
    setIsNavigating(true);
    const targetHref = hasUpdatePermission
      ? `/dashboard/admission-cycles/${cycle.id}/edit`
      : `/dashboard/admission-cycles/${cycle.id}`;
    router.push(targetHref);
    router.refresh();
  };

  const handleActivateNow = () => {
    if (isBusy) {
      return;
    }
    setActivateError(null);
    activateMutation.mutate(cycle.id);
  };

  return (
    <ConfirmationModal
      isOpen
      variant="success"
      closeOnBackdropClick={false}
      isLoading={activateMutation.isPending}
      confirmDisabled={isNavigating}
      showCancel={hasUpdatePermission}
      cancelText="Chỉnh sửa thêm"
      confirmText={hasUpdatePermission ? 'Mở đợt ngay' : 'Xem chi tiết đợt'}
      title="Đã tạo đợt xét tuyển"
      description={
        <p>
          Đợt{' '}
          <strong className="font-semibold text-slate-900 dark:text-neutral-100">
            {cycle.name}
          </strong>{' '}
          hiện đang lưu ở dạng{' '}
          <strong className="font-semibold text-amber-700 dark:text-amber-300">Nháp</strong>, nên
          sinh viên chưa thể xem hay nộp hồ sơ.{' '}
          {hasUpdatePermission
            ? 'Bạn có thể mở đợt ngay hoặc giữ lại để chỉnh sửa thêm.'
            : 'Đợt sẽ hiển thị với sinh viên sau khi được mở chính thức.'}
        </p>
      }
      onClose={handleEditMore}
      onConfirm={hasUpdatePermission ? handleActivateNow : handleEditMore}
    >
      {activateError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{activateError}</span>
        </div>
      )}
    </ConfirmationModal>
  );
}
