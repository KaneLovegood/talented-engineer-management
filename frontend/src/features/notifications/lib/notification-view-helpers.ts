import {
  AlertCircle,
  AlertTriangle,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  FileText,
  Key,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';

import type { NotificationResponse } from '@/features/notifications/types/notifications.types';

export function relativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = Date.now();
  const diffMs = now - date.getTime();

  if (diffMs < 60_000) {
    return 'vừa xong';
  }
  if (diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)} phút trước`;
  }
  if (diffMs < 86_400_000) {
    return `${Math.floor(diffMs / 3_600_000)} giờ trước`;
  }
  return `${Math.floor(diffMs / 86_400_000)} ngày trước`;
}

export const NOTIFICATION_BADGE_MAP: Record<
  string,
  { icon: typeof Bell; label: string; className: string }
> = {
  CYCLE_OPENED: {
    icon: Calendar,
    label: 'Đợt xét tuyển',
    className: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  APPLICATION_SUBMITTED: {
    icon: FileText,
    label: 'Hồ sơ',
    className:
      'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-700/60',
  },
  APPLICATION_RESUBMITTED: {
    icon: FileText,
    label: 'Hồ sơ',
    className:
      'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-700/60',
  },
  APPLICATION_APPROVED: {
    icon: CheckCircle2,
    label: 'Duyệt hồ sơ',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  APPLICATION_REJECTED: {
    icon: X,
    label: 'Từ chối hồ sơ',
    className:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700/60',
  },
  APPLICATION_REMINDER: {
    icon: Bell,
    label: 'Nhắc nhở nộp hồ sơ',
    className:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/60',
  },
  APPLICATION_NEEDS_SUPPLEMENT: {
    icon: AlertCircle,
    label: 'Cần bổ sung',
    className:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/60',
  },
  PASSWORD_RESET: {
    icon: Key,
    label: 'Bảo mật',
    className:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-700/60',
  },
  STUDENT_ADDED_TO_CLASS: {
    icon: UserCheck,
    label: 'Lớp học',
    className:
      'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-700/60',
  },
  STUDENT_REMOVED_FROM_CLASS: {
    icon: UserMinus,
    label: 'Lớp học',
    className:
      'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-700/60',
  },
  CYCLE_PROPOSAL_SUBMITTED: {
    icon: Award,
    label: 'Kết quả xét tuyển',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  CYCLE_PROPOSAL_FORWARDED: {
    icon: Award,
    label: 'Kết quả xét tuyển',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  CYCLE_PROPOSAL_DECIDED_BY_RECTOR: {
    icon: Award,
    label: 'Quyết định Hiệu trưởng',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  CYCLE_PROPOSAL_RESULT_RETURNED: {
    icon: Award,
    label: 'Trả kết quả xét tuyển',
    className: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  CYCLE_PROPOSAL_APPROVED_BY_RECTOR: {
    icon: Award,
    label: 'Kết quả xét tuyển',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  CYCLE_PROPOSAL_PUBLISHED: {
    icon: Award,
    label: 'Kết quả xét tuyển',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
  CYCLE_PROPOSAL_REJECTED: {
    icon: AlertTriangle,
    label: 'Đề xuất bị từ chối',
    className:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700/60',
  },
  RULE_SET_SHARED: {
    icon: FileText,
    label: 'Chia sẻ bộ tiêu chí',
    className: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  RULE_SET_ACCESS_REQUESTED: {
    icon: FileText,
    label: 'Yêu cầu quyền truy cập',
    className:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700/60',
  },
  RULE_SET_ACCESS_REVIEWED: {
    icon: CheckCircle2,
    label: 'Duyệt quyền truy cập',
    className:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700/60',
  },
};

export function getNotificationTypeBadge(type: NotificationResponse['type']) {
  return (
    NOTIFICATION_BADGE_MAP[type] || {
      icon: Bell,
      label: 'Hệ thống',
      className:
        'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700',
    }
  );
}
