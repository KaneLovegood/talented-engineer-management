import type { ScoringRuleSet, SystemScoringTemplate } from '@/features/scoring/types/scoring.types';

export type RuleSetCardStatus = 'DRAFT' | 'PUBLISHED' | 'EDITING_FOR_CYCLE' | 'INACTIVE';

export type RuleSetSortField = 'cohort' | 'name' | 'kind' | 'version' | 'status';

export type TemplateSortField = 'code' | 'name' | 'kind' | 'count' | 'version' | 'status';

export type TemplateDisplayStatus = 'PUBLISHED' | 'DRAFT' | 'INACTIVE';

export const RULE_SET_KIND_LABELS: Record<'ADMISSION' | 'PROMOTION' | 'COMPLETION', string> = {
  ADMISSION: 'Tuyển đầu vào',
  COMPLETION: 'Hoàn thành chương trình',
  PROMOTION: 'Xét lên lớp',
};

export const TEMPLATE_KIND_LABELS: Record<string, string> = {
  ADMISSION: 'Xét tuyển',
  COMPLETION: 'Tốt nghiệp',
  PROMOTION: 'Sàng lọc',
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
};

export function getRuleSetCardStatus(ruleSet: ScoringRuleSet): RuleSetCardStatus {
  if (ruleSet.latestVersion?.status === 'DRAFT') {
    return 'DRAFT';
  }
  if (ruleSet.latestVersion?.editingForActiveCycles === true) {
    return 'EDITING_FOR_CYCLE';
  }
  if (ruleSet.latestVersion?.isActive === false) {
    return 'INACTIVE';
  }
  return ruleSet.latestVersion?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
}

export function ruleSetStatusLabel(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'Hoạt động';
    case 'EDITING_FOR_CYCLE':
      return 'Đang tạm khóa để sửa';
    case 'INACTIVE':
      return 'Dừng hoạt động';
    default:
      return 'Bản nháp';
  }
}

export function ruleSetStatusDotClass(status: RuleSetCardStatus): string {
  switch (status) {
    case 'PUBLISHED':
      return 'bg-emerald-500';
    case 'EDITING_FOR_CYCLE':
      return 'bg-amber-500';
    case 'INACTIVE':
      return 'bg-slate-400';
    default:
      return 'bg-amber-500';
  }
}

export function getTemplateStatus(template: SystemScoringTemplate): TemplateDisplayStatus {
  if (!template.isActive) {
    return 'INACTIVE';
  }
  return template.latestVersion?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
}

export function getTemplateStatusMeta(status: TemplateDisplayStatus) {
  switch (status) {
    case 'PUBLISHED':
      return { dotClassName: 'bg-emerald-500', label: 'Hoạt động' };
    case 'DRAFT':
      return { dotClassName: 'bg-amber-500', label: 'Bản nháp' };
    case 'INACTIVE':
      return { dotClassName: 'bg-slate-400', label: 'Dừng hoạt động' };
  }
}

export function nonEmptyText(value: string | null | undefined, fallback: string): string {
  return value && value.trim().length > 0 ? value : fallback;
}
