import React from 'react';

import { APPLICATION_STATUS_LABELS } from '@/features/admission-cycles/lib/review-status-vocabulary';

export { APPLICATION_STATUS_LABELS };

export const APPLICATION_STATUS_THEMES: Record<string, { badgeClass: string; dotColor: string }> = {
  DRAFT: {
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200',
    dotColor: 'bg-slate-400',
  },
  PENDING: {
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-200',
    dotColor: 'bg-amber-500',
  },
  NEEDS_SUPPLEMENT: {
    badgeClass:
      'border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-600/50 dark:bg-orange-950/60 dark:text-orange-200',
    dotColor: 'bg-orange-500',
  },
  APPROVED: {
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-200',
    dotColor: 'bg-emerald-500',
  },
  REJECTED: {
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-700/60 dark:bg-rose-950/60 dark:text-rose-200',
    dotColor: 'bg-rose-500',
  },
  CLASS_ASSIGNED: {
    badgeClass:
      'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/60 dark:text-teal-200',
    dotColor: 'bg-teal-500',
  },
  CONTINUED: {
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
    dotColor: 'bg-blue-500',
  },
  COMPLETED: {
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-700/60 dark:bg-indigo-950/60 dark:text-indigo-200',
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
