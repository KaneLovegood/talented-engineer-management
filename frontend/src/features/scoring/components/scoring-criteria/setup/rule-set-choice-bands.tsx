'use client';

import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

import { RuleSetFormBand } from './rule-set-form-band';

export const TEMPLATE_KIND_OPTIONS: Array<{
  caption: string;
  label: string;
  value: NonNullable<CreateRuleSetInput['templateKind']>;
}> = [
  {
    caption: 'Áp dụng cho vòng xét tuyển sinh viên mới vào chương trình KSTN.',
    label: 'Tuyển đầu vào',
    value: 'ADMISSION',
  },
  {
    caption: 'Áp dụng khi xét chuyển tiếp sinh viên đang học lên năm học tiếp theo.',
    label: 'Xét lên lớp',
    value: 'PROMOTION',
  },
  {
    caption: 'Áp dụng khi xét công nhận sinh viên hoàn thành toàn khóa chương trình.',
    label: 'Hoàn thành chương trình',
    value: 'COMPLETION',
  },
];

export const PUBLICATION_SCOPE_OPTIONS: Array<{
  caption: string;
  label: string;
  value: PublicationScope;
}> = [
  {
    caption: 'Áp dụng cho các chương trình thuộc Khoa / Đơn vị quản lý đã chọn.',
    label: 'Cấp Khoa / Viện',
    value: 'DEPARTMENT',
  },
  {
    caption: 'Chỉ áp dụng trong phạm vi ngành đào tạo đã chọn ở trên.',
    label: 'Cấp Ngành',
    value: 'SECTOR',
  },
  {
    caption: 'Có thể tham khảo và sử dụng chung cho các đơn vị trên toàn trường.',
    label: 'Toàn trường',
    value: 'SCHOOL_WIDE',
  },
];

interface RuleSetChoiceBandsProps {
  isReadOnly: boolean;
  onPublicationScopeChange: (value: PublicationScope) => void;
  onTemplateKindChange: (value: NonNullable<CreateRuleSetInput['templateKind']>) => void;
  publicationScope: PublicationScope;
  saving: boolean;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
}

/**
 * Concept G Bands 2 & 3:
 * - Band 2: Segmented Pill RadioGroup for Loại đánh giá (synced with AdmissionCycleCreateView).
 * - Band 3: Radio Check-Tiles for Phạm vi công bố (synced with TemplateScopeSelector).
 */
export function RuleSetChoiceBands({
  isReadOnly,
  onPublicationScopeChange,
  onTemplateKindChange,
  publicationScope,
  saving,
  templateKind,
}: RuleSetChoiceBandsProps) {
  const activeKindOption =
    TEMPLATE_KIND_OPTIONS.find((item) => item.value === templateKind) ?? TEMPLATE_KIND_OPTIONS[0];
  const activeScopeOption =
    PUBLICATION_SCOPE_OPTIONS.find((item) => item.value === publicationScope) ??
    PUBLICATION_SCOPE_OPTIONS[0];

  return (
    <>
      <RuleSetFormBand
        title="Loại đánh giá"
        caption="Giai đoạn xét duyệt áp dụng bộ tiêu chí"
        required
      >
        <div className="space-y-2">
          <div
            role="radiogroup"
            aria-label="Loại đánh giá"
            className="bg-drive-card grid w-full grid-cols-1 gap-1 rounded-2xl border border-slate-200/80 p-1 sm:grid-cols-3 sm:rounded-full dark:border-neutral-700 dark:bg-neutral-800/80"
          >
            {TEMPLATE_KIND_OPTIONS.map((item) => {
              const isSelected = templateKind === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={saving || isReadOnly}
                  onClick={() => onTemplateKindChange(item.value)}
                  className={cn(
                    'focus-visible:ring-drive-blue/35 flex min-h-8.5 w-full items-center justify-center rounded-xl px-2.5 py-1.5 text-center text-xs font-semibold whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:rounded-full lg:px-3.5 lg:text-sm',
                    isSelected
                      ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs dark:bg-blue-950/90 dark:text-blue-200'
                      : isReadOnly
                        ? 'text-slate-400 dark:text-neutral-500'
                        : 'cursor-pointer text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-700/50 dark:hover:text-neutral-100',
                    (saving || isReadOnly) && 'cursor-default',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
            {activeKindOption.caption}
          </p>
        </div>
      </RuleSetFormBand>

      <RuleSetFormBand
        title="Phạm vi công bố"
        caption="Mức độ hiệu lực và quyền áp dụng trên hệ thống"
        required
      >
        <div className="space-y-2">
          <div
            role="radiogroup"
            aria-label="Phạm vi công bố"
            className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {PUBLICATION_SCOPE_OPTIONS.map((item) => {
              const isSelected = publicationScope === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={saving || isReadOnly}
                  onClick={() => onPublicationScopeChange(item.value)}
                  className={cn(
                    'flex min-h-10.5 w-full items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/25 lg:text-sm',
                    isSelected
                      ? 'border-drive-blue/50 bg-drive-blue-container/45 text-drive-blue font-semibold dark:border-blue-500/45 dark:bg-blue-950/55 dark:text-blue-200'
                      : isReadOnly
                        ? 'border-slate-200/70 bg-slate-50/70 text-slate-400 dark:border-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-500'
                        : 'cursor-pointer border-slate-300 bg-white font-medium text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-neutral-600 dark:hover:bg-neutral-800',
                    (saving || isReadOnly) && 'cursor-default',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
                      isSelected
                        ? 'border-drive-blue bg-white dark:border-blue-400 dark:bg-neutral-900'
                        : 'border-slate-300 bg-white dark:border-neutral-600 dark:bg-neutral-900',
                    )}
                  >
                    {isSelected && (
                      <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
            {activeScopeOption.caption}
          </p>
        </div>
      </RuleSetFormBand>
    </>
  );
}
