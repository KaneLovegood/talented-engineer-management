import React from 'react';

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bản nháp',
  PENDING: 'Chờ duyệt',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  APPROVED: 'Đã duyệt đạt',
  REJECTED: 'Không đạt',
  CLASS_ASSIGNED: 'Đã xếp lớp',
  CONTINUED: 'Tiếp tục học',
  COMPLETED: 'Hoàn thành',
};

export const APPLICATION_STATUS_THEMES: Record<string, { badgeClass: string; dotColor: string }> = {
  DRAFT: {
    badgeClass: 'border-slate-200 bg-slate-100 text-slate-700',
    dotColor: 'bg-slate-400',
  },
  PENDING: {
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotColor: 'bg-amber-500',
  },
  NEEDS_SUPPLEMENT: {
    badgeClass: 'border-orange-200 bg-orange-50 text-orange-800',
    dotColor: 'bg-orange-500',
  },
  APPROVED: {
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotColor: 'bg-emerald-500',
  },
  REJECTED: {
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    dotColor: 'bg-rose-500',
  },
  CLASS_ASSIGNED: {
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
    dotColor: 'bg-teal-500',
  },
  CONTINUED: {
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    dotColor: 'bg-blue-500',
  },
  COMPLETED: {
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    dotColor: 'bg-indigo-500',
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
