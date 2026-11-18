'use client';

import type {
  ApplicationCriteriaSummary,
  CriterionDotStatus,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';

const DOT_STATUS_STYLE: Record<CriterionDotStatus, { className: string; label: string }> = {
  APPROVED: { className: 'bg-emerald-500', label: 'Đạt' },
  NEEDS_SUPPLEMENT: { className: 'bg-orange-500', label: 'Cần bổ sung' },
  NOT_SUBMITTED: {
    className: 'border border-slate-300 bg-transparent dark:border-neutral-600',
    label: 'Chưa nộp',
  },
  PENDING: { className: 'bg-amber-400', label: 'Chờ duyệt' },
  REJECTED: { className: 'bg-rose-500', label: 'Không đạt' },
};

function renderCriteriaProgressText(summary: ApplicationCriteriaSummary, isReadyForClass: boolean) {
  if (isReadyForClass) {
    return (
      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
        Đủ ĐK ({summary.approvedCount}/{summary.submittedCount} đạt)
      </span>
    );
  }
  if (summary.submittedCount === 0) {
    return <span className="text-slate-400 dark:text-neutral-500">Chưa nộp tiêu chí</span>;
  }
  if (summary.rejectedCount > 0) {
    return (
      <span className="font-medium text-rose-700 dark:text-rose-400">
        {summary.submittedCount}/{summary.totalCriteria} nộp · {summary.rejectedCount} không đạt
      </span>
    );
  }
  if (summary.supplementCount > 0) {
    return (
      <span className="font-medium text-amber-700 dark:text-amber-400">
        {summary.submittedCount}/{summary.totalCriteria} nộp · {summary.supplementCount} bổ sung
      </span>
    );
  }
  if (summary.pendingCount > 0) {
    return (
      <span className="font-medium text-slate-800 dark:text-neutral-200">
        {summary.approvedCount}/{summary.submittedCount} đạt · {summary.pendingCount} chờ duyệt
      </span>
    );
  }
  if (summary.missingMandatoryCount > 0) {
    return (
      <span className="font-medium text-amber-700 dark:text-amber-400">
        {summary.approvedCount}/{summary.submittedCount} đạt · Thiếu {summary.missingMandatoryCount}{' '}
        bắt buộc
      </span>
    );
  }
  return (
    <span className="font-medium text-slate-700 dark:text-neutral-300">
      {summary.approvedCount}/{summary.totalCriteria} tiêu chí đạt
    </span>
  );
}

interface CycleApplicationCriteriaProgressProps {
  isReadyForClass: boolean;
  summary?: ApplicationCriteriaSummary | null;
}

/** Compact per-row criterion completion text and status dots for reviewer scanning. */
export function CycleApplicationCriteriaProgress({
  isReadyForClass,
  summary,
}: CycleApplicationCriteriaProgressProps) {
  if (!summary) {
    return <span className="text-xs text-slate-400 dark:text-neutral-500">—</span>;
  }

  return (
    <div>
      <div className="truncate text-xs leading-snug">
        {renderCriteriaProgressText(summary, isReadyForClass)}
      </div>
      {summary.dots.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {summary.dots.map((dot) => {
            const meta = DOT_STATUS_STYLE[dot.status];
            const mandatoryMissing = dot.status === 'NOT_SUBMITTED' && dot.isMandatory;
            return (
              <span
                key={dot.code}
                title={`${dot.name}${dot.isMandatory ? ' (* bắt buộc)' : ''}: ${meta.label}`}
                className={`block size-2 rounded-full ${
                  mandatoryMissing
                    ? 'border border-rose-400/80 bg-transparent dark:border-rose-500/70'
                    : meta.className
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
