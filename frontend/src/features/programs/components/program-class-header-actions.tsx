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
  MaterialEditIcon,
  MaterialEventIcon,
  MaterialMoreVertIcon,
  MaterialSendIcon,
} from '@/components/ui/material-icons';
import type {
  AdmissionCycle,
  CycleProposalDetail,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramClass } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

export interface ProgramClassHeaderActionsProps {
  canManageClasses: boolean;
  canSubmitProposal?: boolean;
  currentClass?: ProgramClass;
  isAcademicAffairs?: boolean;
  isAnnouncePending?: boolean;
  isSchoolLeadership?: boolean;
  isStudent: boolean;
  isSubmitProposalPending?: boolean;
  isSystemAdmin?: boolean;
  onOpenAnnounceModal: () => void;
  onOpenEditClass: () => void;
  onOpenForwardModal?: () => void;
  onOpenRectorModal?: () => void;
  onOpenRejectModal?: () => void;
  onOpenReturnResultModal?: () => void;
  onOpenSubmitProposalModal: () => void;
  primaryCycle?: AdmissionCycle | null;
  proposalDetail?: CycleProposalDetail | null;
  proposalStatus: CycleProposalStatus | string;
  studentsCount: number;
}

/**
 * Google Drive M3 header action bar for class detail:
 * - Desktop (`lg+`): all actions displayed directly inline (no overflow menu needed), primary CTA anchored on the right.
 * - Tablet & mobile (`< lg`): primary CTA stays inline; secondary management links fold into a compact `⋮` button so the header stays a single crisp row.
 */
