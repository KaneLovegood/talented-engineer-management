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
import { useNumberInputWheel } from '@/lib/number-input-wheel';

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
  const [capacity, setCapacity] = useState('20');
  const [homeroomTeacherName, setHomeroomTeacherName] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [mounted, setMounted] = useState(false);
  const capacityInputRef = useNumberInputWheel<HTMLInputElement>();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && classItem) {
      setEditClassCode(classItem.code);
      setCapacity(String(classItem.capacity || '20'));
      setHomeroomTeacherName(classItem.homeroomTeacherName ?? '');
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

    const cap = Number(capacity);
    if (!Number.isInteger(cap) || cap < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }

    if (isSystemAdmin && !adminReason.trim()) {
      notification.error('Vui lòng nhập lý do thực hiện.');
      return;
    }

    const trimmedTeacher = homeroomTeacherName.trim();
    if (
      trimmedCode === classItem.code &&
      cap === classItem.capacity &&
      trimmedTeacher === (classItem.homeroomTeacherName ?? '') &&
      !adminReason.trim()
    ) {
      onClose();
      return;
    }

    updateClassMutation.mutate({
      classId: classItem.id,
      data: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        capacity: cap,
        code: trimmedCode,
        homeroomTeacherName: trimmedTeacher,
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
        className="animate-in zoom-in-95 border-line bg-surface w-full max-w-md space-y-4 rounded-[28px] border p-6 shadow-2xl"
      >
        <div className="border-line flex items-center justify-between border-b pb-3">
          <h3 className="text-fg text-base font-bold">Chỉnh sửa lớp KSTN</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:bg-surface-2 dark:hover:bg-surface-3 grid size-8 place-items-center rounded-full transition-colors"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-fg-muted block text-xs font-semibold uppercase">
              Mã lớp <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={editClassCode}
              onChange={(e) => setEditClassCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
              placeholder="VD: DHKTPM21AKSTN"
              className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1 h-11 w-full rounded-xl border px-3.5 font-mono text-sm uppercase focus:border-2 focus:outline-none"
            />
            {suggested && suggested !== trimmedCode && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-300/80 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
                  <span>
                    Gợi ý theo khóa {targetCohort}:{' '}
                    <strong className="text-fg font-mono font-semibold">{suggested}</strong>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setEditClassCode(suggested)}
                  className="bg-drive-blue-container text-drive-blue-on-container hover:bg-drive-blue-container-hover shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors"
                >
                  Áp dụng
                </button>
              </div>
            )}
            <p className="text-fg-subtle mt-1 text-[11px]">
              Mã lớp là định danh duy nhất của lớp học.
            </p>
          </div>

          <div>
            <label className="text-fg-muted block text-xs font-semibold uppercase">
              Sĩ số tối đa <span className="text-rose-600">*</span>
            </label>
            <input
              ref={capacityInputRef}
              type="number"
              min="1"
              step="1"
              required
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="Ví dụ: 20"
              className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1 h-11 w-full rounded-xl border px-3.5 text-sm font-medium focus:border-2 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-fg-muted block text-xs font-semibold uppercase">
              Giảng viên chủ nhiệm (GVCN)
            </label>
            <input
              type="text"
              value={homeroomTeacherName}
              onChange={(e) => setHomeroomTeacherName(e.target.value)}
              placeholder="VD: TS. Nguyễn Văn A"
              className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
            />
          </div>

          {isSystemAdmin && (
            <div>
              <label className="text-fg-muted block text-xs font-semibold uppercase">
                Lý do thực hiện (Admin bắt buộc) <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={adminReason}
                onChange={(e) => setAdminReason(e.target.value)}
                placeholder="Nhập lý do sửa lớp..."
                className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1 h-11 w-full rounded-xl border px-3.5 text-xs focus:border-2 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={updateClassMutation.isPending}
              className="border-line-strong bg-drive-surface text-fg hover:bg-surface-2 dark:hover:bg-surface-3 h-10 rounded-full px-5 text-sm font-medium"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={updateClassMutation.isPending}
              className="bg-drive-blue text-drive-blue-on hover:bg-drive-blue-hover h-10 rounded-full px-6 text-sm font-semibold shadow-xs"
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
