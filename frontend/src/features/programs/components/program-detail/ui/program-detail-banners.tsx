'use client';

import { AlertCircle, Award, Clock } from 'lucide-react';

interface ProgramDetailBannersProps {
  formError: string | null;
  isEditing: boolean;
  proposalDetail: any;
  proposalStatus: string;
}

// Banner lỗi form + thông báo phê duyệt, tách từ program-detail-view.tsx.
export function ProgramDetailBanners({
  formError,
  isEditing,
  proposalDetail,
  proposalStatus,
}: ProgramDetailBannersProps) {
  return (
    <>
      {isEditing && formError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2 text-xs font-medium text-rose-700 sm:text-sm"
        >
          {formError}
        </div>
      )}

      {/* Thông báo lý do điều chỉnh hoặc quyết định phê duyệt */}
      {!isEditing && proposalDetail && proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-purple-200 bg-purple-50/90 p-3.5 text-xs text-purple-900">
          <Clock className="mt-0.5 size-4 shrink-0 text-purple-600" />
          <div>
            <strong className="font-semibold">
              Ban Giám hiệu đã có ý kiến (
              {proposalDetail.proposal.rectorDecision === 'APPROVED'
                ? 'Phê duyệt'
                : 'Yêu cầu điều chỉnh'}
              ):
            </strong>
            <p className="mt-0.5 leading-relaxed text-slate-700">
              {proposalDetail.proposal.rectorNotes
                ? `Ý kiến BGH: ${proposalDetail.proposal.rectorNotes}. `
                : ''}
              Đang chờ Phòng Đào tạo chuyển trả kết quả chính thức cho đơn vị.
            </p>
          </div>
        </div>
      )}

      {!isEditing && proposalDetail && proposalStatus === 'REJECTED' && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <div>
            <strong className="font-semibold">Yêu cầu điều chỉnh danh sách:</strong>
            <p className="mt-0.5 leading-relaxed text-slate-700">
              {proposalDetail.proposal.academicAffairsReturnNotes
                ? `Ghi chú PĐT trả kết quả: ${proposalDetail.proposal.academicAffairsReturnNotes}. `
                : ''}
              {proposalDetail.proposal.rectorNotes ||
                proposalDetail.proposal.academicAffairsNotes ||
                'Vui lòng rà soát và cập nhật lại danh sách sinh viên theo ý kiến chỉ đạo.'}
            </p>
          </div>
        </div>
      )}
      {!isEditing &&
        proposalDetail &&
        proposalStatus === 'APPROVED_BY_RECTOR' &&
        proposalDetail.proposal.rectorDecisionNo && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
            <div className="flex items-center gap-2.5">
              <Award className="size-4.5 shrink-0 text-emerald-700" />
              <div>
                <strong>Quyết định phê duyệt của Ban Giám hiệu:</strong> Số{' '}
                <span className="font-mono font-bold text-emerald-800">
                  {proposalDetail.proposal.rectorDecisionNo}
                </span>{' '}
                • Người ký:{' '}
                <strong>{proposalDetail.proposal.rectorSignerName || 'Hiệu trưởng'}</strong>
                {proposalDetail.proposal.rectorDecisionDate
                  ? ` (${new Date(proposalDetail.proposal.rectorDecisionDate).toLocaleDateString('vi-VN')})`
                  : ''}
                {proposalDetail.proposal.rectorNotes && (
                  <span className="mt-0.5 block text-emerald-800 italic">
                    &quot;{proposalDetail.proposal.rectorNotes}&quot;
                  </span>
                )}
                {proposalDetail.proposal.academicAffairsReturnNotes && (
                  <span className="mt-0.5 block font-medium text-purple-900">
                    Ghi chú PĐT trả kết quả: {proposalDetail.proposal.academicAffairsReturnNotes}
                  </span>
                )}
              </div>
            </div>
            {proposalDetail.proposal.publishedAt && (
              <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
                Đã công bố chính thức
              </span>
            )}
          </div>
        )}
    </>
  );
}