export function ProgramClassHeaderActions({
  canManageClasses,
  canSubmitProposal = canManageClasses,
  currentClass,
  isAnnouncePending = false,
  isStudent,
  isSubmitProposalPending = false,
  isSystemAdmin = false,
  onOpenAnnounceModal,
  onOpenEditClass,
  onOpenSubmitProposalModal,
  primaryCycle,
  proposalDetail,
  proposalStatus,
  studentsCount,
}: ProgramClassHeaderActionsProps) {
  const router = useRouter();

  const canGoToCycle = Boolean(primaryCycle && primaryCycle.status !== 'ENDED');
  const canEditClass = Boolean(canManageClasses && currentClass);
  const canActAsFaculty = isSystemAdmin || canSubmitProposal;
  const hasProposalCycle = Boolean(primaryCycle);

  const canSubmitDraft =
    !isStudent &&
    hasProposalCycle &&
    canActAsFaculty &&
    (proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED');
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

  const hasPrimaryWorkflow = canSubmitDraft || canAnnounceInitial;

  const secondaryCount = Number(canEditClass) + Number(canGoToCycle) + Number(canAnnounceAgain);
  const hasAnyAction = hasPrimaryWorkflow || secondaryCount > 0;
  if (!hasAnyAction) {
    return null;
  }

  // Nếu chỉ có đúng 1 nút phụ và không có nút quy trình chính, hiện trực tiếp ở mọi kích thước màn hình.
  const keepSingleSecondaryInline = !hasPrimaryWorkflow && secondaryCount === 1;
  const foldSecondaryOnCompact = secondaryCount > 0 && !keepSingleSecondaryInline;
  const secondaryInlineClass = keepSingleSecondaryInline ? 'inline-flex' : 'hidden lg:inline-flex';
  const compactMenuVisibilityClass = foldSecondaryOnCompact ? 'inline-flex lg:hidden' : null;

  return (
    <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
      {/* 1. Các nút quản lý & điều hướng: hiện trực tiếp trên desktop (lg+), thu gọn vào menu ở mobile/tablet */}
      {canGoToCycle && primaryCycle ? (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill"
          onClick={() => router.push(`/dashboard/admission-cycles/${primaryCycle.id}/applications`)}
          className={cn(secondaryInlineClass, 'px-3.5 sm:px-4')}
          title="Xem danh sách hồ sơ của đợt xét tuyển"
        >
          <MaterialEventIcon className="text-fg-muted size-4" />
          <span>Xem đợt xét tuyển</span>
        </Button>
      ) : null}

      {canEditClass ? (
        <Button
          type="button"
          variant="drive-outline-accent"
          shape="pill"
          size="pill"
          onClick={onOpenEditClass}
          className={cn(secondaryInlineClass, 'px-3.5 sm:px-4')}
          title="Chỉnh sửa thông tin lớp học"
        >
          <MaterialEditIcon className="size-4" />
          <span>Chỉnh sửa</span>
        </Button>
      ) : null}

      {canAnnounceAgain ? (
        <Button
          type="button"
          variant="drive-outline"
          shape="pill"
          size="pill"
          disabled={isAnnouncePending}
          onClick={onOpenAnnounceModal}
          className={cn(secondaryInlineClass, 'px-3.5 sm:px-4')}
          title="Gửi lại thông báo danh sách lớp cho sinh viên"
        >
          <MaterialCampaignIcon className="text-drive-blue size-4 dark:text-blue-300" />
          <span>Gửi lại thông báo</span>
        </Button>
      ) : null}

      {/* 2. Hành động quy trình lớp học (đơn vị quản lý gửi danh sách & công bố lớp) */}
      {canSubmitDraft ? (
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill"
          onClick={onOpenSubmitProposalModal}
          disabled={isSubmitProposalPending || (proposalDetail?.candidates?.length ?? 0) === 0}
          className="px-3.5 sm:px-4.5"
          title={
            (proposalDetail?.candidates?.length ?? 0) === 0
              ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
              : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
          }
        >
          <MaterialSendIcon className="size-4" />
          <span>Gửi Phòng Đào tạo</span>
        </Button>
      ) : null}

      {canAnnounceInitial ? (
        <Button
          type="button"
          shape="pill"
          size="pill"
          onClick={onOpenAnnounceModal}
          disabled={isAnnouncePending || studentsCount === 0}
          className="bg-emerald-700 px-3.5 text-white hover:bg-emerald-800 sm:px-4.5"
          title="Công bố danh sách lớp học chính thức đến sinh viên"
        >
          <MaterialCampaignIcon className="size-4" />
          <span>Công bố lớp</span>
        </Button>
      ) : null}

      {/* 4. Menu tràn gọn chỉ xuất hiện trên mobile/tablet (< lg) khi cần thu gọn nút phụ */}
      {compactMenuVisibilityClass ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            aria-label="Thao tác khác"
            title="Thao tác khác"
            className={cn(
              compactMenuVisibilityClass,
              'border-line-strong/85 bg-drive-surface text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/35 data-[popup-open]:border-line-strong data-[popup-open]:bg-surface-2 data-[popup-open]:text-fg dark:hover:bg-surface-3 size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border shadow-2xs transition-colors outline-none focus-visible:ring-2 sm:size-10',
            )}
          >
            <MaterialMoreVertIcon className="size-4.5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            sideOffset={8}
            className="border-line/80 bg-drive-surface w-56 rounded-2xl p-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.10)] dark:border-neutral-700/90 dark:bg-[#1e1f20] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          >
            {foldSecondaryOnCompact && canEditClass ? (
              <DropdownMenuItem
                onClick={onOpenEditClass}
                className="min-h-10 gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium sm:min-h-9"
              >
                <MaterialEditIcon className="text-fg-muted size-4.5 shrink-0" />
                <span>Chỉnh sửa</span>
              </DropdownMenuItem>
            ) : null}

            {foldSecondaryOnCompact && canGoToCycle && primaryCycle ? (
              <DropdownMenuItem
                onClick={() =>
                  router.push(`/dashboard/admission-cycles/${primaryCycle.id}/applications`)
                }
                className="min-h-10 gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium sm:min-h-9"
              >
                <MaterialEventIcon className="text-fg-muted size-4.5 shrink-0" />
                <span>Xem đợt xét tuyển</span>
              </DropdownMenuItem>
            ) : null}

            {foldSecondaryOnCompact && canAnnounceAgain ? (
              <>
                {canEditClass || canGoToCycle ? <DropdownMenuSeparator /> : null}
                <DropdownMenuItem
                  onClick={onOpenAnnounceModal}
                  disabled={isAnnouncePending}
                  className="min-h-10 gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium sm:min-h-9"
                >
                  <MaterialCampaignIcon className="text-drive-blue size-4.5 shrink-0 dark:text-blue-300" />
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
