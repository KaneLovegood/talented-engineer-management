'use client';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  MaterialErrorIcon,
  MaterialInfoIcon,
  MaterialWarningIcon,
} from '@/components/ui/material-icons';
import type { CycleProposalDetail } from '@/features/admission-cycles/types/admission-cycle.types';

interface ProgramClassBannersProps {
  canManageClasses: boolean;
  proposalDetail?: CycleProposalDetail | null;
  proposalStatus: string;
  unapprovedCount: number;
}

/** Tonal Google M3 status banners for proposal review notes and promotion retention warnings. */
export function ProgramClassBanners({
  canManageClasses,
  proposalDetail,
  proposalStatus,
  unapprovedCount,
}: ProgramClassBannersProps) {
  const showWaitingReturn =
    Boolean(proposalDetail) && proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN';
  const showRejected = Boolean(proposalDetail) && proposalStatus === 'REJECTED';
  const showUnapproved = canManageClasses && unapprovedCount > 0;

  if (!showWaitingReturn && !showRejected && !showUnapproved) {
    return null;
  }

  return (
    <div className="space-y-3">
      {showWaitingReturn && proposalDetail ? (
        <DismissibleNotice
          role="status"
          dismissKey={proposalDetail.cycle.id}
          className="border-drive-blue/30 bg-drive-blue-container/60 text-drive-blue-on-container flex items-start gap-3 rounded-2xl border p-3.5 text-xs sm:p-4 sm:text-sm dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-200"
        >
          <MaterialInfoIcon className="text-drive-blue mt-0.5 size-4.5 shrink-0 dark:text-blue-300" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold">
              Ban Giám hiệu đã có ý kiến (
              {proposalDetail.proposal.rectorDecision === 'APPROVED'
                ? 'Đồng ý phê duyệt'
                : 'Yêu cầu điều chỉnh'}
              ):
            </p>
            {proposalDetail.proposal.rectorNotes ? (
              <p className="text-drive-text-muted leading-relaxed">
                {proposalDetail.proposal.rectorNotes}
              </p>
            ) : null}
            <p className="text-drive-blue text-[11px] font-medium dark:text-blue-300">
              Đang chờ Phòng Đào tạo hoàn tất thủ tục và trả kết quả chính thức cho đơn vị.
            </p>
          </div>
        </DismissibleNotice>
      ) : null}

      {showRejected && proposalDetail ? (
        <DismissibleNotice
          role="alert"
          dismissKey={proposalDetail.cycle.id}
          className="flex items-start gap-3 rounded-2xl border border-rose-200/90 bg-rose-50/90 p-3.5 text-xs text-rose-900 sm:p-4 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <MaterialErrorIcon className="mt-0.5 size-4.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div className="min-w-0 space-y-0.5">
            <p className="font-semibold">Yêu cầu điều chỉnh danh sách trúng tuyển:</p>
            <p className="leading-relaxed text-slate-700 dark:text-neutral-300">
              {proposalDetail.proposal.academicAffairsReturnNotes ||
                proposalDetail.proposal.rectorNotes ||
                proposalDetail.proposal.academicAffairsNotes ||
                'Vui lòng rà soát và cập nhật lại danh sách sinh viên theo ý kiến chỉ đạo.'}
            </p>
          </div>
        </DismissibleNotice>
      ) : null}

      {showUnapproved ? (
        <DismissibleNotice
          role="status"
          dismissKey={unapprovedCount}
          className="bg-drive-yellow-container text-drive-yellow-on-container flex items-start gap-3 rounded-2xl border border-amber-300/80 p-3.5 text-xs sm:p-4 sm:text-sm dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <MaterialWarningIcon className="mt-0.5 size-4.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="min-w-0 leading-relaxed">
            <strong className="font-semibold">
              {unapprovedCount} sinh viên chưa lên lớp ở đợt xét gần nhất:
            </strong>{' '}
            <span className="text-slate-700 dark:text-neutral-300">
              Các sinh viên không đạt hoặc chưa nộp hồ sơ vẫn được giữ lại lớp hiện tại và chỉ không
              xét lên lớp năm tiếp theo.
            </span>
          </p>
        </DismissibleNotice>
      ) : null}
    </div>
  );
}
