'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { updateProgramClass } from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type {
  ProgramClass,
  UpdateProgramClassInput,
} from '@/features/programs/types/programs.types';
import { deriveSuggestedClassCode } from '@/features/programs/utils/program-sync-suggestions';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface ClassEditModalProps {
  classItem: ProgramClass | null;
  isOpen: boolean;
  isSystemAdmin?: boolean;
  onClose: () => void;
  programId: string;
  targetCohort?: string;
}

export function ClassEditModal({
  isOpen,
  onClose,
  programId,
  classItem,
  targetCohort,
  isSystemAdmin = false,
}: ClassEditModalProps) {
  const queryClient = useQueryClient();
  const [editClassCode, setEditClassCode] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && classItem) {
      setEditClassCode(classItem.code);
      setAdminReason('');
    }
  }, [isOpen, classItem]);

  const updateClassMutation = useMutation({
    mutationFn: (input: { classId: string; data: UpdateProgramClassInput }) =>
      updateProgramClass(programId, input.classId, input.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã cập nhật thông tin lớp.');
      onClose();
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể cập nhật lớp.' }));
    },
  });

  if (!mounted || !isOpen || !classItem) {
    return null;
  }

  const trimmedCode = editClassCode.trim().toUpperCase();
  const suggested = targetCohort
    ? deriveSuggestedClassCode(trimmedCode || classItem.code, targetCohort)
    : null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!classItem || !trimmedCode) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }

    if (isSystemAdmin && !adminReason.trim()) {
      notification.error('Vui lòng nhập lý do thực hiện.');
      return;
    }

    if (trimmedCode === classItem.code && !adminReason.trim()) {
      onClose();
      return;
    }

    updateClassMutation.mutate({
      classId: classItem.id,
      data: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        code: trimmedCode,
        name: trimmedCode,
      },
    });
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-[28px] bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-drive-text-main text-base font-semibold">Tùy chỉnh lớp KSTN</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-drive-text-muted grid size-8 place-items-center rounded-full hover:bg-black/5"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-drive-text-muted block text-xs font-medium uppercase">
              Mã lớp <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={editClassCode}
              onChange={(e) => setEditClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
              className="text-drive-text-main focus:border-drive-blue mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm uppercase focus:border-2 focus:outline-none"
            />
            {suggested && suggested !== trimmedCode && (
              <div className="bg-drive-yellow-container text-drive-yellow-on-container mt-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-300/80 px-3.5 py-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                  <span>
                    Gợi ý theo khóa {targetCohort}:{' '}
                    <strong className="text-drive-text-main font-mono font-semibold">
                      {suggested}
                    </strong>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditClassCode(suggested)}
                  className="border-drive-blue/30 bg-drive-blue-container text-drive-blue-on-container hover:bg-drive-blue/20 shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                >
                  Áp dụng
                </button>
              </div>
            )}
            <p className="text-drive-text-subtle mt-1 text-[11px]">
              Mã lớp là định danh duy nhất của lớp học.
            </p>
          </div>

          {isSystemAdmin && (
            <div>
              <label className="text-drive-text-muted block text-xs font-medium uppercase">
                Lý do thực hiện (Admin bắt buộc) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={adminReason}
                onChange={(e) => setAdminReason(e.target.value)}
                placeholder="Nhập lý do sửa lớp..."
                className="text-drive-text-main focus:border-drive-blue mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-xs focus:border-2 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={updateClassMutation.isPending}
              className="text-drive-text-main h-10 rounded-full border-slate-300 px-5 text-sm font-medium shadow-none hover:bg-black/5"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={updateClassMutation.isPending}
              className="bg-drive-blue hover:bg-drive-blue-hover h-10 rounded-full px-6 text-sm font-medium text-white shadow-xs"
            >
              {updateClassMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
