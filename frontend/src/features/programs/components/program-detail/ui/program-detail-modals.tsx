'use client';

import { Lightbulb, X } from 'lucide-react';
import type { FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { Input } from '@/components/ui/input';

interface ProgramDetailModalsProps {
  classToDelete: { code: string; id: string } | null;
  code: string;
  createClassPending: boolean;
  deleteAdminReason: string;
  deleteClassPending: boolean;
  deleteError: string | null;
  deletePassword: string;
  deleteProgramPending: boolean;
  entryCohortNumber: string;
  isAddClassModalOpen: boolean;
  isConfirmSaveModalOpen: boolean;
  isDeleteModalOpen: boolean;
  isDraft: boolean;
  isSaving: boolean;
  isSystemAdmin: boolean;
  name: string;
  newClassCapacity: string;
  newClassCode: string;
  onAddClassSubmit: (e: FormEvent) => void;
  onApplyAllSuggestions: () => void;
  onCloseAddClass: () => void;
  onCloseConfirmSave: () => void;
  onCloseDeleteClass: () => void;
  onCloseDeleteProgram: () => void;
  onConfirmDeleteClass: () => void;
  onConfirmDeleteProgram: () => void;
  onConfirmSaveAnyway: () => void;
  onDeleteAdminReasonChange: (value: string) => void;
  onDeletePasswordChange: (value: string) => void;
  onNewClassCapacityChange: (value: string) => void;
  onNewClassCodeChange: (value: string) => void;
  program: any;
  suggestions: {
    mismatchedClasses?: Array<{ code: string; id: string }>;
    suggestedCode?: string;
    suggestedCohort?: string;
    suggestedName?: string;
    targetCohort?: string;
  };
}

// Cụm modal của màn hình chi tiết (thêm lớp / xác nhận lưu / xóa lớp / xóa
// chương trình), tách từ program-detail-view.tsx (không đổi UI).
export function ProgramDetailModals({
  classToDelete,
  code,
  createClassPending,
  deleteAdminReason,
  deleteClassPending,
  deleteError,
  deletePassword,
  deleteProgramPending,
  entryCohortNumber,
  isAddClassModalOpen,
  isConfirmSaveModalOpen,
  isDeleteModalOpen,
  isDraft,
  isSaving,
  isSystemAdmin,
  name,
  newClassCapacity,
  newClassCode,
  onAddClassSubmit,
  onApplyAllSuggestions,
  onCloseAddClass,
  onCloseConfirmSave,
  onCloseDeleteClass,
  onCloseDeleteProgram,
  onConfirmDeleteClass,
  onConfirmDeleteProgram,
  onConfirmSaveAnyway,
  onDeleteAdminReasonChange,
  onDeletePasswordChange,
  onNewClassCapacityChange,
  onNewClassCodeChange,
  program,
  suggestions,
}: ProgramDetailModalsProps) {
  return (
    <>
      {/* Add Class Modal */}
      {isAddClassModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={onCloseAddClass}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-[28px] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-drive-text-main text-base font-semibold">Thêm lớp KSTN mới</h3>
              <button
                type="button"
                onClick={onCloseAddClass}
                className="text-drive-text-muted grid size-8 place-items-center rounded-full hover:bg-black/5"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={onAddClassSubmit} className="space-y-4">
              <div>
                <label className="text-drive-text-muted block text-xs font-medium uppercase">
                  Mã lớp <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newClassCode}
                  onChange={(e) =>
                    onNewClassCodeChange(e.target.value.toUpperCase().replace(/\s+/g, '_'))
                  }
                  placeholder="VD: DHKTPM21AKSTN"
                  className="text-drive-text-main focus:border-drive-blue mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm uppercase focus:border-2 focus:outline-none"
                />
                <p className="text-drive-text-subtle mt-1 text-[11px]">
                  Mã lớp được tạo trực tiếp vào chương trình hiện tại.
                </p>
              </div>

              <div>
                <label className="text-drive-text-muted block text-xs font-medium uppercase">
                  Sĩ số tối đa <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={newClassCapacity}
                  onChange={(e) => onNewClassCapacityChange(e.target.value)}
                  placeholder="Ví dụ: 20"
                  className="text-drive-text-main focus:border-drive-blue mt-1 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm focus:border-2 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCloseAddClass}
                  disabled={createClassPending}
                  className="text-drive-text-main h-10 rounded-full border-slate-300 px-5 text-sm font-medium shadow-none hover:bg-black/5"
                >
                  Hủy
                </Button>
                <Button
                  variant="drive-primary"
                  shape="pill"
                  type="submit"
                  disabled={createClassPending}
                  className="h-10 px-6 text-sm font-medium shadow-xs"
                >
                  {createClassPending ? 'Đang tạo...' : 'Tạo lớp'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warning Modal Before Save if suggestions unresolved */}
      <ConfirmationModal
        isOpen={isConfirmSaveModalOpen}
        onClose={onCloseConfirmSave}
        onConfirm={onConfirmSaveAnyway}
        isLoading={isSaving}
        variant="warning"
        title="Lưu ý đồng bộ thông tin"
        description="Một số thông tin tên, mã hoặc lớp học chưa đồng bộ theo khóa tuyển sinh KSTN. Bạn có muốn tiếp tục lưu mà không áp dụng gợi ý?"
        confirmText="Vẫn lưu thay đổi"
        cancelText="Quay lại chỉnh sửa"
        maxWidth="md"
      >
        <div className="mt-3.5 space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 text-xs text-slate-700">
          <div className="font-semibold text-slate-800">Chi tiết các mục chưa đồng bộ:</div>
          <ul className="space-y-2.5">
            {suggestions.suggestedName && suggestions.suggestedName !== name && (
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div>
                  <span className="text-slate-600">Tên chương trình: </span>
                  <strong className="text-slate-900">{name}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-semibold text-slate-700">
                      {suggestions.suggestedName}
                    </strong>
                  </div>
                </div>
              </li>
            )}
            {suggestions.suggestedCode && suggestions.suggestedCode !== code && (
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div>
                  <span className="text-slate-600">Mã chương trình: </span>
                  <strong className="font-mono text-slate-900">{code}</strong>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Gợi ý theo khóa {suggestions.targetCohort}:{' '}
                    <strong className="font-mono font-semibold text-slate-700">
                      {suggestions.suggestedCode}
                    </strong>
                  </div>
                </div>
              </li>
            )}
            {isDraft &&
              suggestions.suggestedCohort &&
              suggestions.suggestedCohort !== entryCohortNumber && (
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                  <div>
                    <span className="text-slate-600">Khóa áp dụng: </span>
                    <strong className="text-slate-900">K{entryCohortNumber}</strong>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Gợi ý:{' '}
                      <strong className="font-semibold text-slate-700">
                        K{suggestions.suggestedCohort}
                      </strong>
                    </div>
                  </div>
                </li>
              )}
            {suggestions.mismatchedClasses && suggestions.mismatchedClasses.length > 0 && (
              <li className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-slate-400" />
                <div>
                  <span className="text-slate-600">Mã lớp học: </span>
                  <strong className="text-slate-900">
                    {suggestions.mismatchedClasses.length} lớp
                  </strong>{' '}
                  chưa đồng bộ theo khóa K{suggestions.targetCohort} (
                  <span className="font-mono font-medium text-slate-800">
                    {suggestions.mismatchedClasses.map((c) => c.code).join(', ')}
                  </span>
                  )
                </div>
              </li>
            )}
          </ul>

          <div className="border-t border-slate-200/80 pt-3">
            <button
              type="button"
              onClick={onApplyAllSuggestions}
              className="text-drive-blue hover:bg-drive-blue-container/30 border-line-strong bg-surface inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium shadow-none transition-colors"
            >
              <Lightbulb className="size-3.5 text-amber-500" />
              Đồng bộ tất cả & Lưu ngay
            </button>
          </div>
        </div>
      </ConfirmationModal>

      {/* Delete Class Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(classToDelete)}
        onClose={onCloseDeleteClass}
        onConfirm={onConfirmDeleteClass}
        isLoading={deleteClassPending}
        variant="destructive"
        title="Xóa lớp KSTN"
        description={
          classToDelete
            ? `Bạn có chắc chắn muốn xóa lớp "${classToDelete.code}"? Chỉ có thể xóa lớp khi lớp không còn sinh viên nào.`
            : ''
        }
        confirmText="Xác nhận xóa lớp"
      />

      {/* Delete Program Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={onCloseDeleteProgram}
        onConfirm={onConfirmDeleteProgram}
        isLoading={deleteProgramPending}
        variant="destructive"
        title="Xác nhận xóa chương trình"
        description={
          program
            ? `Bạn có chắc chắn muốn xóa vĩnh viễn chương trình "${program.name}" (${program.code})? Toàn bộ dữ liệu liên quan sẽ bị xóa và hành động này không thể hoàn tác.`
            : ''
        }
        confirmText="Xác nhận xóa vĩnh viễn"
      >
        <div className="mt-4 space-y-3 text-left">
          {deleteError && (
            <DismissibleNotice
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700"
            >
              {deleteError}
            </DismissibleNotice>
          )}
          <div>
            <label
              htmlFor="delete-program-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Mật khẩu xác nhận <span className="text-rose-500">*</span>
            </label>
            <Input
              id="delete-program-password"
              type="password"
              value={deletePassword}
              onChange={(e) => onDeletePasswordChange(e.target.value)}
              placeholder="Nhập mật khẩu tài khoản của bạn để xác thực"
              className="h-9 text-xs"
              disabled={deleteProgramPending}
              autoFocus
            />
          </div>
          {isSystemAdmin && (
            <div>
              <label
                htmlFor="delete-program-reason"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lý do thực hiện (Quản trị viên) <span className="text-rose-500">*</span>
              </label>
              <Input
                id="delete-program-reason"
                type="text"
                value={deleteAdminReason}
                onChange={(e) => onDeleteAdminReasonChange(e.target.value)}
                placeholder="Nhập lý do xóa chương trình..."
                className="h-9 text-xs"
                disabled={deleteProgramPending}
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </>
  );
}
