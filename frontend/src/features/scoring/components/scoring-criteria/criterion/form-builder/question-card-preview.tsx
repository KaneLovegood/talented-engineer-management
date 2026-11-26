'use client';

import { Calendar, ChevronDown, CloudUpload } from 'lucide-react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionQuestionBlock,
  QuestionControl,
} from '@/features/scoring/types/scoring.types';

export interface QuestionCardPreviewProps {
  block: CriterionQuestionBlock;
  field: AchievementAttributeField;
  control: QuestionControl;
}

/** Compact inactive Google Forms preview rendered when a question card is not focused. */
export function QuestionCardPreview({ block, control, field }: QuestionCardPreviewProps) {
  const isMultiSelect = Boolean(
    field.validation?.maxSelect &&
    (field.validation.maxSelect > 1 || field.validation.maxSelect === 0),
  );

  return (
    <div className="cursor-pointer space-y-4">
      <div>
        <h4 className="text-fg text-base leading-snug font-normal">
          {field.label || 'Quy tắc chưa đặt tên'}
          {field.required && (
            <span className="text-danger ml-1 font-medium" aria-hidden="true">
              *
            </span>
          )}
        </h4>
        {block.description && (
          <p className="text-fg-muted mt-1 text-[13px] leading-relaxed whitespace-pre-line">
            {block.description}
          </p>
        )}
      </div>

      <div>
        {field.type === 'select' && control === 'radio' && (
          <div className="space-y-2.5">
            {field.validation?.maxSelect && field.validation.maxSelect > 1 && (
              <span className="bg-warn-soft text-warn inline-block rounded-full px-2.5 py-0.5 text-xs font-medium">
                Tối đa {field.validation.maxSelect} lựa chọn
              </span>
            )}
            {(field.options?.slice(0, 4) ?? ['Lựa chọn 1', 'Lựa chọn 2']).map((opt, i) => (
              <div key={i} className="text-fg flex items-center gap-3 text-[13px]">
                <span
                  aria-hidden="true"
                  className={
                    isMultiSelect
                      ? 'border-line-strong/65 size-4 shrink-0 rounded-[3px] border-2'
                      : 'border-line-strong/65 size-4 shrink-0 rounded-full border-2'
                  }
                />
                <span>{opt}</span>
              </div>
            ))}
            {field.validation?.allowOther && (
              <div className="text-fg-subtle flex items-center gap-3 text-[13px]">
                <span
                  aria-hidden="true"
                  className={
                    isMultiSelect
                      ? 'border-line-strong/50 size-4 shrink-0 rounded-[3px] border-2'
                      : 'border-line-strong/50 size-4 shrink-0 rounded-full border-2'
                  }
                />
                <span className="border-line-strong/60 min-w-[140px] border-b border-dotted pb-0.5 italic">
                  Mục khác...
                </span>
              </div>
            )}
            {(field.options?.length ?? 0) > 4 && (
              <p className="text-fg-subtle pl-7 text-xs">
                + {field.options ? field.options.length - 4 : 0} lựa chọn khác
              </p>
            )}
          </div>
        )}

        {field.type === 'select' && control === 'scale' && (
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {(field.options ?? ['1', '2', '3', '4', '5']).map((opt, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <span className="text-fg-muted text-xs font-medium tabular-nums">{opt}</span>
                <span
                  aria-hidden="true"
                  className="border-line-strong/65 size-4 rounded-full border-2"
                />
              </div>
            ))}
          </div>
        )}

        {field.type === 'select' && control === 'dropdown' && (
          <div className="border-line/80 bg-surface text-fg-subtle flex h-10 max-w-[260px] items-center justify-between rounded-md border px-3 text-[13px]">
            <span>Chọn</span>
            <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
          </div>
        )}

        {field.type === 'number' && (
          <div className="border-line-strong/60 text-fg-subtle max-w-[240px] border-b border-dotted pb-1.5 text-[13px]">
            Văn bản trả lời dạng số
          </div>
        )}

        {field.type === 'text' && (
          <div className="border-line-strong/60 text-fg-subtle max-w-xs border-b border-dotted pb-1.5 text-[13px]">
            Văn bản câu trả lời ngắn
          </div>
        )}

        {field.type === 'textarea' && (
          <div className="border-line-strong/60 text-fg-subtle max-w-lg border-b border-dotted pb-1.5 text-[13px]">
            Văn bản câu trả lời dài
          </div>
        )}

        {field.type === 'date' && (
          <div className="border-line-strong/60 text-fg-subtle flex max-w-[210px] items-center justify-between border-b border-dotted pb-1.5 text-[13px]">
            <span>Ngày, tháng, năm</span>
            <Calendar className="size-4 shrink-0 opacity-75" aria-hidden="true" />
          </div>
        )}

        {field.type === 'file' && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="border-line/85 bg-surface text-accent inline-flex h-9 items-center gap-2 rounded-md border px-3.5 text-xs font-medium shadow-2xs">
                <CloudUpload className="size-4 shrink-0" aria-hidden="true" />
                <span>Thêm tệp</span>
              </span>
              <span className="text-fg-muted text-xs">
                Sinh viên tải tệp lên (tối đa {field.validation?.maxFiles ?? 1} tệp)
              </span>
            </div>
            <span className="text-fg-subtle text-xs tabular-nums">
              Tối đa {field.validation?.maxFileSizeMb ?? 10} MB
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
