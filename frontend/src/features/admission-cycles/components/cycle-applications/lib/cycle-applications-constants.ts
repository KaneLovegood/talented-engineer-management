'use client';

import { APPLICATION_STATUS_LABELS } from '@/features/admission-cycles/lib/review-status-vocabulary';

// Nhãn trạng thái hồ sơ dùng chung toàn cụm duyệt (xem review-status-vocabulary).
export const statusDisplayNames = APPLICATION_STATUS_LABELS;

export const statusClassNames: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  CLASS_ASSIGNED: 'bg-teal-50 text-teal-800 border border-teal-200',
  COMPLETED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
  CONTINUED: 'bg-blue-50 text-blue-800 border border-blue-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
};

// Tab con trong danh sách hồ sơ: tất cả + chờ duyệt + đã duyệt (gộp toàn bộ
// hồ sơ đã có quyết định/xác nhận) + chưa nộp (với đợt roster).
export type AppListTab = 'ALL' | 'PENDING' | 'DECIDED' | 'UNSUBMITTED';

export const REVIEWER_PAGE_SIZE = 20;
