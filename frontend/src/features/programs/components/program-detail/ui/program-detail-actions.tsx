'use client';

import {
  CheckCircle,
  Clock,
  Edit3,
  FileCheck,
  LoaderCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import { notification } from '@/lib/notification';

interface ProgramDetailActionsProps {
  activeAdmissionCycle: any;
  canCreateCycle?: boolean;
  canDeleteProgram: boolean;
  canEditProgram: boolean;
  deletePending: boolean;
  hasAnyAction?: boolean;
  isAcademicAffairs: boolean;
  isActive: boolean;
  isEditing: boolean;
  isFaculty: boolean;
  isSaving: boolean;
  isSchoolLeadership: boolean;
  isStudent: boolean;
  onCancelEdit: () => void;
  onDeleteProgram: () => void;
  onForwardModal: () => void;
  onRectorModal: () => void;
  onRejectModal: () => void;
  onReturnResultModal?: () => void;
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
  deletePending,
  isAcademicAffairs,
  isActive,
  isEditing,
  isFaculty,
  isSaving,
  isSchoolLeadership,
  isStudent,
  onCancelEdit,
  onDeleteProgram,
  onForwardModal,
  onRectorModal,
  onRejectModal,
  onReturnResultModal,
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

  return (
    <div key="view-mode-actions" className="flex shrink-0 items-center gap-2.5">
      {/* Thao tác đề xuất / duyệt trúng tuyển theo vai trò */}
      {activeAdmissionCycle && (
        <>
          {!isStudent && (
            <>
              {/* Ban Giám hiệu */}
              {isSchoolLeadership && (
                <>
                  {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={onRectorModal}
                        className="h-10 rounded-full bg-emerald-700 px-5 text-sm font-medium text-white shadow-xs hover:bg-emerald-800"
                        title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
                      >
                        <ShieldCheck className="mr-2 size-4" />
                        Phê duyệt danh sách
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onRejectModal}
                        className="h-10 rounded-full border-rose-300 bg-rose-50/60 px-5 text-sm font-medium text-rose-700 shadow-2xs hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                        title="Yêu cầu điều chỉnh lại danh sách"
                      >
                        <ShieldAlert className="mr-2 size-4" />
                        Yêu cầu điều chỉnh
                      </Button>
                    </>
                  )}
                  {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="bg-drive-yellow-container text-drive-yellow-on-container h-10 cursor-not-allowed rounded-full border border-amber-300/80 px-5 text-sm font-medium shadow-2xs"
                      title="Đang chờ Phòng Đào tạo thẩm định và trình lên Ban Giám hiệu"
                    >
                      <Clock className="text-drive-yellow-on-container mr-2 size-4" />
                      Chờ PĐT thẩm định
                    </Button>
                  )}
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-10 cursor-not-allowed rounded-full border border-purple-300 bg-purple-50 px-5 text-sm font-medium text-purple-900 shadow-2xs dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
                    >
                      <Clock className="mr-2 size-4 text-purple-700 dark:text-purple-300" />
                      Chờ PĐT trả kết quả
                    </Button>
                  )}
                </>
              )}

              {/* Phòng Đào tạo (nếu không phải BGH) */}
              {isAcademicAffairs && !isSchoolLeadership && (
                <>
                  {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                    <>
                      <Button
                        variant="drive-primary"
                        shape="pill"
                        type="button"
                        size="sm"
                        onClick={onForwardModal}
                        className="h-10 px-5 text-sm font-medium shadow-xs"
                        title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                      >
                        <FileCheck className="mr-2 size-4" />
                        Trình BGH phê duyệt
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onRejectModal}
                        className="h-10 rounded-full border-rose-300 bg-rose-50/60 px-5 text-sm font-medium text-rose-700 shadow-2xs hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                        title="Yêu cầu điều chỉnh lại danh sách"
                      >
                        <ShieldAlert className="mr-2 size-4" />
                        Yêu cầu điều chỉnh
                      </Button>
                    </>
                  )}
                  {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="bg-drive-yellow-container text-drive-yellow-on-container h-10 cursor-not-allowed rounded-full border border-amber-300/80 px-5 text-sm font-medium shadow-2xs"
                      title="Đã trình Ban Giám hiệu, đang chờ BGH phê duyệt"
                    >
                      <Clock className="text-drive-yellow-on-container mr-2 size-4" />
                      Đã trình BGH (Chờ duyệt)
                    </Button>
                  )}
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={onReturnResultModal}
                      className="h-10 rounded-full bg-purple-700 px-5 text-sm font-medium text-white shadow-xs hover:bg-purple-800"
                      title="Phòng Đào tạo trả kết quả cho đơn vị quản lý chương trình"
                    >
                      <Send className="mr-2 size-4" />
                      Trả kết quả cho đơn vị
                    </Button>
                  )}
                </>
              )}

              {/* Khoa / Đơn vị đào tạo (nếu không phải BGH hoặc PĐT) */}
              {isFaculty && !isSchoolLeadership && !isAcademicAffairs && (
                <>
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-10 cursor-not-allowed rounded-full border border-purple-300 bg-purple-50 px-5 text-sm font-medium text-purple-900 shadow-2xs dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả"
                    >
                      <Clock className="mr-2 size-4 text-purple-700 dark:text-purple-300" />
                      Chờ PĐT trả kết quả
                    </Button>
                  ) : proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED' ? (
                    <Button
                      variant="drive-primary"
                      shape="pill"
                      type="button"
                      size="sm"
                      onClick={onSubmitProposalModal}
                      disabled={
                        submitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0
                      }
                      className="h-10 px-5 text-sm font-medium shadow-xs"
                      title={
                        (proposalDetail?.candidates?.length ?? 0) === 0
                          ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                          : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                      }
                    >
                      <Send className="mr-2 size-4" />
                      Gửi danh sách lên PĐT
                    </Button>
                  ) : proposalStatus === 'APPROVED_BY_RECTOR' ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-10 cursor-not-allowed rounded-full border border-emerald-300/80 bg-emerald-50 px-5 text-sm font-medium text-emerald-900 shadow-2xs"
                    >
                      <CheckCircle className="mr-2 size-4 text-emerald-700" />
                      {proposalDetail?.proposal?.publishedAt
                        ? 'Đã công bố quyết định'
                        : 'BGH đã phê duyệt'}
                    </Button>
                  ) : (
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
                  )}
                </>
              )}
            </>
          )}
        </>
      )}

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
