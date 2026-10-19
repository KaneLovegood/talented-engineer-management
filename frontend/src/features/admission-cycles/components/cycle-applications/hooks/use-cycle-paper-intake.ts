'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ChangeEvent, useCallback, useState } from 'react';

import { uploadAchievementAttachment } from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { CycleApplicationSummary } from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

// Tiếp nhận hồ sơ giấy + xác nhận đã nhận bản cứng, tách từ
// admission-cycle-applications-view.tsx (không đổi logic).
export function useCyclePaperIntake(cycleId: string) {
  const queryClient = useQueryClient();
  const [isPaperDialogOpen, setIsPaperDialogOpen] = useState(false);
  const [paperStudentCode, setPaperStudentCode] = useState('');
  const [confirmApp, setConfirmApp] = useState<CycleApplicationSummary | null>(null);
  const [confirmScanFile, setConfirmScanFile] = useState<File | null>(null);
  const [confirmAttachmentId, setConfirmAttachmentId] = useState<string | null>(null);
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  const confirmPaperMutation = useMutation({
    mutationFn: async () => {
      if (!confirmApp) {
        return;
      }
      return confirmPaperApplication(cycleId, confirmApp.id, {
        note: confirmNote.trim() || undefined,
        paperFormAttachmentId: confirmAttachmentId ?? undefined,
      });
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã xác nhận tiếp nhận hồ sơ giấy.');
      setConfirmApp(null);
      setConfirmScanFile(null);
      setConfirmAttachmentId(null);
      setConfirmNote('');
    },
  });

  async function handleConfirmScanUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setConfirmScanFile(file);
    setIsUploadingScan(true);
    try {
      const res = await uploadAchievementAttachment(file);
      setConfirmAttachmentId(res.id);
      notification.success('Đã tải lên tệp scan đơn đã ký.');
    } catch {
      notification.error('Không thể tải tệp lên. Vui lòng thử lại.');
    } finally {
      setIsUploadingScan(false);
    }
  }

  const openPaperDialog = useCallback((studentCode = '') => {
    setPaperStudentCode(studentCode);
    setIsPaperDialogOpen(true);
  }, []);

  const openReceiptConfirm = (app: CycleApplicationSummary) => {
    setConfirmApp(app);
    setConfirmScanFile(null);
    setConfirmAttachmentId(null);
    setConfirmNote('');
  };

  return {
    confirmApp,
    confirmAttachmentId,
    confirmMutation: confirmPaperMutation,
    confirmNote,
    confirmScanFile,
    handleConfirmScanUpload,
    isPaperDialogOpen,
    isUploadingScan,
    openPaperDialog,
    openReceiptConfirm,
    paperStudentCode,
    setConfirmApp,
    setConfirmNote,
    setIsPaperDialogOpen,
    setPaperStudentCode,
  };
}

export type CyclePaperIntake = ReturnType<typeof useCyclePaperIntake>;
