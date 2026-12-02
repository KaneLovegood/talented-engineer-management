'use client';

import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { MaterialCloseIcon } from '@/components/ui/material-icons';
import { StudentAvatar } from '@/features/programs/components/student-avatar';

import type { ProgramClassDetailVM } from '../hooks/use-program-class-detail';
import { formatStudentDate } from '../lib/program-class-helpers';

interface StudentModalShellProps {
  children: ReactNode;
  closeLabel: string;
  disabled?: boolean;
  isOpen: boolean;
  onClose: () => void;
  title: string;
  titleId: string;
}

function StudentModalShell({
  children,
  closeLabel,
  disabled = false,
  isOpen,
  onClose,
  title,
  titleId,
}: StudentModalShellProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disabled) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [disabled, isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="animate-in fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!disabled) {
          onClose();
        }
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="animate-in slide-in-from-bottom sm:zoom-in-95 sm:slide-in-from-bottom-0 border-line bg-surface w-full max-w-md space-y-4 rounded-t-3xl border-t p-5 shadow-2xl sm:rounded-[28px] sm:border sm:p-6"
      >
        <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-slate-300 sm:hidden" />

        <div className="border-line flex items-center justify-between border-b pb-3">
          <h3 id={titleId} className="text-fg text-base font-bold">
            {title}
          </h3>
          <button
            type="button"
            disabled={disabled}
            onClick={onClose}
            aria-label={closeLabel}
            className="text-fg-muted hover:bg-surface-2 dark:hover:bg-surface-3 grid size-8 cursor-pointer place-items-center rounded-full transition-colors disabled:opacity-50"
          >
            <MaterialCloseIcon className="size-4" />
          </button>
        </div>

        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ProgramClassStudentDialogsProps {
  vm: ProgramClassDetailVM;
}

