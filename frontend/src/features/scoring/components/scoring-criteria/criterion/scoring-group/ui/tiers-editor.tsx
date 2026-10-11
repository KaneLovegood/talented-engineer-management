'use client';

import { Plus, Trash2 } from 'lucide-react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import type { TierRule } from '@/features/scoring/types/scoring.types';
import {
  isOtherOptionValue,
  OTHER_OPTION_VALUE,
} from '@/features/scoring/utils/criterion-scoring';

import { detectTierMode, formatTierDescription, type TierMode } from '../lib/scoring-group-lib';

interface TiersEditorProps {
  field: AchievementAttributeField;
  onChange: (tiers: TierRule[]) => void;
  tiers: TierRule[];
}

export function TiersEditor({ field, onChange, tiers }: TiersEditorProps) {
  if (field.type === 'select') {
    const options = field.options ?? [];

    // "Mục khác" (validation.allowOther) không nằm trong options nên cần dòng điểm riêng,
    // key về optionValue 'Khác' mà engine đã khớp theo prefix (Khác / Khác: ...).
    // Nếu options đã có sẵn một phương án tên "Khác" thì dùng chung dòng đó.
    const hasLiteralOtherOption = options.some((opt) => isOtherOptionValue(opt));
    const showOtherRow = Boolean(field.validation?.allowOther) && !hasLiteralOtherOption;
    const scoredOptions = showOtherRow ? [...options, OTHER_OPTION_VALUE] : options;

    // Ensure all options are present in tiers
    const currentMap = new Map<string, number>();
    tiers.forEach((t) => {
      if (t.optionValue !== undefined) {
        currentMap.set(t.optionValue, t.score);
      }
    });

    const updateOptionScore = (opt: string, score: number) => {
      const nextTiers = scoredOptions.map((optionValue) => ({
        optionValue,
        score: optionValue === opt ? score : (currentMap.get(optionValue) ?? 0),
      }));
      onChange(nextTiers);
    };

    if (scoredOptions.length === 0) {
      return (
        <p className="py-2 text-xs text-amber-700 italic">
          Trường lựa chọn này chưa có danh sách phương án. Vui lòng thêm các phương án ở trên trước.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        <p className="text-[11px] text-slate-500">
          Điểm quy đổi cho từng lựa chọn (hỗ trợ cả điểm âm):
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {scoredOptions.map((opt) => {
            const isOtherRow = showOtherRow && opt === OTHER_OPTION_VALUE;
            const currentScore = currentMap.get(opt) ?? 0;
            return (
              <div
                key={opt}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2"
              >
                <span
                  className="truncate text-xs font-medium text-slate-800"
                  title={isOtherRow ? 'Khác (câu trả lời tự do "Mục khác")' : opt}
                >
                  {isOtherRow ? 'Mục khác' : opt}
                </span>
                <div className="flex w-20 shrink-0 items-center gap-1 sm:w-24">
                  <NumberInput
                    className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 text-center font-mono text-xs text-slate-900 transition outline-none focus:border-slate-800"
                    value={currentScore}
                    onChange={(val) =>
                      updateOptionScore(
                        opt,
                        Number.isNaN(val) ? (undefined as unknown as number) : val,
                      )
                    }
                    placeholder="0"
                  />
                  <span className="text-xs font-semibold text-slate-400">đ</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Number range tiers
  const addRangeTier = () => {
    onChange([
      ...tiers,
      { mode: 'gte', min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 10 },
    ]);
  };

  const updateTier = (index: number, patch: Partial<TierRule>) => {
    const next = [...tiers];
    const target = next[index];
    if (target) {
      next[index] = { ...target, ...patch };
      onChange(next);
    }
  };

  const handleModeChange = (index: number, mode: TierMode) => {
    const current = tiers[index];
    if (!current) {
      return;
    }
    const fallbackNum = current.min ?? current.max ?? 0;

    switch (mode) {
      case 'gte':
        updateTier(index, {
          mode: 'gte',
          min: fallbackNum,
          minInclusive: true,
          max: undefined,
          maxInclusive: false,
        });
        break;
      case 'gt':
        updateTier(index, {
          mode: 'gt',
          min: fallbackNum,
          minInclusive: false,
          max: undefined,
          maxInclusive: false,
        });
        break;
      case 'range':
        updateTier(index, {
          mode: 'range',
          min: current.min ?? fallbackNum,
          minInclusive: true,
          max: current.max ?? fallbackNum + 10,
          maxInclusive: false,
        });
        break;
      case 'range_inc':
        updateTier(index, {
          mode: 'range_inc',
          min: current.min ?? fallbackNum,
          minInclusive: true,
          max: current.max ?? fallbackNum + 10,
          maxInclusive: true,
        });
        break;
      case 'lt':
        updateTier(index, {
          mode: 'lt',
          min: undefined,
          minInclusive: false,
          max: current.max ?? fallbackNum,
          maxInclusive: false,
        });
        break;
      case 'lte':
        updateTier(index, {
          mode: 'lte',
          min: undefined,
          minInclusive: false,
          max: current.max ?? fallbackNum,
          maxInclusive: true,
        });
        break;
      case 'all':
        updateTier(index, {
          mode: 'all',
          min: undefined,
          minInclusive: false,
          max: undefined,
          maxInclusive: false,
        });
        break;
    }
  };

  const removeTier = (index: number) => {
    onChange(tiers.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-slate-500">
          Thiết lập các mức điểm cho từng điều kiện đạt được:
        </p>
        <button
          type="button"
          onClick={addRangeTier}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <Plus aria-hidden="true" className="size-3" />
          <span>Thêm mức</span>
        </button>
      </div>

      {tiers.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
          Chưa có mức điểm nào. Nhấn &quot;Thêm mức&quot; để thiết lập.
        </div>
      ) : (
        <div className="space-y-2">
          {tiers.map((tier, idx) => {
            const mode = detectTierMode(tier);
            const desc = formatTierDescription(tier, field.label);
            let scoreDisplay = '0';
            if (tier.score !== undefined && !Number.isNaN(tier.score)) {
              scoreDisplay = tier.score > 0 ? `+${tier.score}` : `${tier.score}`;
            }

            return (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-slate-200/80 bg-white p-2.5 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Left: Badge + Condition controls */}
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    {/* Badge Index */}
                    <span className="grid size-5.5 shrink-0 place-items-center rounded bg-slate-100 font-mono text-[11px] font-semibold text-slate-700">
                      {idx + 1}
                    </span>

                    {/* Mode dropdown */}
                    <select
                      value={mode}
                      onChange={(e) => handleModeChange(idx, e.target.value as TierMode)}
                      className="h-7.5 shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-800 transition outline-none focus:border-slate-800"
                    >
                      <option value="gte">≥ Từ mốc trở lên</option>
                      <option value="range">Khoảng [Từ A đến dưới B)</option>
                      <option value="range_inc">Khoảng [Từ A đến B] (lấy cả B)</option>
                      <option value="lt">&lt; Dưới mốc</option>
                      <option value="lte">≤ Tối đa</option>
                      <option value="gt">&gt; Lớn hơn mốc</option>
                      <option value="all">Mọi mức (Không giới hạn)</option>
                    </select>

                    {/* Mode specific inputs */}
                    {(mode === 'gte' || mode === 'gt') && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <span className="text-[11px] text-slate-400">Mốc:</span>
                        <div className="w-16 sm:w-20">
                          <NumberInput
                            className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 transition outline-none focus:border-slate-800"
                            value={tier.min}
                            onChange={(v) =>
                              updateTier(idx, { mode, min: Number.isNaN(v) ? undefined : v })
                            }
                            placeholder="0"
                          />
                        </div>
                      </div>
                    )}

                    {(mode === 'range' || mode === 'range_inc') && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <span className="text-[11px] text-slate-400">Từ:</span>
                        <div className="w-14 sm:w-16">
                          <NumberInput
                            className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 transition outline-none focus:border-slate-800"
                            value={tier.min}
                            onChange={(v) =>
                              updateTier(idx, { mode, min: Number.isNaN(v) ? undefined : v })
                            }
                            placeholder="0"
                          />
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {mode === 'range' ? 'đến dưới:' : 'đến:'}
                        </span>
                        <div className="w-14 sm:w-16">
                          <NumberInput
                            className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 transition outline-none focus:border-slate-800"
                            value={tier.max}
                            onChange={(v) =>
                              updateTier(idx, { mode, max: Number.isNaN(v) ? undefined : v })
                            }
                            placeholder="10"
                          />
                        </div>
                      </div>
                    )}

                    {(mode === 'lt' || mode === 'lte') && (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <span className="text-[11px] text-slate-400">Mốc:</span>
                        <div className="w-16 sm:w-20">
                          <NumberInput
                            className="h-7.5 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 transition outline-none focus:border-slate-800"
                            value={tier.max}
                            onChange={(v) =>
                              updateTier(idx, { mode, max: Number.isNaN(v) ? undefined : v })
                            }
                            placeholder="0"
                          />
                        </div>
                      </div>
                    )}

                    {mode === 'all' && (
                      <span className="text-xs text-slate-400 italic">
                        Áp dụng cho mọi giá trị {field.label}
                      </span>
                    )}
                  </div>

                  {/* Right: Score + Delete */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-0.5">
                      <span className="text-[11px] font-medium text-slate-500">Điểm:</span>
                      <div className="flex w-14 items-center gap-0.5 sm:w-16">
                        <NumberInput
                          className="h-6.5 w-full border-0 bg-transparent px-1 text-center font-mono text-xs font-semibold text-slate-900 outline-none"
                          value={tier.score}
                          onChange={(v) =>
                            updateTier(idx, {
                              mode,
                              score: Number.isNaN(v) ? (undefined as unknown as number) : v,
                            })
                          }
                          placeholder="0"
                        />
                        <span className="text-xs font-semibold text-slate-400">đ</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeTier(idx)}
                      aria-label={`Xoá mức ${idx + 1}`}
                      className="grid size-7 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 aria-hidden="true" className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Natural Vietnamese explanation row */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded bg-slate-50/70 px-2.5 py-1 font-mono text-[11px] text-slate-600">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 text-slate-400">→</span>
                    <span className="truncate font-sans sm:whitespace-normal">{desc}</span>
                  </div>
                  <span className="shrink-0 font-semibold text-slate-900">{scoreDisplay} điểm</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
