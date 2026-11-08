'use client';

import {
  CalendarPlus,
  CheckCircle,
  Clock,
  Edit3,
  FileCheck,
  LoaderCircle,
  MoreHorizontal,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { notification } from '@/lib/notification';

interface ProgramDetailActionsProps {
  activeAdmissionCycle: any;
  canCreateCycle: boolean;
  canDeleteProgram: boolean;
  canEditProgram: boolean;
  deletePending: boolean;
  hasAnyAction: boolean;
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
  program: any;
  proposalDetail: any;
  proposalStatus: string;
  statusPending: boolean;
  submitProposalPending: boolean;
  onToggleStatus: () => void;
}

// Cụm nút hành động chuẩn giao diện Google Drive M3 (Xanh - Trắng - Vàng)
export function ProgramDetailActions({
  activeAdmissionCycle,
  canCreateCycle,
  canDeleteProgram,
  canEditProgram,
  deletePending,
  hasAnyAction,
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
  program,
  proposalDetail,
  proposalStatus,
  statusPending,
  submitProposalPending,
  onToggleStatus,
}: ProgramDetailActionsProps) {
  const router = useRouter();

  if (isEditing) {
    return (
      <div key="edit-mode-actions" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <Button
          key="btn-edit-cancel"
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={(e) => {
            e.preventDefault();
            onCancelEdit();
          }}
          className="text-drive-text-main h-9 rounded-full border border-[#747775]/50 bg-white px-3 text-xs font-medium shadow-none transition-colors hover:bg-black/5 sm:h-10 sm:px-5 sm:text-sm"
        >
          Hủy
        </Button>
        <Button
          key="btn-edit-save-submit"
          type="button"
          disabled={isSaving}
          onClick={onSaveEdit}
          className="bg-drive-blue hover:bg-drive-blue-hover h-9 rounded-full px-3.5 text-xs font-medium text-white shadow-xs sm:h-10 sm:px-6 sm:text-sm"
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
                        className="h-10 rounded-full border-rose-300 bg-rose-50/60 px-5 text-sm font-medium text-rose-700 shadow-2xs hover:bg-rose-100"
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
                      className="h-10 cursor-not-allowed rounded-full border border-purple-300 bg-purple-50 px-5 text-sm font-medium text-purple-900 shadow-2xs"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
                    >
                      <Clock className="mr-2 size-4 text-purple-700" />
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
                        type="button"
                        size="sm"
                        onClick={onForwardModal}
                        className="bg-drive-blue hover:bg-drive-blue-hover h-10 rounded-full px-5 text-sm font-medium text-white shadow-xs"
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
                        className="h-10 rounded-full border-rose-300 bg-rose-50/60 px-5 text-sm font-medium text-rose-700 shadow-2xs hover:bg-rose-100"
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
                      className="h-10 cursor-not-allowed rounded-full border border-purple-300 bg-purple-50 px-5 text-sm font-medium text-purple-900 shadow-2xs"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả"
                    >
                      <Clock className="mr-2 size-4 text-purple-700" />
                      Chờ PĐT trả kết quả
                    </Button>
                  ) : proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED' ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={onSubmitProposalModal}
                      disabled={
                        submitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0
                      }
                      className="bg-drive-blue hover:bg-drive-blue-hover h-10 rounded-full px-5 text-sm font-medium text-white shadow-xs"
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
                      className="h-10 cursor-not-allowed rounded-full border border-slate-300 bg-slate-100 px-5 text-sm font-medium text-slate-500 shadow-2xs"
                      title="Danh sách đã được gửi lên Phòng Đào tạo (Đang đợi duyệt)"
                    >
                      <Clock className="mr-2 size-4 text-slate-500" />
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
          variant="outline"
          onClick={(e) => {
            e.preventDefault();
            onStartEdit();
          }}
          className="h-9 rounded-full border border-slate-300/80 bg-white px-3 text-xs font-semibold text-[#0B57D0] shadow-2xs transition-colors hover:bg-blue-50/60 sm:h-10 sm:px-5 sm:text-sm"
          title="Chỉnh sửa các thông tin của chương trình"
        >
          <Edit3 className="mr-1.5 size-3.5 text-[#0B57D0] sm:mr-2 sm:size-4" />
          <span>Chỉnh sửa</span>
        </Button>
      )}

      {/* Menu thao tác */}
      {hasAnyAction && (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            className="flex h-9 items-center gap-1 rounded-full border border-slate-300/80 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none sm:h-10 sm:gap-1.5 sm:px-4 sm:text-sm"
            title="Danh sách thao tác"
            aria-label="Danh sách thao tác"
          >
            <MoreHorizontal className="size-4 text-slate-500" />
            <span className="hidden min-[380px]:inline">Thao tác</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            className="w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-md"
          >
            {canEditProgram && (
              <DropdownMenuItem
                disabled={statusPending}
                title={
                  isActive
                    ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                    : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
                }
                onClick={(e) => {
                  e.preventDefault();
                  onToggleStatus();
                }}
                className="text-drive-text-main rounded-xl px-3 py-2 text-sm"
              >
                {statusPending ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin text-slate-400" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : isActive ? (
                  <>
                    <PauseCircle className="text-drive-yellow-on-container size-4" />
                    <span>Tạm dừng chương trình</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="size-4 text-emerald-700" />
                    <span>Kích hoạt chương trình</span>
                  </>
                )}
              </DropdownMenuItem>
            )}
            {canCreateCycle && (
              <DropdownMenuItem
                disabled={!isActive}
                title={
                  isActive
                    ? 'Tạo đợt xét tuyển hoặc đánh giá mới cho chương trình này'
                    : 'Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt'
                }
                onClick={(e) => {
                  e.preventDefault();
                  router.push(`/dashboard/admission-cycles/new?programId=${program.id}`);
                }}
                className="text-drive-blue rounded-xl px-3 py-2 text-sm"
              >
                <CalendarPlus className="text-drive-blue size-4" />
                <span>Thêm đợt xét duyệt</span>
              </DropdownMenuItem>
            )}
            {canDeleteProgram && (
              <>
                <DropdownMenuSeparator className="my-1 border-slate-100" />
                <DropdownMenuItem
                  destructive
                  disabled={isActive || deletePending}
                  title={
                    isActive
                      ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
                      : 'Xóa vĩnh viễn chương trình và toàn bộ dữ liệu liên quan'
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    if (isActive) {
                      notification.warning('Hãy ngừng hoạt động chương trình trước khi xóa.');
                      return;
                    }
                    onDeleteProgram();
                  }}
                  className="rounded-xl px-3 py-2 text-sm text-rose-600"
                >
                  <Trash2 className="size-4 shrink-0 text-rose-600" />
                  <span>Xóa chương trình</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
