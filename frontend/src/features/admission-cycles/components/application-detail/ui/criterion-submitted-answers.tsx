'use client';

import { Calendar, Check } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';

import { isoToDisplay } from '@/components/ui/date-input-utils';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { isFailedCreditsField } from '@/features/achievements/utils/criterion-floor';
import { normalizeFormLayout } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/form-layout.adapter';
import type {
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionScoringConfig,
  CriterionSectionBlock,
  CriterionTextBlock,
} from '@/features/scoring/types/scoring.types';
import { isOtherOptionValue, OTHER_OPTION_VALUE } from '@/features/scoring/utils/criterion-scoring';
import { cn } from '@/lib/utils';

interface CriterionSubmittedAnswersProps {
  fields: AchievementAttributeField[];
  formAttributes: Record<string, unknown>;
  layout?: CriterionFormLayout | null;
  scoringConfig?: CriterionScoringConfig | null;
}

function formatFieldBounds(field: AchievementAttributeField): string {
  const v = field.validation;
  if (!v) {
    return '';
  }
  if (isFailedCreditsField(field) && field.type === 'number') {
    const max = v.max !== undefined && v.max !== null ? v.max : 0;
    return v.integer ? `Tối đa ${max}, số nguyên` : `Tối đa ${max}`;
  }
  if (field.type === 'number') {
    const parts: string[] = [];
    if (v.min !== undefined && v.min !== null && v.max !== undefined && v.max !== null) {
      parts.push(v.min === v.max ? `chính xác ${v.min}` : `${v.min} – ${v.max}`);
    } else if (v.max !== undefined && v.max !== null) {
      parts.push(`tối đa ${v.max}`);
    } else if (v.min !== undefined && v.min !== null) {
      parts.push(`tối thiểu ${v.min}`);
    }
    if (v.integer) {
      parts.push('số nguyên');
    }
    return parts.length > 0 ? `Giới hạn: ${parts.join(', ')}` : '';
  }
  return '';
}

