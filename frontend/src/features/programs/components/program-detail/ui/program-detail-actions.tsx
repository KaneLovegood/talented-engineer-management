'use client';

import { CheckCircle, Clock, Edit3, LoaderCircle, Send, Trash2 } from 'lucide-react';
import type { MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import { notification } from '@/lib/notification';

interface ProgramDetailActionsProps {
  activeAdmissionCycle: any;
  canCreateCycle?: boolean;
  canDeleteProgram: boolean;
  canEditProgram: boolean;
  canReadProposal?: boolean;
  canSubmitProposal?: boolean;
  deletePending: boolean;
  hasAnyAction?: boolean;
  isAcademicAffairs: boolean;
  isActive: boolean;
  isEditing: boolean;
  isFaculty: boolean;
  isSaving: boolean;
  isSchoolLeadership: boolean;
  isStudent: boolean;
  isSystemAdmin?: boolean;
  onCancelEdit: () => void;
  onDeleteProgram: () => void;
  onRectorModal?: () => void;
  onRejectModal?: () => void;
  onSaveEdit: (e: MouseEvent) => void;
  onStartEdit: () => void;
  onSubmitProposalModal: () => void;
  program?: any;
  proposalDetail: any;
  proposalStatus: string;
  statusPending?: boolean;
  submitProposalPending: boolean;
  onToggleStatus?: () => void;
}

// Cụm nút hành động chuẩn giao diện Google Drive M3 (Xanh - Trắng - Vàng)
export function ProgramDetailActions({
  activeAdmissionCycle,
  canDeleteProgram,
  canEditProgram,
  canReadProposal,
  canSubmitProposal,
  deletePending,
  isAcademicAffairs: _isAcademicAffairs,
  isActive,
  isEditing,
  isFaculty,
  isSaving,
  isSchoolLeadership: _isSchoolLeadership,
  isStudent,
  isSystemAdmin = false,
  onCancelEdit,
  onDeleteProgram,
  onSaveEdit,
  onStartEdit,
  onSubmitProposalModal,
  proposalDetail,
  proposalStatus,
  submitProposalPending,
}: ProgramDetailActionsProps) {
  if (isEditing) {
    return (
      <div key="edit-mode-actions" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <Button
          key="btn-edit-cancel"
          type="button"
          variant="drive-outline"
          shape="pill"
          disabled={isSaving}
          onClick={(e) => {
            e.preventDefault();
            onCancelEdit();
          }}
          className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
        >
          Hủy
        </Button>
        <Button
          variant="drive-primary"
          shape="pill"
          key="btn-edit-save-submit"
          type="button"
          disabled={isSaving}
          onClick={onSaveEdit}
          className="h-9 px-3.5 text-xs font-medium shadow-xs sm:h-10 sm:px-6 sm:text-sm"
        >
          {isSaving && <LoaderCircle className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />}
          {isSaving ? (
            'Đang lưu...'
          ) : (
            <>
              Lưu<span className="hidden min-[380px]:inline"> thay đổi</span>
            </>
          )}
        </Button>
      </div>
    );
  }

  const canActAsFaculty = isSystemAdmin || isFaculty;
  const canSeeProposalState = canReadProposal ?? canActAsFaculty;
  const canSubmitProposalAction = canSubmitProposal ?? canActAsFaculty;

  let proposalActionsNode = null;
  if (activeAdmissionCycle && !isStudent && canActAsFaculty && canSeeProposalState) {
    if (
      proposalStatus === 'SUBMITTED_TO_RECTOR' ||
      proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
    ) {
      proposalActionsNode = (
        <Button
          type="button"
          size="sm"
          disabled
          className="border-line-strong bg-surface-2 text-fg-muted h-10 cursor-not-allowed rounded-full border px-5 text-sm font-medium shadow-2xs"
          title="Danh sách đã được gửi lên Phòng Đào tạo (Đang đợi duyệt)"
        >
          <Clock className="text-fg-muted mr-2 size-4" />
          Đang đợi duyệt
        </Button>
      );
    } else if (proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
      proposalActionsNode = (
        <Button
          type="button"
          size="sm"
          disabled
          className="h-10 cursor-not-allowed rounded-full border border-purple-300 bg-purple-50 px-5 text-sm font-medium text-purple-900 shadow-2xs dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200"
          title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
        >
          <Clock className="mr-2 size-4 text-purple-700 dark:text-purple-300" />
          Chờ Phòng Đào tạo trả kết quả
        </Button>
      );
    } else if (
      (proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') &&
      canSubmitProposalAction
    ) {
      proposalActionsNode = (
        <Button
          variant="drive-primary"
          shape="pill"
          type="button"
          size="sm"
          onClick={onSubmitProposalModal}
          disabled={submitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0}
          className="h-10 px-5 text-sm font-medium shadow-xs"
          title={
            (proposalDetail?.candidates?.length ?? 0) === 0
              ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
              : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
          }
        >
          <Send className="mr-2 size-4" />
          Gửi Phòng Đào tạo
        </Button>
      );
    } else if (proposalStatus === 'APPROVED_BY_RECTOR') {
      proposalActionsNode = (
        <Button
          type="button"
          size="sm"
          disabled
          className="h-10 cursor-not-allowed rounded-full border border-emerald-300/80 bg-emerald-50 px-5 text-sm font-medium text-emerald-900 shadow-2xs"
        >
          <CheckCircle className="mr-2 size-4 text-emerald-700" />
          {proposalDetail?.proposal?.publishedAt
            ? 'Đã công bố quyết định'
            : 'Ban Giám hiệu đã phê duyệt'}
        </Button>
      );
    }
  }

  return (
    <div key="view-mode-actions" className="flex shrink-0 items-center gap-2.5">
      {/* Thao tác đề xuất / duyệt trúng tuyển theo vai trò */}
      {proposalActionsNode}

      {/* Nút Chỉnh sửa chuẩn Google M3 Outlined Button */}
      {canEditProgram && (
        <Button
          type="button"
          size="sm"
          variant="drive-outline-accent"
          shape="pill"
          onClick={(e) => {
            e.preventDefault();
            onStartEdit();
          }}
          className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
          title="Chỉnh sửa các thông tin của chương trình"
        >
          <Edit3 className="mr-1.5 size-3.5 sm:mr-2 sm:size-4" />
          <span>Chỉnh sửa</span>
        </Button>
      )}

      {/* Nút Xóa chương trình chuẩn Google M3 */}
      {canDeleteProgram && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          shape="pill"
          disabled={deletePending}
          onClick={(e) => {
            e.preventDefault();
            if (isActive) {
              notification.warning('Hãy ngừng hoạt động chương trình trước khi xóa.');
              return;
            }
            onDeleteProgram();
          }}
          className="h-9 border-rose-300/80 bg-rose-50/60 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 hover:text-rose-800 sm:h-10 sm:px-4 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
          title={
            isActive
              ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
              : 'Xóa chương trình'
          }
          aria-label="Xóa chương trình"
        >
          <Trash2 className="mr-1.5 size-3.5 text-rose-600 sm:mr-2 sm:size-4 dark:text-rose-400" />
          <span>Xóa</span>
        </Button>
      )}
    </div>
  );
}
