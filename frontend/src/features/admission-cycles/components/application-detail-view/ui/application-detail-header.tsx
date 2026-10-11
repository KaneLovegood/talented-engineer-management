'use client';

import { ChevronDown, FileText, GraduationCap } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDateTime } from '@/lib/utils';

interface ApplicationDetailHeaderProps {
  canFinishReview: boolean;
  currentThreadsTotal: number;
  cycleId: string;
  cycleName: string;
  deductedPoints: number;
  detailStatus: string;
  finishPending: boolean;
  fullName: string;
  hasCommentDrafts: boolean;
  isStaleRevision: boolean;
  lastResubmittedAt?: string | null;
  onFinish: () => void;
  onShowLetter: () => void;
  onShowPlan: () => void;
  previewTotalScore: number;
  progressPill: { label: string; className: string } | null;
  resubmitCount: number;
  statusFallbackLabel: string;
  studentMetaParts: string[];
  validTotalScore: number;
}

export function ApplicationDetailHeader(props: ApplicationDetailHeaderProps) {
  const {
    canFinishReview,
    currentThreadsTotal,
    cycleId,
    cycleName,
    deductedPoints,
    detailStatus,
    finishPending,
    fullName,
    hasCommentDrafts,
    isStaleRevision,
    lastResubmittedAt,
    onFinish,
    onShowLetter,
    onShowPlan,
    previewTotalScore,
    progressPill,
    resubmitCount,
    statusFallbackLabel,
    studentMetaParts,
    validTotalScore,
  } = props;

  return (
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
          title={`Tạm tính (gồm cả tiêu chí chưa đạt): ${previewTotalScore.toFixed(2)}đ. Điểm đạt chỉ cộng tiêu chí Đạt.`}
          className="inline-flex items-center rounded-lg border border-blue-200/80 bg-blue-50/70 px-2 py-1 font-mono text-xs font-bold text-[#1a428a]"
        >
          Điểm đạt: {validTotalScore.toFixed(2)}đ
        </span>
        {deductedPoints > 0 ? (
          <span
            title="Điểm tạm trừ do có tiêu chí Không đạt / Cần bổ sung (0đ). Sẽ cộng lại khi bổ sung và được duyệt Đạt."
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500"
          >
            Tạm trừ {deductedPoints.toFixed(2)}đ
          </span>
        ) : null}
        <span
          title={
            progressPill
              ? 'Trạng thái tổng hợp theo kết quả duyệt từng tiêu chí'
              : 'Trạng thái hồ sơ'
          }
          className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-semibold ${
            progressPill ? progressPill.className : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {progressPill ? progressPill.label : statusFallbackLabel || detailStatus}
        </span>
        {resubmitCount > 0 && (
          <span
            title={`Sinh viên đã sửa và nộp lại hồ sơ này ${resubmitCount} lần${
              lastResubmittedAt ? `, lần cuối lúc ${formatDateTime(lastResubmittedAt)}` : ''
            }.`}
            className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-800"
          >
            Hồ sơ nộp lại
            {resubmitCount > 1 ? ` (lần ${resubmitCount})` : ''}
          </span>
        )}
        <Button
          type="button"
          disabled={!canFinishReview || isStaleRevision || finishPending}
          onClick={onFinish}
          title={
            isStaleRevision
              ? 'Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.'
              : hasCommentDrafts
                ? `Còn ${currentThreadsTotal} bình luận nháp — nhấn Xong để xem lại và gửi`
                : 'Hoàn tất thẩm định hồ sơ'
          }
          className="bg-accent hover:bg-accent-strong h-8 cursor-pointer px-4 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          {finishPending ? 'Đang xử lý...' : 'Xong'}
        </Button>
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
  );
}
