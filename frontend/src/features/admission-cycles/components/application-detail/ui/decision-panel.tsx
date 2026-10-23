'use client';

import { CheckCircle2, ChevronLeft, LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

interface DecisionPanelProps {
  acceptScore: number;
  autoScore: number;
  comment: string;
  currentReviewStatus?: string | null;
  decisionBusy: string | null;
  isAutoScored?: boolean;
  isDecisionDisabled: boolean;
  maxScore: number;
  onAcceptScoreChange: (value: number) => void;
  onCommentChange: (value: string) => void;
  onConfirmAccept: () => void;
  onConfirmReject: () => void;
  onConfirmSupplement: () => void;
  onMenuDecision: (decision: 'APPROVED' | 'REJECTED') => void;
  onPanelBack: () => void;
  onPanelMenu: () => void;
  onRejectView: () => void;
  onSupplementView: () => void;
  panelView: 'menu' | 'accept' | 'supplement' | 'reject';
}

// Panel quyết định gắn cuối biểu mẫu (portal), tách từ application-detail-view.tsx.
export function DecisionPanel({
  acceptScore,
  autoScore,
  comment,
  currentReviewStatus,
  decisionBusy,
  isAutoScored,
  isDecisionDisabled,
  maxScore,
  onAcceptScoreChange,
  onCommentChange,
  onConfirmAccept,
  onConfirmReject,
  onConfirmSupplement,
  onMenuDecision,
  onPanelBack,
  onPanelMenu,
  onRejectView,
  onSupplementView,
  panelView,
}: DecisionPanelProps) {
  const [isManualScore, setIsManualScore] = useState(
    () => isAutoScored === false || (acceptScore > 0 && acceptScore !== autoScore),
  );

  useEffect(() => {
    setIsManualScore(isAutoScored === false || (acceptScore > 0 && acceptScore !== autoScore));
  }, [isAutoScored, autoScore, acceptScore]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {panelView !== 'menu' && (
            <button
              type="button"
              onClick={onPanelBack}
              title="Quay lại"
              aria-label="Quay lại"
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}
          <p className="truncate text-xs font-bold text-slate-800">
            {panelView === 'supplement'
              ? 'Cần bổ sung'
              : panelView === 'reject'
                ? 'Không đạt (0đ)'
                : 'Duyệt tiêu chí'}
          </p>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {panelView === 'supplement' ? (
          <>
            <div>
              <label
                htmlFor="criterion-supplement-reason"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lý do yêu cầu nộp lại <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="criterion-supplement-reason"
                required
                value={comment}
                onChange={(event) => onCommentChange(event.target.value)}
                rows={3}
                placeholder="Nêu nội dung sinh viên cần bổ sung hoặc sửa lại..."
                className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-sm text-slate-900 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={decisionBusy !== null}
                onClick={onPanelMenu}
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={decisionBusy !== null || !comment.trim()}
                onClick={onConfirmSupplement}
                className="bg-amber-600 text-white hover:bg-amber-700"
              >
                {decisionBusy === 'NEEDS_SUPPLEMENT' && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                Xác nhận yêu cầu nộp lại
              </Button>
            </div>
          </>
        ) : panelView === 'reject' ? (
          <>
            <p className="text-xs leading-relaxed text-slate-700">
              Minh chứng sẽ bị tính 0 điểm sau khi xác nhận. Tiêu chí bắt buộc không đạt sẽ khiến cả
              hồ sơ Không đạt, tiêu chí tùy chọn chỉ bị trừ điểm.
            </p>
            <div>
              <label
                htmlFor="criterion-reject-note"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lý do không đạt cho sinh viên <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="criterion-reject-note"
                required
                value={comment}
                onChange={(e) => onCommentChange(e.target.value)}
                rows={2}
                placeholder="Nhập lý do không đạt..."
                className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={decisionBusy !== null}
                onClick={onPanelMenu}
                className="cursor-pointer text-xs font-semibold"
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={decisionBusy !== null || !comment.trim()}
                onClick={onConfirmReject}
                className="cursor-pointer border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                {decisionBusy === 'REJECTED' && (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                )}
                Xác nhận không đạt
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-3">
              {/* Điểm tiêu chí: 1 ô duy nhất có checkbox để chuyển đổi giữa điểm hệ thống và điểm tự chấm */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-xs transition-colors">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="toggle-manual-score"
                    className="flex cursor-pointer items-center gap-2 font-medium text-slate-700 select-none"
                  >
                    <input
                      id="toggle-manual-score"
                      type="checkbox"
                      checked={isManualScore}
                      disabled={isDecisionDisabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsManualScore(checked);
                        if (!checked) {
                          onAcceptScoreChange(autoScore);
                        } else if (acceptScore === 0 && autoScore > 0) {
                          onAcceptScoreChange(autoScore);
                        }
                      }}
                      className="text-accent focus:ring-accent size-4 cursor-pointer rounded border-slate-300"
                    />
                    <span className="font-semibold text-slate-800">Tự chấm điểm</span>
                  </label>
                  <span className="text-[11px] text-slate-500">
                    {isManualScore ? '(Nhập điểm theo ý bạn)' : '(Điểm hệ thống tự tính)'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 font-mono">
                  {isManualScore ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        id="criterion-accept-score"
                        type="number"
                        min={0}
                        max={maxScore}
                        step={0.1}
                        value={acceptScore}
                        disabled={isDecisionDisabled}
                        onChange={(e) => onAcceptScoreChange(Number(e.target.value) || 0)}
                        className="focus:border-accent focus:ring-accent/20 h-8 w-24 rounded-md border border-slate-300 bg-white px-2 text-center text-xs font-bold text-slate-900 shadow-2xs focus:ring-2 focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500">/ {maxScore}đ</span>
                      {acceptScore !== autoScore && (
                        <button
                          type="button"
                          onClick={() => onAcceptScoreChange(autoScore)}
                          className="text-accent ml-1 cursor-pointer text-[11px] font-medium hover:underline"
                          title="Lấy lại điểm gốc của hệ thống"
                        >
                          Lấy điểm gốc
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-bold text-slate-900">
                        {autoScore.toFixed(2)}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">/ {maxScore}đ</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="criterion-accept-note"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Ghi chú cho sinh viên (không bắt buộc)
                </label>
                <textarea
                  id="criterion-accept-note"
                  value={comment}
                  onChange={(e) => onCommentChange(e.target.value)}
                  rows={2}
                  placeholder="Nhập ghi chú cho sinh viên..."
                  className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDecisionDisabled || decisionBusy !== null}
                  title={
                    currentReviewStatus === 'APPROVED'
                      ? 'Tiêu chí hiện đang Đạt - Bấm để lưu lại'
                      : undefined
                  }
                  onClick={onConfirmAccept}
                  className={`h-10 border-emerald-300 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800 ${
                    currentReviewStatus === 'APPROVED'
                      ? 'border-emerald-300 bg-emerald-50/80 font-bold text-emerald-800'
                      : ''
                  }`}
                >
                  {decisionBusy === 'APPROVED' ? (
                    <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  )}
                  {currentReviewStatus === 'APPROVED' ? 'Đã đạt (Lưu lại)' : 'Đạt'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDecisionDisabled || currentReviewStatus === 'NEEDS_SUPPLEMENT'}
                  title={
                    currentReviewStatus === 'NEEDS_SUPPLEMENT'
                      ? 'Tiêu chí hiện đang Cần bổ sung'
                      : undefined
                  }
                  onClick={onSupplementView}
                  className={`h-10 border-amber-300 text-amber-800 hover:bg-amber-50 hover:text-amber-800 ${
                    currentReviewStatus === 'NEEDS_SUPPLEMENT'
                      ? 'border-amber-300 bg-amber-50/80 font-bold text-amber-800 disabled:opacity-60'
                      : ''
                  }`}
                >
                  {currentReviewStatus === 'NEEDS_SUPPLEMENT' && (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  )}
                  Cần bổ sung
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDecisionDisabled || currentReviewStatus === 'REJECTED'}
                  title={
                    currentReviewStatus === 'REJECTED' ? 'Tiêu chí hiện đang Không đạt' : undefined
                  }
                  onClick={onRejectView}
                  className={`h-10 border-rose-300 text-rose-800 hover:bg-rose-50 hover:text-rose-800 ${
                    currentReviewStatus === 'REJECTED'
                      ? 'border-rose-300 bg-rose-50/80 font-bold text-rose-800 disabled:opacity-60'
                      : ''
                  }`}
                >
                  {currentReviewStatus === 'REJECTED' && (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  )}
                  Không đạt
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
