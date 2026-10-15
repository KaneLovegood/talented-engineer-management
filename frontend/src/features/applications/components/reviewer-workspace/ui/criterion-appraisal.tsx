'use client';

import { Button } from '@/components/ui/button';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/applications/components/reviewer-workspace/lib/workspace-constants';

interface CriterionAppraisalProps {
  currentStatus: string;
  isReadOnly: boolean;
  isSavingSupplement: boolean;
  localComment: string;
  matchedAch: any;
  onCommentChange: (value: string) => void;
  onSaveSupplement: () => void;
  onStatusChange: (status: string) => void;
}

// Thẩm định minh chứng của 1 tiêu chí, tách từ applications-view.tsx.
export function CriterionAppraisal({
  currentStatus,
  isReadOnly,
  isSavingSupplement,
  localComment,
  matchedAch,
  onCommentChange,
  onSaveSupplement,
  onStatusChange,
}: CriterionAppraisalProps) {
  const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';

  return (
    <div className="space-y-3 border-t border-slate-100 pt-3">
      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        Thẩm định minh chứng
      </span>

      {!isReadOnly ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <select
              value={currentStatus}
              onChange={(e) => onStatusChange(e.target.value)}
              className="focus:border-accent h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none"
            >
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đạt</option>
              <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
              <option value="REJECTED">Không đạt</option>
            </select>

            {!isSupplementRequested && (
              <span className="text-xs text-slate-500">
                {currentStatus === 'APPROVED' ? 'Minh chứng đã được xác nhận Đạt.' : ''}
              </span>
            )}
          </div>

          {isSupplementRequested && (
            <div className="animate-in fade-in flex flex-col items-stretch gap-2 pt-1 duration-150 sm:flex-row sm:items-center">
              <input
                type="text"
                placeholder="Ghi chú lý do / yêu cầu bổ sung minh chứng cho sinh viên..."
                value={localComment ?? ''}
                onChange={(e) => onCommentChange(e.target.value)}
                className="focus:border-accent h-9 flex-1 rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs outline-none"
              />

              <Button
                type="button"
                size="sm"
                onClick={onSaveSupplement}
                disabled={isSavingSupplement}
                className="h-9 shrink-0 bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Lưu ghi chú bổ sung
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="text-slate-500">Kết quả thẩm định:</span>
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
              statusClassNames[matchedAch.reviewStatus] || 'bg-slate-100'
            }`}
          >
            {statusDisplayNames[matchedAch.reviewStatus] || matchedAch.reviewStatus}
          </span>
        </div>
      )}
    </div>
  );
}
