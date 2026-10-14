'use client';

import { AlertCircle, Award, CheckCircle2, Clock, Edit, Sparkles, XCircle } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/applications/components/reviewer-workspace/lib/workspace-constants';

interface WorkspaceSummaryProps {
  appStatus: string;
  canApprove: boolean;
  detail: any;
  evaluationAnalysis: {
    canBeApproved: boolean;
    rejectedMandatory: any[];
    statusReason: string;
    supplementMandatory: any[];
  };
  isAdjusting: boolean;
  isEvaluated: boolean;
  isReadOnly: boolean;
  isSaving: boolean;
  items: Array<{
    activeScore: number;
    criterion: { code: string; maxScore: number; name: string };
  }>;
  onAdjust: () => void;
  onAppStatusChange: (value: string) => void;
  onCancelAdjust: () => void;
  onSave: () => void;
  totalScore: number;
}

// Cột tổng kết đánh giá + quyết định phê duyệt, tách từ applications-view.tsx.
export function WorkspaceSummary({
  appStatus,
  canApprove,
  detail,
  evaluationAnalysis,
  isAdjusting,
  isEvaluated,
  isReadOnly,
  isSaving,
  items,
  onAdjust,
  onAppStatusChange,
  onCancelAdjust,
  onSave,
  totalScore,
}: WorkspaceSummaryProps) {
  return (
    <aside className="flex scrollbar-thin flex-col justify-between space-y-6 overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-sm">
      <div className="space-y-6">
        <div className="border-b pb-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Award className="text-accent size-5" />
            Tổng kết đánh giá hồ sơ
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Tổng hợp điểm các tiêu chí và phê duyệt hồ sơ.
          </p>
        </div>

        {/* Big Total Score Card */}
        <div className="from-accent to-accent-strong rounded-2xl bg-gradient-to-br p-5 text-white shadow-md">
          <span className="text-accent-soft block text-xs font-semibold tracking-wider uppercase">
            TỔNG ĐIỂM XÉT TUYỂN
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold text-white">{totalScore.toFixed(2)}</span>
            <span className="text-accent-soft text-sm font-medium">điểm</span>
          </div>
        </div>

        {/* Criteria Breakdown Summary */}
        <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
          <h4 className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Chi tiết điểm từng tiêu chí
          </h4>
          <div className="space-y-2">
            {items.map(({ criterion, activeScore }: any) => (
              <div key={criterion.code} className="flex items-center justify-between text-xs">
                <div className="flex min-w-0 items-center gap-1.5 pr-2">
                  <span className="text-accent font-mono font-bold">{criterion.name}</span>
                </div>
                <div className="shrink-0 font-mono font-bold text-slate-900">
                  {activeScore.toFixed(2)} / {criterion.maxScore}đ
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Approval Decision */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
              Quyết định phê duyệt hồ sơ
            </h4>
            {isEvaluated && canApprove && !isAdjusting && (
              <button
                type="button"
                onClick={onAdjust}
                className="text-accent flex items-center gap-1 text-[11px] font-bold hover:underline"
              >
                <Edit className="size-3" /> Điều chỉnh
              </button>
            )}
          </div>

          {/* Status Rule Dynamic Guidance Banner */}
          <div
            className={`rounded-xl border p-3 text-xs ${
              evaluationAnalysis.rejectedMandatory.length > 0
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : evaluationAnalysis.supplementMandatory.length > 0
                  ? 'border-orange-200 bg-orange-50 text-orange-800'
                  : !evaluationAnalysis.canBeApproved
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <div className="flex items-start gap-2">
              {evaluationAnalysis.rejectedMandatory.length > 0 ? (
                <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
              ) : evaluationAnalysis.supplementMandatory.length > 0 ? (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-orange-600" />
              ) : !evaluationAnalysis.canBeApproved ? (
                <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              )}
              <div>
                <p className="font-bold">
                  {evaluationAnalysis.rejectedMandatory.length > 0
                    ? 'Không đủ điều kiện (Tiêu chí bắt buộc không đạt)'
                    : evaluationAnalysis.supplementMandatory.length > 0
                      ? 'Cần bổ sung minh chứng bắt buộc'
                      : !evaluationAnalysis.canBeApproved
                        ? 'Chưa hoàn tất chấm tiêu chí bắt buộc'
                        : 'Đủ điều kiện Đạt'}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">{evaluationAnalysis.statusReason}</p>
              </div>
            </div>
          </div>

          {!isReadOnly ? (
            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-slate-500">
                  Kết quả phê duyệt hồ sơ:
                </span>
                <select
                  value={appStatus}
                  onChange={(e) => onAppStatusChange(e.target.value)}
                  className="focus:border-accent h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none"
                >
                  <option value="APPROVED" disabled={!evaluationAnalysis.canBeApproved}>
                    Đạt
                    {!evaluationAnalysis.canBeApproved ? ' (Chưa đủ điều kiện)' : ''}
                  </option>
                  <option value="REJECTED">Không đạt</option>
                  <option
                    value="NEEDS_SUPPLEMENT"
                    disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                  >
                    Cần bổ sung
                  </option>
                  <option
                    value="PENDING"
                    disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                  >
                    Đang chờ duyệt / Đang thẩm định
                  </option>
                </select>
              </label>
              {isAdjusting && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onCancelAdjust}
                  className="h-8 w-full text-xs text-slate-500 hover:text-slate-800"
                >
                  Hủy chế độ điều chỉnh
                </Button>
              )}

              <div className="bg-accent-soft text-accent rounded-xl border border-blue-200 p-3 text-[11px] leading-relaxed">
                <p className="mb-1 flex items-center gap-1.5 font-semibold">
                  <Sparkles className="size-3.5" /> Quy trình xếp lớp KSTN
                </p>
                <p>
                  Duyệt đạt tại đây ghi nhận kết quả thẩm định sơ bộ cho thí sinh. Sinh viên sẽ
                  chính thức được ghi danh và tự động xếp vào lớp KSTN khi Chủ nhiệm ngành thực hiện{' '}
                  <strong>&ldquo;Công bố kết quả&rdquo;</strong> tại trang Đợt xét tuyển.
                </p>
                {detail?.evaluationCycleId && (
                  <Link
                    href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                    className="text-accent mt-2 inline-flex items-center gap-1 text-[11px] font-bold hover:underline"
                  >
                    Đi đến Đợt xét tuyển &rarr;
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Trạng thái:</span>
                <span
                  className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                    statusClassNames[detail?.status] || 'bg-slate-100'
                  }`}
                >
                  {statusDisplayNames[detail?.status] || detail?.status}
                </span>
              </div>
              <div className="bg-accent-soft text-accent rounded-xl border border-blue-200 p-3 text-[11px] leading-relaxed">
                <p className="mb-1 flex items-center gap-1.5 font-semibold">
                  <Sparkles className="size-3.5" /> Ghi chú phân bổ lớp
                </p>
                <p>
                  Hồ sơ đã được duyệt đạt. Sinh viên sẽ chính thức được ghi danh vào lớp KSTN khi
                  đợt xét tuyển được <strong>&ldquo;Công bố kết quả&rdquo;</strong>.
                </p>
                {detail?.evaluationCycleId && (
                  <Link
                    href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                    className="text-accent mt-2 inline-flex items-center gap-1 text-[11px] font-bold hover:underline"
                  >
                    Đi đến Đợt xét tuyển &rarr;
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Button */}
      {!isReadOnly && (
        <div className="border-t border-slate-100 pt-4">
          <Button
            onClick={onSave}
            disabled={isSaving}
            className="bg-accent hover:bg-accent-strong h-11 w-full text-sm font-bold text-white shadow-md"
          >
            <CheckCircle2 className="mr-2 size-4" />
            {isSaving ? 'Đang lưu kết quả...' : 'Lưu kết quả & Chấm điểm'}
          </Button>
        </div>
      )}
    </aside>
  );
}
