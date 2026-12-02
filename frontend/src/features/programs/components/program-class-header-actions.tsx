'use client';

import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  MaterialCampaignIcon,
  MaterialDownloadIcon,
  MaterialEditIcon,
  MaterialErrorIcon,
  MaterialEventIcon,
  MaterialMoreHorizIcon,
  MaterialSendIcon,
  MaterialVerifiedUserIcon,
} from '@/components/ui/material-icons';
import type {
  AdmissionCycle,
  CycleProposalDetail,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramClass } from '@/features/programs/types/programs.types';

export interface ProgramClassHeaderActionsProps {
  canManageClasses: boolean;
  currentClass?: ProgramClass;
  isAcademicAffairs: boolean;
  isAnnouncePending?: boolean;
  isPreparingExport: boolean;
  isSchoolLeadership: boolean;
  isStudent: boolean;
  isSubmitProposalPending?: boolean;
  onOpenAnnounceModal: () => void;
  onOpenEditClass: () => void;
  onOpenExportPdf: () => void | Promise<void>;
  onOpenForwardModal: () => void;
  onOpenRectorModal: () => void;
  onOpenRejectModal: () => void;
  onOpenReturnResultModal: () => void;
  onOpenSubmitProposalModal: () => void;
  primaryCycle?: AdmissionCycle | null;
  proposalDetail?: CycleProposalDetail | null;
  proposalStatus: CycleProposalStatus | string;
  studentsCount: number;
}

/**
 * Google Material 3 pill action toolbar for the class detail header.
 * Non-interactive workflow states are displayed as tonal chips in `ProgramClassHero`.
 */
