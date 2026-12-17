'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  admissionCycleErrorMessage,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

import type { CycleCreatedActionPreference } from '../lib/cycle-created-preference';

interface CycleCreatedModalProps {
  cycle: AdmissionCycle | null;
  hasUpdatePermission: boolean;
  onRememberAction?: (action: CycleCreatedActionPreference) => void;
  rememberedAction?: CycleCreatedActionPreference | null;
}

/**
 * Post-creation confirmation modal explaining that the newly created cycle is saved without
 * being activated immediately so the coordinator can edit it further, offering immediate
 * activation (`IN_PROGRESS`) and an optional "Nhớ lựa chọn của tôi" preference.
 */
export function CycleCreatedModal({
  cycle,
  hasUpdatePermission,
  onRememberAction,
  rememberedAction = null,
}: CycleCreatedModalProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activateError, setActivateError] = useState<string | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [rememberChoice, setRememberChoice] = useState(false);
  const rememberChoiceRef = useRef(false);
  const autoHandledCycleIdRef = useRef<string | null>(null);

  useEffect(() => {
    setActivateError(null);
    setIsNavigating(false);
    setRememberChoice(false);
    rememberChoiceRef.current = false;
  }, [cycle?.id]);

  const activateMutation = useMutation({
    mutationFn: (cycleId: string) => updateAdmissionCycleStatus(cycleId, 'IN_PROGRESS'),
    onError: (error: unknown) => {
      const msg = admissionCycleErrorMessage(error);
      setActivateError(msg);
      notification.error(msg);
    },
    onSuccess: (updated) => {
      if (rememberChoiceRef.current) {
        onRememberAction?.('ACTIVATE_NOW');
      }
      queryClient.setQueryData(admissionCycleQueryKeys.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã đưa đợt xét tuyển vào hoạt động ngay.');
      setIsNavigating(true);
      router.push(`/dashboard/admission-cycles/${updated.id}`);
      router.refresh();
    },
  });

  const { mutate: activateCycle } = activateMutation;

  useEffect(() => {
    if (!cycle || !hasUpdatePermission || !rememberedAction) {
      return;
    }
    if (autoHandledCycleIdRef.current === cycle.id) {
      return;
    }
    autoHandledCycleIdRef.current = cycle.id;

    if (rememberedAction === 'EDIT_MORE') {
      notification.success(
        'Đã tạo đợt xét tuyển nhưng chưa đưa vào hoạt động để bạn chỉnh sửa thêm.',
      );
      router.push(`/dashboard/admission-cycles/${cycle.id}/edit`);
      router.refresh();
      return;
    }

    activateCycle(cycle.id);
  }, [activateCycle, cycle, hasUpdatePermission, rememberedAction, router]);

  if (!cycle) {
    return null;
  }

  // Hide the modal while automatically applying the user's remembered choice unless activation fails.
  if (hasUpdatePermission && rememberedAction && !activateError) {
    return null;
  }

  const isBusy = activateMutation.isPending || isNavigating;

  const handleEditMore = () => {
    if (isBusy) {
      return;
    }
    autoHandledCycleIdRef.current = cycle.id;
    if (hasUpdatePermission && rememberChoiceRef.current) {
      onRememberAction?.('EDIT_MORE');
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
    autoHandledCycleIdRef.current = cycle.id;
    setActivateError(null);
    activateCycle(cycle.id);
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
      confirmText={hasUpdatePermission ? 'Cho hoạt động ngay' : 'Xem chi tiết đợt'}
      title="Tạo đợt xét tuyển thành công"
      description={
        <p>
          Đợt{' '}
          <strong className="font-semibold text-slate-900 dark:text-neutral-100">
            {cycle.name}
          </strong>{' '}
          đã được tạo thành công nhưng hiện{' '}
          <strong className="font-semibold text-amber-700 dark:text-amber-300">
            chưa đưa vào hoạt động ngay
          </strong>{' '}
          để bạn có thể chỉnh sửa thêm.{' '}
          {hasUpdatePermission
            ? 'Bạn có thể cho hoạt động ngay hoặc tiếp tục chỉnh sửa thêm.'
            : 'Đợt sẽ được đưa vào hoạt động sau khi người có quyền kích hoạt.'}
        </p>
      }
      onClose={handleEditMore}
      onConfirm={hasUpdatePermission ? handleActivateNow : handleEditMore}
    >
      {(activateError || hasUpdatePermission) && (
        <div className="space-y-3">
          {activateError && (
            <DismissibleNotice
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{activateError}</span>
            </DismissibleNotice>
          )}

          {hasUpdatePermission && (
            <label className="text-fg flex min-h-9 cursor-pointer items-center gap-2.5 px-1 text-xs font-medium select-none sm:text-sm">
              <input
                type="checkbox"
                checked={rememberChoice}
                disabled={isBusy}
                onChange={(event) => {
                  const checked = event.target.checked;
                  rememberChoiceRef.current = checked;
                  setRememberChoice(checked);
                }}
                className="accent-drive-blue size-4 shrink-0 cursor-pointer rounded"
              />
              <span>Nhớ lựa chọn của tôi</span>
            </label>
          )}
        </div>
      )}
    </ConfirmationModal>
  );
}
