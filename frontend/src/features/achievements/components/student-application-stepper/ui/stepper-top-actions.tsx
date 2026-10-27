'use client';

import { ChevronDown, Eye, FileText, LoaderCircle, RotateCcw, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { buildSupplementGroups } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';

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
  const [showReviewerComment, setShowReviewerComment] = useState(false);
  const reviewerComment =
    typeof application?.decisionReason === 'string' ? application.decisionReason.trim() : '';
  // Nhóm nhận xét theo từng tiêu chí để sinh viên biết comment nào của tiêu
  // chí nào (thay vì 1 nhận xét chung + danh sách tên rời rạc).
  const supplementGroups = useMemo(
    () => buildSupplementGroups(application ?? null, []),
    [application],
  );
  const groupedComments = useMemo(
    () => new Set(supplementGroups.flatMap((group) => group.comments)),
    [supplementGroups],
  );
  const generalComment =
    reviewerComment && !groupedComments.has(reviewerComment) ? reviewerComment : '';

  useEffect(() => {
    if (!showReviewerComment) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowReviewerComment(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showReviewerComment]);

  const statusHeaderAction = submitted ? (
    <div className="flex flex-col flex-wrap gap-2 sm:flex-row sm:items-center sm:gap-3">
      {application?.submissionMethod === 'PAPER' && (
        <span className="text-xs text-slate-500">
          Hình thức nộp: <strong className="text-slate-700">Nộp giấy tại Khoa</strong>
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
        {reviewerComment ? (
          <div className="relative">
            <button
              type="button"
              title="Nhấp để xem nhận xét của giảng viên"
              aria-expanded={showReviewerComment}
              onClick={() => setShowReviewerComment((previous) => !previous)}
              className={`focus-visible:ring-accent/40 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-2xs transition outline-none hover:shadow-xs hover:brightness-95 focus-visible:ring-2 ${statusPresentation.badgeClassName}`}
            >
              <span className={`size-1.5 rounded-full ${statusPresentation.dotClassName}`} />
              {statusPresentation.label}
              <ChevronDown
                aria-hidden="true"
                className={`size-3 opacity-70 transition-transform duration-200 ${showReviewerComment ? 'rotate-180' : ''}`}
              />
            </button>
            {showReviewerComment && (
              <>
                <button
                  type="button"
                  aria-label="Đóng nhận xét của giảng viên"
                  onClick={() => setShowReviewerComment(false)}
                  className="fixed inset-0 z-10 cursor-default bg-transparent"
                />
                <div
                  role="note"
                  className="absolute top-full right-0 z-20 mt-1.5 max-h-[60vh] w-[calc(100vw-32px)] max-w-sm overflow-y-auto rounded-xl border border-amber-200 bg-white p-3.5 text-left break-words shadow-lg sm:w-80"
                >
                  {supplementGroups.length > 0 ? (
                    <>
                      <p className="text-[11px] font-bold text-amber-900">
                        Cần bổ sung ({supplementGroups.length}) tiêu chí:
                      </p>
                      <ul className="mt-1.5 space-y-1.5">
                        {supplementGroups.map((group) => (
                          <li
                            key={group.criterionCode}
                            className="rounded-md bg-amber-50 px-2 py-1.5"
                          >
                            <p className="text-xs font-bold text-amber-950">
                              {group.criterionName}
                            </p>
                            {group.comments.length > 0 ? (
                              <ul className="mt-0.5 space-y-0.5">
                                {group.comments.map((comment, index) => (
                                  <li
                                    key={`${group.criterionCode}-comment-${index}`}
                                    className="text-xs leading-relaxed text-slate-700"
                                  >
                                    “{comment}”
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              generalComment && (
                                <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                                  “{generalComment}”
                                </p>
                              )
                            )}
                          </li>
                        ))}
                      </ul>
                      {generalComment &&
                        supplementGroups.every((group) => group.comments.length > 0) && (
                          <div className="mt-2 border-t border-amber-100 pt-2">
                            <p className="text-[11px] font-bold text-amber-900">Nhận xét chung:</p>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                              “{generalComment}”
                            </p>
                          </div>
                        )}
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] font-bold text-amber-900">
                        {application?.status === 'REJECTED'
                          ? 'Lý do từ chối:'
                          : 'Nội dung cần bổ sung:'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-700">
                        {reviewerComment}
                      </p>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusPresentation.badgeClassName}`}
          >
            <span className={`size-1.5 rounded-full ${statusPresentation.dotClassName}`} />
            {statusPresentation.label}
          </span>
        )}
      </div>
    </div>
  ) : null;

  const stepperTopActions =
    statusHeaderAction || (isRejected && canReapply) ? (
      <div className="flex w-full shrink-0 flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3">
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
