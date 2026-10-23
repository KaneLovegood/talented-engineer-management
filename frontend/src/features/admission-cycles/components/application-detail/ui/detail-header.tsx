'use client';

import { ChevronDown, FileText, GraduationCap, RotateCcw } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDateTime } from '@/lib/utils';

interface DetailHeaderProps {
  canFinishReview: boolean;
  cycleId: string;
  cycleName: string;
  deductedPoints: number;
  detail: any;
  finishPending: boolean;
  fullName: string;
  isStaleRevision: boolean;
  onFinishClick: () => void;
  onReopenReview?: () => void;
  reopenPending?: boolean;
  onShowLetter: () => void;
  onShowPlan: () => void;
  previewTotalScore: number;
  progressPill?: { className: string; label: string } | null;
  studentMetaParts: string[];
  validTotalScore: number;
}

// Header hồ sơ + banner bản cũ, tách từ application-detail-view.tsx.
export function DetailHeader({
  canFinishReview,
  cycleId,
  cycleName,
  deductedPoints,
  detail,
  finishPending,
  fullName,
  isStaleRevision,
  onFinishClick,
  onReopenReview,
  reopenPending,
  onShowLetter,
  onShowPlan,
  previewTotalScore,
  studentMetaParts,
  validTotalScore,
}: DetailHeaderProps) {
  const isClassAssigned =
    detail?.outcomeStatus === 'CLASS_ASSIGNED' || detail?.status === 'CLASS_ASSIGNED';
  const isDecided =
    detail?.status === 'APPROVED' ||
    detail?.status === 'REJECTED' ||
    detail?.status === 'NEEDS_SUPPLEMENT' ||
    isClassAssigned;

  return (
    <>
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <BackButton
            fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
            title="Quay lại danh sách hồ sơ"
            className="size-8 rounded-lg"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              {cycleName ? <span className="font-medium text-slate-600">{cycleName}</span> : null}
              {cycleName && studentMetaParts.length > 0 ? <span>·</span> : null}
              {studentMetaParts.length > 0 ? (
                <span className="font-mono text-slate-600">{studentMetaParts.join(' · ')}</span>
              ) : null}
            </div>
            <h1 className="mt-0.5 truncate text-base font-bold text-slate-900 sm:text-lg">
              Chi tiết hồ sơ: <span className="text-accent font-semibold">{fullName}</span>
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <span
            title={
              isClassAssigned
                ? `Tổng điểm: ${validTotalScore.toFixed(2)}đ`
                : `Tạm tính (gồm cả tiêu chí chưa đạt): ${previewTotalScore.toFixed(2)}đ. Điểm đạt chỉ cộng tiêu chí Đạt.`
            }
            className="inline-flex items-center rounded-lg border border-blue-200/80 bg-blue-50/70 px-2 py-1 font-mono text-xs font-bold text-[#1a428a]"
          >
            {isClassAssigned ? 'Tổng điểm' : 'Điểm đạt'}: {validTotalScore.toFixed(2)}đ
          </span>
          {!isClassAssigned && deductedPoints > 0 ? (
            <span
              title="Điểm tạm trừ do có tiêu chí Không đạt / Cần bổ sung (0đ). Sẽ cộng lại khi bổ sung và được duyệt Đạt."
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500"
            >
              Tạm trừ {deductedPoints.toFixed(2)}đ
            </span>
          ) : null}

          {(detail.resubmitCount ?? 0) > 0 && (
            <span
              title={`Sinh viên đã sửa và nộp lại hồ sơ này ${detail.resubmitCount} lần${
                detail.lastResubmittedAt
                  ? `, lần cuối lúc ${formatDateTime(detail.lastResubmittedAt)}`
                  : ''
              }.`}
              className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-800"
            >
              Hồ sơ nộp lại
              {(detail.resubmitCount ?? 0) > 1 ? ` (lần ${detail.resubmitCount})` : ''}
            </span>
          )}
          {!isDecided ? (
            <Button
              type="button"
              disabled={!canFinishReview || isStaleRevision || finishPending}
              onClick={onFinishClick}
              title={
                isStaleRevision
                  ? 'Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.'
                  : 'Hoàn tất thẩm định hồ sơ'
              }
              className="bg-accent hover:bg-accent-strong h-8 cursor-pointer px-4 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {finishPending ? 'Đang xử lý...' : 'Xong'}
            </Button>
          ) : !isClassAssigned ? (
            <div className="flex items-center gap-2">
              {detail.status === 'APPROVED' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Đã duyệt Đạt
                </span>
              )}
              {detail.status === 'REJECTED' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                  <span className="size-1.5 rounded-full bg-rose-500" />
                  Không đạt
                </span>
              )}
              {detail.status === 'NEEDS_SUPPLEMENT' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  Cần bổ sung
                </span>
              )}
              {onReopenReview && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={reopenPending}
                  onClick={onReopenReview}
                  title="Mở lại hồ sơ để chấm điểm lại nếu đổi ý"
                  className="h-8 cursor-pointer border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 hover:text-slate-900"
                >
                  <RotateCcw className="mr-1.5 size-3.5" />
                  {reopenPending ? 'Đang mở lại...' : 'Chấm lại'}
                </Button>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              <span className="size-1.5 rounded-full bg-indigo-500" />
              Đã vào lớp
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              title="Tài liệu giấy"
              aria-label="Tài liệu giấy"
              className="text-accent border-accent/30 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 text-xs font-semibold transition-colors"
            >
              <FileText className="size-4" />
              Tài liệu giấy
              <ChevronDown className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="w-56">
              <DropdownMenuItem onClick={onShowLetter}>
                <FileText className="text-accent size-3.5" />
                <span>Đơn xét tuyển</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onShowPlan}>
                <GraduationCap className="size-3.5 text-emerald-600" />
                <span>Kế hoạch học tập</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </>
  );
}

export function StaleRevisionBanner({ onReload }: { onReload: () => void }) {
  return (
    <div
      role="alert"
      className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="font-medium">Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.</p>
      <Button
        type="button"
        onClick={onReload}
        className="shrink-0 cursor-pointer bg-amber-600 font-semibold text-white hover:bg-amber-700"
      >
        Tải bản mới
      </Button>
    </div>
  );
}
