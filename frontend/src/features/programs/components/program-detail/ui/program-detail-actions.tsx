'use client';

import {
  CalendarPlus,
  CheckCircle,
  Clock,
  Edit,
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

// Cụm nút phê duyệt theo vai trò + menu thao tác, tách từ program-detail-view.tsx.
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
      <div key="edit-mode-actions" className="flex shrink-0 items-center gap-2">
        <Button
          key="btn-edit-cancel"
          type="button"
          variant="outline"
          disabled={isSaving}
          onClick={(e) => {
            e.preventDefault();
            onCancelEdit();
          }}
          className="h-8.5 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
        >
          Hủy
        </Button>
        <Button
          key="btn-edit-save-submit"
          type="button"
          disabled={isSaving}
          onClick={onSaveEdit}
          className="bg-accent hover:bg-accent-strong h-8.5 px-3.5 text-xs font-semibold text-white shadow-2xs sm:h-9 sm:px-4 sm:text-sm"
        >
          {isSaving && <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />}
          {isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
        </Button>
      </div>
    );
  }

  return (
    <div key="view-mode-actions" className="flex shrink-0 items-center gap-2">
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
                        className="h-8.5 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 sm:h-9"
                        title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
                      >
                        <ShieldCheck className="mr-1.5 size-4" />
                        Phê duyệt danh sách
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onRejectModal}
                        className="h-8.5 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-9"
                        title="Yêu cầu điều chỉnh lại danh sách"
                      >
                        <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                        Yêu cầu điều chỉnh
                      </Button>
                    </>
                  )}
                  {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-8.5 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-2xs sm:h-9"
                      title="Đang chờ Phòng Đào tạo thẩm định và trình lên Ban Giám hiệu"
                    >
                      <Clock className="mr-1.5 size-4 text-amber-600" />
                      Chờ PĐT thẩm định
                    </Button>
                  )}
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-8.5 cursor-not-allowed border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-800 shadow-2xs sm:h-9"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
                    >
                      <Clock className="mr-1.5 size-4 text-purple-600" />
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
                        className="h-8.5 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700 sm:h-9"
                        title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                      >
                        <FileCheck className="mr-1.5 size-4" />
                        Trình BGH phê duyệt
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={onRejectModal}
                        className="h-8.5 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-9"
                        title="Yêu cầu điều chỉnh lại danh sách"
                      >
                        <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                        Yêu cầu điều chỉnh
                      </Button>
                    </>
                  )}
                  {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-8.5 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-2xs sm:h-9"
                      title="Đã trình Ban Giám hiệu, đang chờ BGH phê duyệt"
                    >
                      <Clock className="mr-1.5 size-4 text-amber-600" />
                      Đã trình BGH (Chờ duyệt)
                    </Button>
                  )}
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={onReturnResultModal}
                      className="h-8.5 bg-purple-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-purple-700 sm:h-9"
                      title="Phòng Đào tạo trả kết quả cho đơn vị quản lý chương trình"
                    >
                      <Send className="mr-1.5 size-4" />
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
                      className="h-8.5 cursor-not-allowed border border-purple-200 bg-purple-50 px-3 text-xs font-semibold text-purple-800 shadow-2xs sm:h-9"
                      title="Ban Giám hiệu đã có ý kiến, đang chờ Phòng Đào tạo trả kết quả"
                    >
                      <Clock className="mr-1.5 size-4 text-purple-600" />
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
                      className="bg-accent hover:bg-accent-strong h-8.5 px-3 text-xs font-semibold text-white shadow-2xs sm:h-9"
                      title={
                        (proposalDetail?.candidates?.length ?? 0) === 0
                          ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                          : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                      }
                    >
                      <Send className="mr-1.5 size-4" />
                      Gửi danh sách lên phòng đào tạo
                    </Button>
                  ) : proposalStatus === 'APPROVED_BY_RECTOR' ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-8.5 cursor-not-allowed border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 shadow-2xs sm:h-9"
                    >
                      <CheckCircle className="mr-1.5 size-4 text-emerald-600" />
                      {proposalDetail?.proposal?.publishedAt
                        ? 'Đã công bố quyết định'
                        : 'BGH đã phê duyệt'}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="h-8.5 cursor-not-allowed border border-slate-200 bg-slate-100 px-3 text-xs font-semibold text-slate-500 shadow-2xs sm:h-9"
                      title="Danh sách đã được gửi lên Phòng Đào tạo (Đang đợi duyệt)"
                    >
                      <Clock className="mr-1.5 size-4 text-slate-500" />
                      Đang đợi duyệt
                    </Button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}

      {canEditProgram && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={(e) => {
            e.preventDefault();
            onStartEdit();
          }}
          className="h-8.5 border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9"
          title="Chỉnh sửa thông tin, mã chương trình, năm học hoặc cán bộ phụ trách"
        >
          <Edit className="mr-1.5 size-4 text-slate-500" />
          <span>Chỉnh sửa</span>
        </Button>
      )}

      {hasAnyAction && (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            className="flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none sm:h-9"
            title="Danh sách thao tác"
            aria-label="Danh sách thao tác"
          >
            <MoreHorizontal className="size-3.5 text-slate-500" />
            <span>Thao tác</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-56">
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
              >
                {statusPending ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin text-slate-400" />
                    <span>Đang cập nhật...</span>
                  </>
                ) : isActive ? (
                  <>
                    <PauseCircle className="size-4 text-amber-600" />
                    <span>Tạm dừng chương trình</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="size-4 text-emerald-600" />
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
              >
                <CalendarPlus className="text-primary size-4" />
                <span>Thêm đợt xét duyệt</span>
              </DropdownMenuItem>
            )}
            {canDeleteProgram && (
              <>
                <DropdownMenuSeparator />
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
