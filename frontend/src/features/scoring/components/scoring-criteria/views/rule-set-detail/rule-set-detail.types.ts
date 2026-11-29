import type { RuleSetVersion } from '@/features/scoring/types/scoring.types';

export type RuleSetDetailSection = 'info' | 'criteria' | 'form';

export interface RuleSetDetailViewProps {
  initialRuleSetId?: string;
  initialVersionId?: string;
  initialOpenShare?: boolean;
  initialOpenDesigner?: boolean;
  onExit?: () => void;
  onOpenReuse?: (ruleSetId: string, versionId: string) => void;
  onResumeDraftWizard?: (ruleSetId: string, versionId: string) => void;
  isSystemTemplate?: boolean;
}

export function versionStatusLabel(version: RuleSetVersion): string {
  if (version.status === 'ARCHIVED') {
    return 'Đã lưu trữ';
  }
  if (version.status === 'DRAFT') {
    return 'Bản nháp';
  }
  if (version.editingForActiveCycles === true) {
    return 'Đang tạm khóa để sửa';
  }
  if (version.isActive === false) {
    return 'Dừng hoạt động';
  }
  return 'Đang hoạt động';
}

export function versionStatusTone(version: RuleSetVersion): {
  badgeClass: string;
  dotClass: string;
} {
  if (version.status === 'ARCHIVED') {
    return {
      badgeClass:
        'border-slate-200 bg-slate-100 text-slate-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
      dotClass: 'bg-slate-400',
    };
  }
  if (version.status === 'DRAFT' || version.editingForActiveCycles === true) {
    return {
      badgeClass:
        'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
      dotClass: 'bg-amber-500',
    };
  }
  if (version.isActive === false) {
    return {
      badgeClass:
        'border-slate-200/90 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
      dotClass: 'bg-slate-400',
    };
  }
  return {
    badgeClass:
      'border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
    dotClass: 'bg-emerald-500',
  };
}
