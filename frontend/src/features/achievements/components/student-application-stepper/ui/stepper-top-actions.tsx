'use client';

import { Eye, FileText, LoaderCircle, RotateCcw, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';

interface StepperTopActionsProps {
  activeTab: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  application: any;
  canReapply: boolean;
  cycleId: string;
  isRejected: boolean;
  isSupplementMode: boolean;
  onReapply: () => void;
  profileIsLoading: boolean;
  reapplyPending: boolean;
  requiresCriteriaResubmission: boolean;
  setActiveTab: (tab: 'CRITERIA_INFO' | 'APPLY_STEPPER') => void;
  statusPresentation: { badgeClassName: string; dotClassName: string; label: string };
  submitted: boolean;
}

// Cụm nút hành động trên header (xem hồ sơ / nộp / bổ sung / xét lại),
// tách từ student-application-stepper.tsx (không đổi UI).
export function StepperTopActions({
  activeTab,
  application,
  canReapply,
  cycleId,
  isRejected,
  isSupplementMode,
  onReapply,
  profileIsLoading,
  reapplyPending,
  requiresCriteriaResubmission,
  setActiveTab,
  statusPresentation,
  submitted,
}: StepperTopActionsProps) {
  const router = useRouter();

  const statusHeaderAction = submitted ? (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {application?.submissionMethod === 'PAPER' && (
        <span className="text-xs text-slate-500">
          Hình thức nộp: <strong className="text-slate-700">Hồ sơ giấy tại Khoa</strong>
          {application.paperReceivedAt && (
            <>
              {' ('}
              <strong className="text-slate-700">
                Đã tiếp nhận ngày{' '}
                {new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}
              </strong>
              {')'}
            </>
          )}
        </span>
      )}
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">Trạng thái hồ sơ:</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPresentation.badgeClassName}`}
        >
          <span className={`size-1.5 rounded-full ${statusPresentation.dotClassName}`} />
          {statusPresentation.label}
        </span>
      </div>
    </div>
  ) : null;

  const stepperTopActions =
    statusHeaderAction || (isRejected && canReapply) ? (
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {statusHeaderAction}
        {isRejected && canReapply && (
          <Button
            size="sm"
            disabled={reapplyPending}
            onClick={onReapply}
            className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
          >
            {reapplyPending ? (
              <LoaderCircle className="mr-1.5 size-4 animate-spin" />
            ) : (
              <RotateCcw className="mr-1.5 size-4" />
            )}
            Xét tuyển lại
          </Button>
        )}
      </div>
    ) : undefined;

  const topActions = profileIsLoading ? (
    <div className="flex items-center gap-2 text-xs text-slate-400">
      <LoaderCircle className="size-4 animate-spin" /> Đang kiểm tra thông tin...
    </div>
  ) : activeTab === 'CRITERIA_INFO' ? (
    <div className="flex shrink-0 flex-wrap items-center gap-3">
      {statusHeaderAction}
      <div className="flex flex-wrap items-center gap-2">
        {isRejected ? (
          <>
            <Button
              variant="outline"
              onClick={() => setActiveTab('APPLY_STEPPER')}
              className="cursor-pointer border-slate-300 font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
            >
              <Eye className="text-accent mr-1.5 size-4" /> Xem kết quả hồ sơ
            </Button>
            {canReapply && (
              <Button
                disabled={reapplyPending}
                onClick={onReapply}
                className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
              >
                {reapplyPending ? (
                  <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <RotateCcw className="mr-1.5 size-4" />
                )}
                Xét tuyển lại
              </Button>
            )}
          </>
        ) : (
          <Button
            onClick={() => {
              if (submitted && !isSupplementMode && !requiresCriteriaResubmission) {
                router.push(
                  `/dashboard/applications?id=${encodeURIComponent(application?.id || cycleId)}&cycleId=${encodeURIComponent(cycleId)}`,
                );
                return;
              }
              setActiveTab('APPLY_STEPPER');
            }}
            className={`cursor-pointer font-semibold text-white shadow-xs ${
              requiresCriteriaResubmission
                ? 'bg-orange-600 hover:bg-orange-700'
                : isSupplementMode
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-accent hover:bg-accent-strong'
            }`}
          >
            {requiresCriteriaResubmission ? (
              <>
                <FileText className="mr-2 size-4" /> Cập nhật tiêu chí & Nộp lại
              </>
            ) : isSupplementMode ? (
              <>
                <FileText className="mr-2 size-4" /> Bổ sung hồ sơ
              </>
            ) : submitted ? (
              <>
                <Send className="mr-2 size-4" /> Xem hồ sơ đã nộp
              </>
            ) : application?.id ? (
              <>
                <Send className="mr-2 size-4" /> Tiếp tục nộp hồ sơ
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" /> Nộp hồ sơ xét tuyển
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  ) : (
    stepperTopActions
  );

  return <>{topActions}</>;
}
