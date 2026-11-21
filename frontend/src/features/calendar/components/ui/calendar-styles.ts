import type {
  CalendarItemSource,
  CalendarMilestoneType,
} from '@/features/companion-panel/types/companion.types';

export interface CalendarSourceStyle {
  label: string;
  shortLabel: string;
  dotClass: string;
  pillClass: string;
  cardClass: string;
  accentBarClass: string;
  checkboxClass: string;
}

export const CALENDAR_SOURCE_STYLES: Record<CalendarItemSource, CalendarSourceStyle> = {
  CYCLE: {
    label: 'Mốc đợt KSTN',
    shortLabel: 'Mốc đợt',
    dotClass: 'bg-drive-blue',
    pillClass:
      'border-blue-200/90 bg-[#d3e3fd]/85 text-[#041e49] hover:bg-[#c2d9fc] dark:border-blue-800/70 dark:bg-blue-950/75 dark:text-blue-100',
    cardClass: 'border-blue-200/80 bg-blue-50/70 dark:border-blue-800/50 dark:bg-blue-950/35',
    accentBarClass: 'bg-drive-blue',
    checkboxClass: 'accent-[#0b57d0]',
  },
  PERSONAL: {
    label: 'Sự kiện cá nhân',
    shortLabel: 'Cá nhân',
    dotClass: 'bg-emerald-500',
    pillClass:
      'border-emerald-200/90 bg-emerald-50 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-800/60 dark:bg-emerald-950/70 dark:text-emerald-100',
    cardClass:
      'border-emerald-200/80 bg-emerald-50/60 dark:border-emerald-800/50 dark:bg-emerald-950/30',
    accentBarClass: 'bg-emerald-500',
    checkboxClass: 'accent-emerald-600',
  },
  TASK: {
    label: 'Hạn nhiệm vụ',
    shortLabel: 'Nhiệm vụ',
    dotClass: 'bg-amber-500',
    pillClass:
      'border-amber-200/90 bg-amber-50 text-amber-950 hover:bg-amber-100/80 dark:border-amber-800/60 dark:bg-amber-950/70 dark:text-amber-100',
    cardClass: 'border-amber-200/80 bg-amber-50/60 dark:border-amber-800/50 dark:bg-amber-950/30',
    accentBarClass: 'bg-amber-500',
    checkboxClass: 'accent-amber-600',
  },
};

export const MILESTONE_TYPE_LABELS: Record<CalendarMilestoneType, string> = {
  APPLICATION_START: 'Mở nhận hồ sơ',
  APPLICATION_END: 'Hạn nộp hồ sơ',
  REVIEW_START: 'Bắt đầu xét duyệt',
  REVIEW_END: 'Kết thúc xét duyệt',
  PUBLISHED: 'Công bố kết quả',
};

export const CYCLE_STATUS_META: Record<
  'DRAFT' | 'IN_PROGRESS' | 'ENDED',
  { label: string; badgeClass: string; dotClass: string }
> = {
  DRAFT: {
    label: 'Bản nháp',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200',
    dotClass: 'bg-slate-400',
  },
  IN_PROGRESS: {
    label: 'Đang diễn ra',
    badgeClass:
      'border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/60 dark:text-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  ENDED: {
    label: 'Đã kết thúc',
    badgeClass:
      'border-amber-200/90 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/60 dark:text-amber-200',
    dotClass: 'bg-amber-500',
  },
};