function isEmptyAnswer(value: unknown): boolean {
  if (value === null || value === undefined || value === '') {
    return true;
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return false;
}

function GoogleFormQuestionBody({
  field,
  getOptionScore,
  rawValue,
}: {
  field: AchievementAttributeField;
  getOptionScore: (field: AchievementAttributeField, optionValue: string) => number | undefined;
  rawValue: unknown;
}): ReactNode {
  if (isEmptyAnswer(rawValue)) {
    return (
      <div className="max-w-xs border-b border-dotted border-slate-300 pb-1.5 text-sm text-slate-400 italic dark:border-neutral-700 dark:text-neutral-500">
        Không có câu trả lời
      </div>
    );
  }

  if (field.type === 'select') {
    const selectedItems = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
    const selectedSet = new Set(selectedItems);
    const isMultiSelect = Boolean(
      Array.isArray(rawValue) ||
      (field.validation?.maxSelect &&
        (field.validation.maxSelect > 1 || field.validation.maxSelect === 0)),
    );
    const configuredOptions = field.options ?? [];
    const optionsToRender =
      configuredOptions.length > 0
        ? [...configuredOptions, ...selectedItems.filter((val) => !configuredOptions.includes(val))]
        : selectedItems;

    return (
      <div className="space-y-2">
        {optionsToRender.map((opt) => {
          const isSelected = selectedSet.has(opt);
          const score = getOptionScore(field, opt);
          return (
            <div
              key={opt}
              className={cn(
                'flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
                isSelected
                  ? 'bg-blue-50/90 font-semibold text-slate-900 dark:bg-blue-950/40 dark:text-neutral-100'
                  : 'text-slate-500 dark:text-neutral-400',
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center border-2',
                    isMultiSelect ? 'rounded-[4px]' : 'rounded-full',
                    isSelected
                      ? 'border-drive-blue bg-drive-blue text-white dark:border-blue-400 dark:bg-blue-500'
                      : 'border-slate-300 dark:border-neutral-600',
                  )}
                >
                  {isSelected &&
                    (isMultiSelect ? (
                      <Check className="size-3 stroke-[3]" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-white" />
                    ))}
                </span>
                <span className="break-words">{opt}</span>
              </div>

              {score !== undefined && isSelected && (
                <span className="bg-drive-blue-container/70 text-drive-blue-on-container shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold dark:bg-blue-950/70 dark:text-blue-200">
                  +{score}đ
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (field.type === 'date') {
    return (
      <div className="flex max-w-[230px] items-center justify-between border-b border-slate-300 pb-1.5 text-sm font-semibold text-slate-900 tabular-nums dark:border-neutral-700 dark:text-neutral-100">
        <span>{isoToDisplay(String(rawValue))}</span>
        <Calendar className="size-4 text-slate-400" aria-hidden="true" />
      </div>
    );
  }

  if (field.type === 'textarea') {
    return (
      <p className="rounded-lg border border-slate-200/80 bg-[#F8FAFD] px-3.5 py-2.5 text-sm leading-relaxed font-medium whitespace-pre-line text-slate-900 dark:border-neutral-800 dark:bg-neutral-800/60 dark:text-neutral-100">
        {String(rawValue)}
      </p>
    );
  }

  return (
    <div
      className={cn(
        'max-w-sm border-b border-slate-300 pb-1.5 text-base font-semibold text-slate-900 dark:border-neutral-700 dark:text-neutral-100',
        field.type === 'number' && 'tabular-nums',
      )}
    >
      {String(rawValue)}
    </div>
  );
}

/** Hiển thị câu trả lời sinh viên đã nộp theo định dạng thẻ biểu mẫu Google Forms đọc toàn màn. */
export function CriterionSubmittedAnswers({
  fields,
  formAttributes,
  layout,
  scoringConfig,
}: CriterionSubmittedAnswersProps) {
  const resolvedLayout = useMemo(() => normalizeFormLayout(layout, fields), [layout, fields]);
  const fieldsMap = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);

  const optionScoresMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!scoringConfig?.groups) {
      return map;
    }
    for (const group of scoringConfig.groups) {
      if (group.method === 'TIERS' && group.tiers) {
        for (const tier of group.tiers) {
          if (tier.optionValue !== undefined && tier.optionValue !== null) {
            map.set(`${group.fieldKey}:::${tier.optionValue}`, tier.score);
          }
        }
      }
    }
    return map;
  }, [scoringConfig]);

  const getOptionScore = (
    field: AchievementAttributeField,
    optionValue: string,
  ): number | undefined => {
    const exact = optionScoresMap.get(`${field.key}:::${optionValue}`);
    if (exact !== undefined) {
      return exact;
    }
    const configuredOptions = field.options ?? [];
    if (!isOtherOptionValue(optionValue) && configuredOptions.includes(optionValue)) {
      return undefined;
    }
    const separator = `${field.key}:::`;
    for (const [key, score] of optionScoresMap) {
      if (key.startsWith(separator) && isOtherOptionValue(key.slice(separator.length))) {
        return score;
      }
    }
    return optionScoresMap.get(`${field.key}:::${OTHER_OPTION_VALUE}`);
  };

  if (fields.length === 0) {
    const entries = Object.entries(formAttributes);
    if (entries.length === 0) {
      return null;
    }
    const formatFallback = (value: unknown): string => {
      if (isEmptyAnswer(value)) {
        return 'Không có câu trả lời';
      }
      if (Array.isArray(value)) {
        return value
          .map((item) =>
            typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item),
          )
          .join(', ');
      }
      if (typeof value === 'object' && value !== null) {
        return JSON.stringify(value);
      }
      return String(value);
    };
    return (
      <div className="space-y-3">
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="rounded-xl border border-[#dadce0] bg-white px-5 py-4 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900"
          >
            <p className="mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300">{key}</p>
            <div className="max-w-sm border-b border-slate-300 pb-1.5 text-sm font-semibold text-slate-900 dark:border-neutral-700 dark:text-neutral-100">
              {formatFallback(value)}
            </div>
          </div>
        ))}
      </div>
    );
  }

  const visibleBlocks = resolvedLayout.blocks.filter((block) => {
    if (block.type !== 'QUESTION') {
      return true;
    }
    const field = fieldsMap.get((block as CriterionQuestionBlock).fieldKey);
    return Boolean(field && field.type !== 'file');
  });

  if (visibleBlocks.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {visibleBlocks.map((block) => {
        if (block.type === 'SECTION') {
          const section = block as CriterionSectionBlock;
          return (
            <div key={section.id} className="pt-1">
              <div
                className={cn(
                  'bg-drive-blue inline-flex items-center px-3.5 py-1.5 text-xs font-semibold text-white',
                  section.description ? 'rounded-t-lg' : 'rounded-lg',
                )}
              >
                {section.title || 'Phần biểu mẫu'}
              </div>
              {section.description ? (
                <div className="rounded-tr-xl rounded-b-xl border border-[#dadce0] bg-white px-5 py-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="text-xs leading-relaxed whitespace-pre-line text-slate-600 dark:text-neutral-400">
                    {section.description}
                  </p>
                </div>
              ) : null}
            </div>
          );
        }

        if (block.type === 'TEXT') {
          const textBlock = block as CriterionTextBlock;
          return (
            <div
              key={textBlock.id}
              className="rounded-xl border border-[#dadce0] bg-white px-5 py-4 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900"
            >
              {textBlock.title ? (
                <h4 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                  {textBlock.title}
                </h4>
              ) : null}
              {textBlock.description ? (
                <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-slate-500 dark:text-neutral-400">
                  {textBlock.description}
                </p>
              ) : null}
            </div>
          );
        }

        const qBlock = block as CriterionQuestionBlock;
        const field = fieldsMap.get(qBlock.fieldKey);
        if (!field) {
          return null;
        }

        const rawValue = formAttributes[field.key];
        const boundsText = formatFieldBounds(field);

        return (
          <div
            key={qBlock.id}
            className="space-y-3 rounded-xl border border-[#dadce0] bg-white px-5 py-4 shadow-2xs sm:px-6 sm:py-5 dark:border-neutral-800 dark:bg-neutral-900"
          >
            <div>
              <p className="text-sm leading-snug font-medium text-slate-900 sm:text-[15px] dark:text-neutral-100">
                {field.label}
                {field.required && (
                  <span aria-hidden="true" className="ml-1 text-rose-600">
                    *
                  </span>
                )}
              </p>
              {qBlock.description ? (
                <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-slate-500 dark:text-neutral-400">
                  {qBlock.description}
                </p>
              ) : null}
              {boundsText ? (
                <p className="mt-0.5 text-[11px] text-slate-400 dark:text-neutral-500">
                  {boundsText}
                </p>
              ) : null}
            </div>

            <GoogleFormQuestionBody
              field={field}
              getOptionScore={getOptionScore}
              rawValue={rawValue}
            />
          </div>
        );
      })}
    </div>
  );
}
