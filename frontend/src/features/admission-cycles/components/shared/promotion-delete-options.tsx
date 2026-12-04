'use client';

import { useId } from 'react';

import type { AdmissionCycleType } from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

const DELETE_OPTIONS_BY_TYPE: Record<
  'ADMISSION' | 'PROMOTION',
  ReadonlyArray<{ description: string; finalize: boolean; title: string }>
> = {
  PROMOTION: [
    {
      finalize: false,
      title: 'Hủy kết quả',
      description: 'Hủy toàn bộ hồ sơ. Sinh viên nộp hồ sơ mới khi đợt xét lên lớp tiếp theo mở.',
    },
    {
      finalize: true,
      title: 'Chốt kết quả',
      description:
        'Chốt lên lớp cho hồ sơ đã duyệt đạt. Sinh viên chưa nộp hoặc chưa có kết luận được ghi nhận không đạt và ở lại lớp hiện tại.',
    },
  ],
  ADMISSION: [
    {
      finalize: false,
      title: 'Hủy kết quả',
      description: 'Hủy toàn bộ hồ sơ của đợt này. Kết quả xét duyệt bị hủy và ẩn khỏi sinh viên.',
    },
    {
      finalize: true,
      title: 'Chốt kết quả',
      description:
        'Giữ kết quả cho hồ sơ đã duyệt đạt. Hồ sơ chưa nộp hoặc chưa có kết luận bị chốt không đạt trước khi xóa đợt.',
    },
  ],
};

interface PromotionDeleteOptionsProps {
  cycleType?: AdmissionCycleType;
  disabled: boolean;
  finalizePromotion: boolean;
  onChange: (finalize: boolean) => void;
}

export function PromotionDeleteOptions({
  cycleType = 'PROMOTION',
  disabled,
  finalizePromotion,
  onChange,
}: PromotionDeleteOptionsProps) {
  const groupName = useId();
  const options =
    cycleType === 'ADMISSION' ? DELETE_OPTIONS_BY_TYPE.ADMISSION : DELETE_OPTIONS_BY_TYPE.PROMOTION;

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-2 text-xs font-semibold text-slate-600 dark:text-neutral-300">
        Xử lý kết quả hồ sơ
      </legend>
      <div className="space-y-2.5">
        {options.map(({ finalize, title, description }) => {
          const optionId = `${groupName}-${finalize ? 'finalize' : 'cancel'}`;
          const selected = finalizePromotion === finalize;

          return (
            <label
              key={optionId}
              className={cn(
                'has-focus-visible:ring-drive-blue/40 flex min-h-11 items-start gap-3 rounded-2xl p-3.5 transition-all has-focus-visible:ring-2 sm:p-4',
                selected
                  ? 'bg-drive-blue-container/40 ring-drive-blue/70 ring-1.5 dark:bg-blue-950/35 dark:ring-blue-400/70'
                  : 'bg-drive-card/65 hover:bg-drive-card dark:bg-neutral-800/50 dark:hover:bg-neutral-800',
                disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
              )}
            >
              <input
                type="radio"
                name={groupName}
                checked={selected}
                aria-labelledby={`${optionId}-title`}
                aria-describedby={`${optionId}-description`}
                onChange={() => onChange(finalize)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border-[1.75px] transition-colors',
                  selected
                    ? 'border-drive-blue bg-white dark:border-blue-400 dark:bg-neutral-900'
                    : 'border-slate-400 bg-white dark:border-neutral-500 dark:bg-neutral-900',
                )}
              >
                {selected ? (
                  <span className="bg-drive-blue size-2.5 rounded-full dark:bg-blue-400" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  id={`${optionId}-title`}
                  className="block text-sm leading-snug font-semibold text-slate-900 dark:text-neutral-100"
                >
                  {title}
                </span>
                <span
                  id={`${optionId}-description`}
                  className="mt-0.5 block text-xs leading-relaxed text-slate-600 dark:text-neutral-400"
                >
                  {description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