export function ProgramClassHeaderActions({
  canManageClasses,
  currentClass,
  isAcademicAffairs,
  isAnnouncePending = false,
  isPreparingExport,
  isSchoolLeadership,
  isStudent,
  isSubmitProposalPending = false,
  onOpenAnnounceModal,
  onOpenEditClass,
  onOpenExportPdf,
  onOpenForwardModal,
  onOpenRectorModal,
  onOpenRejectModal,
  onOpenReturnResultModal,
  onOpenSubmitProposalModal,
  primaryCycle,
  proposalDetail,
  proposalStatus,
  studentsCount,
}: ProgramClassHeaderActionsProps) {
  const router = useRouter();

  const canGoToCycle = Boolean(primaryCycle && primaryCycle.status !== 'ENDED');
  const canEditClass = Boolean(canManageClasses && currentClass);
  const canAnnounceInitial = Boolean(
    !isStudent &&
    canManageClasses &&
    currentClass &&
    primaryCycle?.status !== 'ENDED' &&
    (proposalStatus === 'APPROVED_BY_RECTOR' || currentClass.isAnnounced) &&
    !currentClass.isAnnounced,
  );
  const canAnnounceAgain = Boolean(
    !isStudent &&
    canManageClasses &&
    currentClass &&
    primaryCycle?.status !== 'ENDED' &&
    (proposalStatus === 'APPROVED_BY_RECTOR' || currentClass.isAnnounced) &&
    currentClass.isAnnounced,
  );

  const hasDropdownActions = canEditClass || canGoToCycle || canAnnounceAgain;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
      {!isStudent ? (
        <>
          {/* Ban Giám hiệu */}
          {isSchoolLeadership && proposalStatus === 'SUBMITTED_TO_RECTOR' ? (
            <>
              <Button
                type="button"
                shape="pill"
                size="pill-sm"
                onClick={onOpenRectorModal}
                className="h-9 bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-800 sm:h-10 sm:px-5 sm:text-sm"
                title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
              >
                <MaterialVerifiedUserIcon className="size-4" />
                <span className="sm:hidden">Phê duyệt</span>
                <span className="hidden sm:inline">Phê duyệt danh sách</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                shape="pill"
                size="pill-sm"
                onClick={onOpenRejectModal}
                className="h-9 border-rose-300/90 bg-rose-50/70 px-3.5 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-10 sm:px-4 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                title="Yêu cầu điều chỉnh lại danh sách"
              >
                <MaterialErrorIcon className="size-4 text-rose-600 dark:text-rose-400" />
                <span className="sm:hidden">Điều chỉnh</span>
                <span className="hidden sm:inline">Yêu cầu điều chỉnh</span>
              </Button>
            </>
          ) : null}

          {/* Phòng Đào tạo (nếu không phải BGH) */}
          {isAcademicAffairs && !isSchoolLeadership ? (
            <>
              {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' ? (
                <>
                  <Button
                    type="button"
                    variant="drive-primary"
                    shape="pill"
                    size="pill"
                    onClick={onOpenForwardModal}
                    title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                  >
                    <MaterialVerifiedUserIcon className="size-4" />
                    <span className="sm:hidden">Trình BGH</span>
                    <span className="hidden sm:inline">Trình BGH phê duyệt</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    shape="pill"
                    size="pill-sm"
                    onClick={onOpenRejectModal}
                    className="h-9 border-rose-300/90 bg-rose-50/70 px-3.5 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 sm:h-10 sm:px-4 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                    title="Yêu cầu điều chỉnh lại danh sách"
                  >
                    <MaterialErrorIcon className="size-4 text-rose-600 dark:text-rose-400" />
                    <span className="sm:hidden">Điều chỉnh</span>
                    <span className="hidden sm:inline">Yêu cầu điều chỉnh</span>
                  </Button>
                </>
              ) : null}
              {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' ? (
                <Button
                  type="button"
                  shape="pill"
                  size="pill-sm"
                  onClick={onOpenReturnResultModal}
                  className="h-9 bg-purple-700 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-purple-800 sm:h-10 sm:px-5 sm:text-sm"
                  title="Phòng Đào tạo trả kết quả từ Ban Giám hiệu cho đơn vị phụ trách"
                >
                  <MaterialSendIcon className="size-4" />
                  <span className="sm:hidden">Trả kết quả</span>
                  <span className="hidden sm:inline">Trả kết quả cho đơn vị</span>
                </Button>
              ) : null}
            </>
          ) : null}

          {/* Khoa / Quản lý lớp */}
          {canManageClasses && !isSchoolLeadership && !isAcademicAffairs ? (
            proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED' ? (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill"
                onClick={onOpenSubmitProposalModal}
                disabled={
                  isSubmitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0
                }
                title={
                  (proposalDetail?.candidates?.length ?? 0) === 0
                    ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                    : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                }
              >
                <MaterialSendIcon className="size-4" />
                <span className="sm:hidden">Gửi PĐT</span>
                <span className="hidden sm:inline">Gửi danh sách lên PĐT</span>
              </Button>
            ) : null
          ) : null}

          {/* Nút Công bố danh sách lớp (khi chưa công bố) */}
          {canAnnounceInitial ? (
            <Button
              type="button"
              shape="pill"
              size="pill-sm"
              onClick={onOpenAnnounceModal}
              disabled={isAnnouncePending || studentsCount === 0}
              className="h-9 bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-800 sm:h-10 sm:px-5 sm:text-sm"
            >
              <MaterialCampaignIcon className="size-4" />
              <span className="sm:hidden">Công bố</span>
              <span className="hidden sm:inline">Công bố danh sách lớp</span>
            </Button>
          ) : null}
        </>
      ) : null}

      {/* Nút Xuất danh sách lớp */}
      {currentClass ? (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill"
          onClick={() => void onOpenExportPdf()}
          disabled={isPreparingExport || studentsCount === 0}
          className="px-3.5 sm:px-4.5"
        >
          <MaterialDownloadIcon className="text-drive-blue size-4 dark:text-blue-300" />
          <span className="sm:hidden">{isPreparingExport ? 'Đang tải...' : 'Xuất DS'}</span>
          <span className="hidden sm:inline">
            {isPreparingExport ? 'Đang chuẩn bị...' : 'Xuất danh sách lớp'}
          </span>
        </Button>
      ) : null}

      {/* Menu dropdown gom nhóm các tác vụ phụ & quản trị */}
      {hasDropdownActions ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            className="border-line-strong bg-drive-surface text-fg hover:bg-surface-2 dark:hover:bg-surface-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-2xs transition-colors outline-none sm:h-10 sm:px-4 sm:text-sm"
          >
            <MaterialMoreHorizIcon className="size-4 text-slate-500 dark:text-neutral-400" />
            <span>Thao tác</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            className="w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
          >
            {canEditClass ? (
              <DropdownMenuItem
                onClick={onOpenEditClass}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <MaterialEditIcon className="size-4 text-slate-500 dark:text-neutral-400" />
                <span>Tùy chỉnh thông tin</span>
              </DropdownMenuItem>
            ) : null}

            {canGoToCycle && primaryCycle ? (
              <DropdownMenuItem
                onClick={() =>
                  router.push(`/dashboard/admission-cycles/${primaryCycle.id}/applications`)
                }
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <MaterialEventIcon className="size-4 text-slate-500 dark:text-neutral-400" />
                <span>Đi đến đợt xét tuyển</span>
              </DropdownMenuItem>
            ) : null}

            {canAnnounceAgain ? (
              <>
                {canEditClass || canGoToCycle ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  onClick={onOpenAnnounceModal}
                  disabled={isAnnouncePending}
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm"
                >
                  <MaterialCampaignIcon className="text-drive-blue size-4 dark:text-blue-300" />
                  <span>Gửi lại thông báo</span>
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}
