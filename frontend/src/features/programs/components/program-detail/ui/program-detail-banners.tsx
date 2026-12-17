'use client';

import { AlertCircle, Clock } from 'lucide-react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';

interface ProgramDetailBannersProps {
  formError: string | null;
  hideAcademicAffairsReturnBanner?: boolean;
  isEditing: boolean;
  proposalDetail: any;
  proposalStatus: string;
}

// Banner thông báo chuẩn Google Material 3 (Tonal Containers)
export function ProgramDetailBanners({
  formError,
  hideAcademicAffairsReturnBanner = false,
  isEditing,
  proposalDetail,
  proposalStatus,
}: ProgramDetailBannersProps) {
  return (
    <>
      {isEditing && formError && (
        <DismissibleNotice
          role="alert"
          className="mt-4 rounded-2xl border border-rose-300/80 bg-rose-50 p-4 text-xs font-medium text-rose-800 sm:text-sm"
        >
          {formError}
        </DismissibleNotice>
      )}

      {/* Thông báo lý do điều chỉnh hoặc quyết định phê duyệt */}
      {!isEditing &&
        !hideAcademicAffairsReturnBanner &&
        proposalDetail &&
        proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
          <DismissibleNotice
            role="status"
            dismissKey={proposalDetail.cycle?.id}
            className="bg-drive-blue-container/60 text-drive-blue-on-container mt-4 flex items-start gap-3 rounded-2xl p-4 text-xs sm:text-sm"
          >
            <Clock className="text-drive-blue mt-0.5 size-4.5 shrink-0" />
            <div>
              <strong className="font-semibold">
                Ban Giám hiệu đã có ý kiến (
                {proposalDetail.proposal.rectorDecision === 'APPROVED'
                  ? 'Phê duyệt'
                  : 'Yêu cầu điều chỉnh'}
                ):
              </strong>
              <p className="text-drive-text-muted mt-1 leading-relaxed">
                {proposalDetail.proposal.rectorNotes
                  ? `Ý kiến Ban Giám hiệu: ${proposalDetail.proposal.rectorNotes}. `
                  : ''}
                Đang chờ Phòng Đào tạo chuyển trả kết quả chính thức cho đơn vị.
              </p>
            </div>
          </DismissibleNotice>
        )}

      {!isEditing && proposalDetail && proposalStatus === 'REJECTED' && (
        <DismissibleNotice
          role="alert"
          dismissKey={proposalDetail.cycle?.id}
          className="bg-drive-yellow-container text-drive-yellow-on-container mt-4 flex items-start gap-3 rounded-2xl p-4 text-xs sm:text-sm"
        >
          <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-amber-700" />
          <div>
            <strong className="font-semibold">Yêu cầu điều chỉnh danh sách:</strong>
            <p className="text-drive-text-muted mt-1 leading-relaxed">
              {proposalDetail.proposal.academicAffairsReturnNotes
                ? `Ghi chú Phòng Đào tạo: ${proposalDetail.proposal.academicAffairsReturnNotes}. `
                : ''}
              {proposalDetail.proposal.rectorNotes ||
                proposalDetail.proposal.academicAffairsNotes ||
                'Vui lòng rà soát và cập nhật lại danh sách sinh viên theo ý kiến chỉ đạo.'}
            </p>
          </div>
        </DismissibleNotice>
      )}
    </>
  );
}
