import React from 'react';

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đang chờ duyệt',
  PENDING: 'Đang chờ duyệt',
  UNDER_REVIEW: 'Đang thẩm định',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  RESUBMITTED: 'Đã bổ sung',
  SCORED: 'Đã chấm điểm',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Không đạt',
  PUBLISHED: 'Đã công bố',
  CANCELLED: 'Đã hủy',
};

export const APPLICATION_STATUS_THEMES: Record<string, { badgeClass: string; dotColor: string }> = {
  DRAFT: {
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
    dotColor: 'bg-slate-400',
  },
  SUBMITTED: {
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotColor: 'bg-amber-500',
  },
  PENDING: {
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotColor: 'bg-amber-500',
  },
  UNDER_REVIEW: {
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    dotColor: 'bg-blue-500',
  },
  NEEDS_SUPPLEMENT: {
    badgeClass: 'border-orange-200 bg-orange-50 text-orange-800',
    dotColor: 'bg-orange-500',
  },
  RESUBMITTED: {
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    dotColor: 'bg-indigo-500',
  },
  SCORED: {
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
    dotColor: 'bg-teal-500',
  },
  APPROVED: {
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotColor: 'bg-emerald-500',
  },
  REJECTED: {
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    dotColor: 'bg-rose-500',
  },
  PUBLISHED: {
    badgeClass: 'border-[#c6d7fe] bg-[#edf3ff] text-[#002b6b]',
    dotColor: 'bg-[#002b6b]',
  },
  CANCELLED: {
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-500',
    dotColor: 'bg-slate-400',
  },
};

export function ApplicationStatusBadge({
  status,
  className = '',
  showDot = true,
}: {
  status: string;
  className?: string;
  showDot?: boolean;
}) {
  const label = APPLICATION_STATUS_LABELS[status] || status;
  const theme = APPLICATION_STATUS_THEMES[status] || {
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
    dotColor: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass} ${className}`}
    >
      {showDot && <span className={`size-1.5 rounded-full ${theme.dotColor}`} />}
      {label}
    </span>
  );
}