/** Student View, Edit, and Move Class dialogs styled in Google Material 3 Expressive. */
export function ProgramClassStudentDialogs({ vm }: ProgramClassStudentDialogsProps) {
  const {
    adminReason,
    currentClass,
    editDob,
    editName,
    editPhone,
    handleEditSubmit,
    handleMoveSubmit,
    isSystemAdmin,
    moveEnrollmentMutation,
    otherClasses,
    program,
    selectedStudentForView,
    setAdminReason,
    setEditDob,
    setEditName,
    setEditPhone,
    setSelectedStudentForView,
    setStudentToEdit,
    setStudentToMove,
    setTargetMoveClassId,
    studentToEdit,
    studentToMove,
    targetMoveClassId,
    updateStudentMutation,
  } = vm;

  if (!program) {
    return null;
  }

  return (
    <>
      <StudentModalShell
        isOpen={Boolean(selectedStudentForView)}
        onClose={() => setSelectedStudentForView(null)}
        title="Hồ sơ sinh viên"
        titleId="class-student-view-title"
        closeLabel="Đóng hồ sơ sinh viên"
      >
        {selectedStudentForView ? (
          <>
            <div className="flex items-center gap-3.5">
              <StudentAvatar
                avatarUrl={selectedStudentForView.avatarUrl}
                name={selectedStudentForView.name}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-fg truncate text-sm font-bold sm:text-base">
                  {selectedStudentForView.name}
                </h4>
                <p className="text-fg-muted font-mono text-xs tabular-nums">
                  {selectedStudentForView.studentCode}
                </p>
              </div>
            </div>

            <div className="bg-drive-bg border-line divide-y divide-slate-200/70 rounded-2xl border p-3.5 text-xs dark:divide-neutral-800">
              <div className="flex justify-between gap-4 py-2 first:pt-0">
                <span className="text-fg-muted">Chương trình</span>
                <span className="text-fg text-right font-semibold">{program.name}</span>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <span className="text-fg-muted">Lớp KSTN</span>
                <span className="text-fg text-right font-semibold">
                  {currentClass?.name ?? currentClass?.code ?? '—'}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <span className="text-fg-muted">Email</span>
                <span className="text-fg truncate text-right font-semibold">
                  {selectedStudentForView.institutionalEmail || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <span className="text-fg-muted">Số điện thoại</span>
                <span className="text-fg text-right font-semibold tabular-nums">
                  {selectedStudentForView.phone || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-4 py-2 last:pb-0">
                <span className="text-fg-muted">Ngày sinh</span>
                <span className="text-fg text-right font-semibold tabular-nums">
                  {formatStudentDate(selectedStudentForView.dateOfBirth) ?? '—'}
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={() => setSelectedStudentForView(null)}
                className="w-full sm:w-auto"
              >
                Đóng
              </Button>
            </div>
          </>
        ) : null}
      </StudentModalShell>

      <StudentModalShell
        isOpen={Boolean(studentToEdit)}
        onClose={() => setStudentToEdit(null)}
        disabled={updateStudentMutation.isPending}
        title="Sửa thông tin sinh viên"
        titleId="class-student-edit-title"
        closeLabel="Đóng hộp thoại sửa thông tin"
      >
        {studentToEdit ? (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="edit-student-code"
                className="text-fg-muted block text-xs font-semibold uppercase"
              >
                Mã sinh viên (MSSV)
              </label>
              <input
                id="edit-student-code"
                type="text"
                disabled
                value={studentToEdit.studentCode}
                className="border-line bg-surface-2 text-fg-muted mt-1.5 h-11 w-full rounded-xl border px-3.5 font-mono text-sm"
              />
              <p className="text-fg-subtle mt-1 text-[11px]">
                Mã sinh viên là cố định theo tài khoản.
              </p>
            </div>

            <div>
              <label
                htmlFor="edit-student-name"
                className="text-fg-muted block text-xs font-semibold uppercase"
              >
                Họ và tên
              </label>
              <input
                id="edit-student-name"
                type="text"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="edit-student-phone"
                  className="text-fg-muted block text-xs font-semibold uppercase"
                >
                  Số điện thoại
                </label>
                <input
                  id="edit-student-phone"
                  type="tel"
                  value={editPhone}
                  onChange={(event) => setEditPhone(event.target.value)}
                  placeholder="VD: 0912345678"
                  className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-student-dob"
                  className="text-fg-muted block text-xs font-semibold uppercase"
                >
                  Ngày sinh
                </label>
                <input
                  id="edit-student-dob"
                  type="date"
                  value={editDob}
                  onChange={(event) => setEditDob(event.target.value)}
                  className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
                />
              </div>
            </div>

            {isSystemAdmin ? (
              <div>
                <label
                  htmlFor="edit-student-reason"
                  className="text-fg-muted block text-xs font-semibold uppercase"
                >
                  Lý do thực hiện (Admin bắt buộc) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="edit-student-reason"
                  type="text"
                  required
                  value={adminReason}
                  onChange={(event) => setAdminReason(event.target.value)}
                  placeholder="Nhập lý do sửa thông tin sinh viên..."
                  className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
                />
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill"
                onClick={() => setStudentToEdit(null)}
                disabled={updateStudentMutation.isPending}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="drive-primary"
                shape="pill"
                size="pill"
                disabled={updateStudentMutation.isPending}
              >
                {updateStudentMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </div>
          </form>
        ) : null}
      </StudentModalShell>

      <StudentModalShell
        isOpen={Boolean(studentToMove)}
        onClose={() => setStudentToMove(null)}
        disabled={moveEnrollmentMutation.isPending}
        title="Chuyển sinh viên sang lớp khác"
        titleId="class-student-move-title"
        closeLabel="Đóng hộp thoại chuyển lớp"
      >
        {studentToMove ? (
          <form onSubmit={handleMoveSubmit} className="space-y-4">
            <div className="bg-drive-bg border-line space-y-1 rounded-2xl border p-3.5 text-xs">
              <p className="text-fg-muted">
                Sinh viên: <strong className="text-fg">{studentToMove.name}</strong> (
                <span className="font-mono">{studentToMove.studentCode}</span>)
              </p>
              <p className="text-fg-muted">
                Lớp hiện tại:{' '}
                <strong className="text-fg">
                  {currentClass?.name ?? currentClass?.code ?? '—'}
                </strong>
              </p>
            </div>

            <div>
              <label
                htmlFor="move-target-class"
                className="text-fg-muted block text-xs font-semibold uppercase"
              >
                Chọn lớp đích
              </label>
              <select
                id="move-target-class"
                value={targetMoveClassId}
                onChange={(event) => setTargetMoveClassId(event.target.value)}
                className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
              >
                {otherClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.code}) - Hiện có {cls.memberCount} SV
                  </option>
                ))}
              </select>
            </div>

            {isSystemAdmin ? (
              <div>
                <label
                  htmlFor="move-student-reason"
                  className="text-fg-muted block text-xs font-semibold uppercase"
                >
                  Lý do thực hiện (Admin bắt buộc) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="move-student-reason"
                  type="text"
                  required
                  value={adminReason}
                  onChange={(event) => setAdminReason(event.target.value)}
                  placeholder="Nhập lý do chuyển lớp..."
                  className="border-line-strong bg-surface text-fg focus:border-drive-blue mt-1.5 h-11 w-full rounded-xl border px-3.5 text-sm focus:border-2 focus:outline-none"
                />
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill"
                onClick={() => setStudentToMove(null)}
                disabled={moveEnrollmentMutation.isPending}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="drive-primary"
                shape="pill"
                size="pill"
                disabled={moveEnrollmentMutation.isPending || !targetMoveClassId}
              >
                {moveEnrollmentMutation.isPending ? 'Đang chuyển...' : 'Xác nhận chuyển lớp'}
              </Button>
            </div>
          </form>
        ) : null}
      </StudentModalShell>
    </>
  );
}
