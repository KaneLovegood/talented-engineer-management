'use client';

import {
  Bell,
  BellRing,
  CalendarDays,
  Clock,
  Edit,
  FileCheck,
  FileDown,
  MoreHorizontal,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type {
  AdmissionCycle,
  CycleProposalDetail,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramClass } from '@/features/programs/types/programs.types';

export interface ProgramClassHeaderActionsProps {
  isStudent: boolean;
  isSchoolLeadership: boolean;
  isAcademicAffairs: boolean;
  canManageClasses: boolean;
  proposalStatus: CycleProposalStatus | string;
  proposalDetail?: CycleProposalDetail | null;
  currentClass?: ProgramClass;
  primaryCycle?: AdmissionCycle | null;
  studentsCount: number;
  unapprovedStudentsCount: number;
  isPreparingExport: boolean;
  isSubmitProposalPending?: boolean;
  isAnnouncePending?: boolean;
  isUnassignPending?: boolean;
  onOpenSubmitProposalModal: () => void;
  onOpenForwardModal: () => void;
  onOpenRectorModal: () => void;
  onOpenRejectModal: () => void;
  onOpenReturnResultModal: () => void;
  onOpenAnnounceModal: () => void;
  onOpenExportPdf: () => void | Promise<void>;
  onOpenUnassignModal: () => void;
  onOpenEditClass: () => void;
}

export function ProgramClassHeaderActions({
  isStudent,
  isSchoolLeadership,
  isAcademicAffairs,
  canManageClasses,
  proposalStatus,
  proposalDetail,
  currentClass,
  primaryCycle,
  studentsCount,
  unapprovedStudentsCount,
  isPreparingExport,
  isSubmitProposalPending = false,
  isAnnouncePending = false,
  isUnassignPending = false,
  onOpenSubmitProposalModal,
  onOpenForwardModal,
  onOpenRectorModal,
  onOpenRejectModal,
  onOpenReturnResultModal,
  onOpenAnnounceModal,
  onOpenExportPdf,
  onOpenUnassignModal,
  onOpenEditClass,
}: ProgramClassHeaderActionsProps) {
  const router = useRouter();

  const canGoToCycle = Boolean(primaryCycle && primaryCycle.status !== 'ENDED');
  const canEditClass = Boolean(canManageClasses && currentClass);
  const canAnnounceAgain = Boolean(
    canManageClasses &&
    currentClass &&
    primaryCycle?.status !== 'ENDED' &&
    (proposalStatus === 'APPROVED_BY_RECTOR' || currentClass.isAnnounced) &&
    currentClass.isAnnounced,
  );
  const hasUnapprovedStudents = Boolean(
    canManageClasses && currentClass && unapprovedStudentsCount > 0,
  );

  const hasDropdownActions =
    canEditClass || canGoToCycle || canAnnounceAgain || hasUnapprovedStudents;

  return (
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
                    onClick={onOpenRectorModal}
                    className="h-8 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                    title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Phê duyệt danh sách
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenRejectModal}
                    className="h-8 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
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
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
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
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                  title="Đã cho ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
                >
                  <Clock className="mr-1.5 size-4 text-amber-600" />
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
                    onClick={onOpenForwardModal}
                    className="h-8 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                    title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                  >
                    <FileCheck className="mr-1.5 size-4" />
                    Trình BGH phê duyệt
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenRejectModal}
                    className="h-8 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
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
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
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
                  onClick={onOpenReturnResultModal}
                  className="h-8 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                  title="Phòng Đào tạo trả kết quả từ Ban Giám hiệu cho đơn vị phụ trách"
                >
                  <FileCheck className="mr-1.5 size-4" />
                  Trả kết quả cho đơn vị
                </Button>
              )}
            </>
          )}

          {/* Khoa / Quản lý lớp */}
          {canManageClasses && !isSchoolLeadership && !isAcademicAffairs && (
            <>
              {(proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') && (
                <Button
                  type="button"
                  size="sm"
                  onClick={onOpenSubmitProposalModal}
                  disabled={
                    isSubmitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0
                  }
                  className="bg-accent hover:bg-accent-strong text-accent-on h-8 px-3 text-xs font-semibold shadow-xs"
                  title={
                    (proposalDetail?.candidates?.length ?? 0) === 0
                      ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                      : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                  }
                >
                  <Send className="mr-1.5 size-4" />
                  Gửi danh sách lên PĐT
                </Button>
              )}
              {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <Button
                  type="button"
                  size="sm"
                  disabled
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                  title="Đang chờ Phòng Đào tạo thẩm định"
                >
                  <Clock className="mr-1.5 size-4 text-amber-600" />
                  Chờ PĐT thẩm định
                </Button>
              )}
              {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                <Button
                  type="button"
                  size="sm"
                  disabled
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                  title="Phòng Đào tạo đã trình Ban Giám hiệu xem xét"
                >
                  <Clock className="mr-1.5 size-4 text-amber-600" />
                  Đang chờ BGH duyệt
                </Button>
              )}
              {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                <Button
                  type="button"
                  size="sm"
                  disabled
                  className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                  title="Ban Giám hiệu đã có ý kiến, chờ Phòng Đào tạo trả kết quả"
                >
                  <Clock className="mr-1.5 size-4 text-amber-600" />
                  Chờ PĐT trả kết quả
                </Button>
              )}
            </>
          )}

          {/* Nút Công bố danh sách lớp học (khi chưa công bố) */}
          {canManageClasses &&
            currentClass &&
            primaryCycle?.status !== 'ENDED' &&
            (proposalStatus === 'APPROVED_BY_RECTOR' || currentClass.isAnnounced) &&
            !currentClass.isAnnounced && (
              <Button
                type="button"
                onClick={onOpenAnnounceModal}
                disabled={isAnnouncePending || studentsCount === 0}
                className="h-8 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                <Bell className="mr-1.5 size-3.5" /> Công bố danh sách lớp
              </Button>
            )}
        </>
      )}

      {/* Nút Xuất danh sách lớp */}
      {currentClass && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void onOpenExportPdf()}
          disabled={isPreparingExport || studentsCount === 0}
          className="border-line-strong bg-drive-surface text-fg hover:bg-surface-2 dark:hover:bg-surface-3 h-8 px-3 text-xs font-semibold shadow-xs"
        >
          <FileDown className="text-fg-muted mr-1.5 size-3.5" />
          {isPreparingExport ? 'Đang chuẩn bị...' : 'Xuất danh sách lớp'}
        </Button>
      )}

      {/* Menu dropdown gom nhóm các tác vụ phụ & quản trị */}
      {hasDropdownActions && (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            className="border-line-strong bg-drive-surface text-fg hover:bg-surface-2 dark:hover:bg-surface-3 flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-xs transition-colors focus:outline-none"
          >
            <MoreHorizontal className="size-3.5 text-slate-500" />
            <span>Thao tác</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-56 p-1.5">
            {canEditClass && (
              <DropdownMenuItem onClick={onOpenEditClass}>
                <Edit className="size-4 text-slate-500" />
                <span>Tùy chỉnh thông tin</span>
              </DropdownMenuItem>
            )}

            {canGoToCycle && (
              <DropdownMenuItem
                onClick={() =>
                  router.push(`/dashboard/admission-cycles/${primaryCycle!.id}/applications`)
                }
              >
                <CalendarDays className="size-4 text-slate-500" />
                <span>Đi đến đợt xét tuyển</span>
              </DropdownMenuItem>
            )}

            {canAnnounceAgain && (
              <DropdownMenuItem onClick={onOpenAnnounceModal} disabled={isAnnouncePending}>
                <BellRing className="size-4 text-slate-500" />
                <span>Gửi lại thông báo</span>
              </DropdownMenuItem>
            )}

            {hasUnapprovedStudents && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  destructive
                  onClick={onOpenUnassignModal}
                  disabled={isUnassignPending}
                >
                  <UserMinus className="size-4 text-rose-600" />
                  <span>Loại SV không đạt ({unapprovedStudentsCount})</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );
}
