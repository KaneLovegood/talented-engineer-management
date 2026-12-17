'use client';

import { AlertCircle, Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';

interface StepperFeedbackAlertsProps {
  application: any;
  canReapplyPanel: boolean;
  cycleClosed: boolean;
  cycleType?: string;
  isRejected: boolean;
  isSupplementMode: boolean;
  onEditSubmitted: () => void;
}

/**
 * Hiển thị cảnh báo đóng đợt, yêu cầu bổ sung và kết quả không đạt (theo đúng loại đợt)
 * ở phía trên biểu mẫu hồ sơ sinh viên.
 */
export function StepperFeedbackAlerts({
  application,
  canReapplyPanel,
  cycleClosed,
  cycleType,
  isRejected,
  isSupplementMode,
  onEditSubmitted,
}: StepperFeedbackAlertsProps) {
  const feedbackReason =
    (typeof application?.decisionReason === 'string' ? application.decisionReason.trim() : '') ||
    (typeof application?.reviewerComment === 'string' ? application.reviewerComment.trim() : '');

  return (
    <>
      {cycleClosed && (
        <DismissibleNotice
          role="alert"
          className="border-danger-soft bg-danger-soft text-danger flex gap-2 rounded-lg border p-3 text-sm"
        >
          <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
          Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ xem.
        </DismissibleNotice>
      )}

      {isSupplementMode && !cycleClosed && feedbackReason && (
        <DismissibleNotice
          role="alert"
          dismissKey={application?.id}
          className="flex gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3.5 text-sm text-orange-900 dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-100"
        >
          <AlertCircle
            aria-hidden="true"
            className="size-5 shrink-0 text-orange-600 dark:text-orange-400"
          />
          <div className="rounded-lg border border-orange-200 bg-white/80 p-2.5 text-xs text-orange-950 dark:border-orange-500/30 dark:bg-orange-950/60 dark:text-orange-100">
            <strong>Nhận xét từ Hội đồng:</strong> {feedbackReason}
          </div>
        </DismissibleNotice>
      )}

      {isRejected && (
        <DismissibleNotice
          role="alert"
          dismissKey={application?.id}
          className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100"
        >
          <AlertCircle
            aria-hidden="true"
            className="size-5 shrink-0 text-rose-600 dark:text-rose-400"
          />
          <div className="flex-1">
            {cycleType === 'PROMOTION' ? (
              <>
                <span className="font-semibold">Chưa đạt điều kiện xét lên lớp:</span> Bạn vẫn được
                giữ lại lớp hiện tại và tiếp tục học, chỉ chưa được xét lên lớp năm tiếp theo ở đợt
                này.
                {canReapplyPanel ? ' Bạn có thể chỉnh sửa và nộp lại trong thời hạn quy định.' : ''}
              </>
            ) : cycleType === 'COMPLETION' ? (
              <>
                <span className="font-semibold">Chưa đạt điều kiện xét hoàn thành:</span> Hồ sơ của
                bạn chưa đạt điều kiện hoàn thành chương trình ở đợt này. Trạng thái lớp hiện tại
                vẫn được giữ nguyên để theo dõi ở đợt tiếp theo.
              </>
            ) : (
              <>
                <span className="font-semibold">Hồ sơ xét tuyển không đạt yêu cầu:</span> Hồ sơ của
                bạn không đạt điều kiện xét tuyển ở đợt này. Bạn có thể xét tuyển lại trong thời
                gian nhận hồ sơ hoặc theo dõi các đợt xét tuyển tiếp theo.
              </>
            )}
            {feedbackReason && (
              <div className="mt-2 rounded-lg border border-rose-200 bg-white/80 p-2.5 text-xs text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/60 dark:text-rose-100">
                <strong>Nhận xét từ Hội đồng:</strong> {feedbackReason}
              </div>
            )}
            {canReapplyPanel && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={onEditSubmitted}
                  className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
                >
                  <Pencil className="mr-1.5 size-4" />
                  Chỉnh sửa & nộp lại hồ sơ
                </Button>
                <span className="text-xs text-rose-700 dark:text-rose-200/90">
                  (Nộp lại trên cùng hồ sơ, kết quả cũ được giữ trong lịch sử)
                </span>
              </div>
            )}
          </div>
        </DismissibleNotice>
      )}
    </>
  );
}
