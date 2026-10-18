'use client';

import { CheckCircle2, ChevronLeft, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface DecisionPanelProps {
  acceptScore: number;
  autoScore: number;
  comment: string;
  currentReviewStatus?: string | null;
  decisionBusy: string | null;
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
            {panelView === 'accept'
              ? 'Đạt'
              : panelView === 'supplement'
                ? 'Cần bổ sung'
                : panelView === 'reject'
                  ? 'Không đạt (0đ)'
                  : 'Duyệt tiêu chí'}
          </p>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {panelView === 'accept' ? (
          <>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Điểm cho tiêu chí này lấy theo điểm hệ thống chấm, có thể sửa lại theo ý kiến cá nhân.
            </p>
            <div className="flex flex-wrap items-end gap-3 text-xs">
              <div>
                <input
                  id="criterion-accept-score"
                  type="number"
                  min={0}
                  max={maxScore}
                  step={0.1}
                  value={acceptScore}
                  onChange={(e) => onAcceptScoreChange(Number(e.target.value) || 0)}
                  className="text-accent focus:border-accent h-10 w-28 rounded-lg border border-slate-300 bg-white px-2 font-mono text-sm font-bold focus:outline-none"
                />
              </div>
              <span className="pb-3 text-slate-500">/ {maxScore}đ</span>
              <span className="text-accent ml-auto font-mono text-[11px] font-bold">
                Hệ thống chấm: {autoScore.toFixed(2)}đ
              </span>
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
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={decisionBusy !== null}
                onClick={onPanelMenu}
                className="cursor-pointer text-xs font-semibold"
              >
                Quay lại
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={decisionBusy !== null}
                onClick={onConfirmAccept}
                className="cursor-pointer bg-emerald-600/90 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {decisionBusy === 'APPROVED' && (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                )}
                <CheckCircle2 className="mr-1.5 size-3.5" /> Xác nhận đạt
              </Button>
            </div>
          </>
        ) : panelView === 'supplement' ? (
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
              <div className="grid gap-2 sm:grid-cols-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isDecisionDisabled || currentReviewStatus === 'APPROVED'}
                  title={currentReviewStatus === 'APPROVED' ? 'Tiêu chí hiện đang Đạt' : undefined}
                  onClick={() => onMenuDecision('APPROVED')}
                  className={`h-10 border-emerald-300 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800 ${
                    currentReviewStatus === 'APPROVED'
                      ? 'border-emerald-300 bg-emerald-50/80 font-bold text-emerald-800 disabled:opacity-60'
                      : ''
                  }`}
                >
                  {currentReviewStatus === 'APPROVED' && (
                    <CheckCircle2 className="mr-1.5 size-3.5" />
                  )}
                  Đạt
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
