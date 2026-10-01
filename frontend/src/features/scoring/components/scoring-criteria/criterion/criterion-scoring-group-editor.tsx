import {
  AlertCircle,
  Check,
  Edit2,
  Grid3X3,
  Layers,
  Plus,
  RotateCcw,
  Sliders,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import type {
  LinearRule,
  MatrixAxis,
  MatrixCell,
  ScoringGroup,
  ScoringMethod,
  TierRule,
} from '@/features/scoring/types/scoring.types';
import {
  appendOtherTierIfNeeded,
  isOtherOptionValue,
  OTHER_OPTION_VALUE,
} from '@/features/scoring/utils/criterion-scoring';
import { notification } from '@/lib/notification';

const fieldClass =
  'h-8.5 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-800 focus:ring-1 focus:ring-slate-800/10';

const METHOD_GUIDES: Record<
  ScoringMethod,
  {
    title: string;
    description: string;
    suggestion: string;
  }
> = {
  TIERS: {
    title: 'Mức điểm cố định',
    description:
      'Gán mức điểm cố định cho từng phương án lựa chọn hoặc từng khoảng giá trị [Từ - Đến].',
    suggestion:
      'Xếp loại (Xuất sắc / Giỏi), cấp giải thưởng (Nhất / Nhì / Ba), khoảng điểm TOEIC / IELTS, điểm rèn luyện.',
  },
  LINEAR: {
    title: 'Mức điểm tăng/giảm',
    description:
      'Điểm cơ bản tại mốc đầu, sau đó mỗi bước tăng/giảm giá trị sẽ tự động cộng/trừ điểm.',
    suggestion:
      'Điểm GPA (ví dụ: từ 3.2, mỗi 0.1 cộng +0.25đ), số tín chỉ tích lũy, số giờ nghiên cứu / tập huấn.',
  },
  MATRIX: {
    title: 'Bảng tra 2 điều kiện',
    description:
      'Kết hợp đồng thời 2 trường thông tin (Hàng × Cột) để tra cứu điểm tại các ô giao nhau.',
    suggestion:
      'Tiêu chí phụ thuộc 2 yếu tố (ví dụ: Cấp giải thưởng × Vai trò, Hạng bài báo Q1-Q4 × Tác giả chính/đồng tác giả).',
  },
};

function MethodPillOption({
  active,
  label,
  method,
  onClick,
}: {
  active: boolean;
  label: string;
  method: ScoringMethod;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const guide = METHOD_GUIDES[method];

  return (
    <div className="relative inline-block">
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
          active
            ? 'bg-accent font-semibold text-white shadow-2xs'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {label}
      </button>

      {hovered && (
        <div className="border-line-strong text-fg pointer-events-none absolute top-full left-1/2 z-50 mt-2 w-72 -translate-x-1/2 rounded-xl border bg-white p-3 text-xs shadow-xl duration-150 sm:w-80">
          {/* Arrow */}
          <div className="border-line-strong absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-t border-l bg-white" />

          <div className="relative z-10 space-y-1.5 text-left">
            <div className="text-accent flex items-center gap-1.5 font-bold">
              {method === 'TIERS' && <Layers className="text-accent size-3.5" />}
              {method === 'LINEAR' && <Sliders className="text-accent size-3.5" />}
              {method === 'MATRIX' && <Grid3X3 className="text-accent size-3.5" />}
              <span>{guide.title}</span>
            </div>

            <p className="text-fg-muted text-[11px] leading-relaxed">{guide.description}</p>

            <div className="bg-ok-soft bg-ok-soft text-ok rounded-md border p-2 text-[10px] leading-relaxed">
              💡 <strong>Gợi ý:</strong> {guide.suggestion}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CriterionScoringGroupEditor({
  allFields,
  field,
  group,
  onChange,
  onRemove,
  onDone,
  defaultCollapsed = false,
}: {
  allFields: AchievementAttributeField[];
  field: AchievementAttributeField;
  group: ScoringGroup;
  onChange: (group: ScoringGroup) => void;
  onRemove?: () => void;
  onDone?: () => void;
  defaultCollapsed?: boolean;
}) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const isNumberField = field.type === 'number';
  const availableSecondaryFields = useMemo(
    () =>
      allFields.filter((f) => f.key !== field.key && (f.type === 'number' || f.type === 'select')),
    [allFields, field.key],
  );

  const collapsedSummary = useMemo(() => {
    if (group.method === 'LINEAR' && group.linear) {
      const { threshold, baseScore, unitSize, pointsPerUnit, bonusThreshold, bonusScore, cap } =
        group.linear;
      let text = `Từ ${threshold ?? 0}: khởi điểm ${baseScore ?? 0}đ; cứ mỗi +${unitSize ?? 1} thì ${pointsPerUnit && pointsPerUnit >= 0 ? `+${pointsPerUnit}` : (pointsPerUnit ?? 0)}đ.`;
      const hasBonus =
        bonusThreshold !== undefined &&
        bonusThreshold !== null &&
        String(bonusThreshold).trim() !== '' &&
        bonusScore !== undefined &&
        bonusScore !== null &&
        String(bonusScore).trim() !== '' &&
        !Number.isNaN(Number(bonusThreshold)) &&
        !Number.isNaN(Number(bonusScore));
      if (hasBonus) {
        text += ` Đạt ≥ ${bonusThreshold}: +${bonusScore}đ thưởng.`;
      }
      const rawCap =
        cap !== undefined && cap !== null && String(cap).trim() !== '' ? Number(cap) : undefined;
      if (rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0) {
        text += ` Tối đa ${rawCap}đ.`;
      }
      return text;
    }
    if (group.method === 'TIERS') {
      const tiers = group.tiers ?? [];
      if (field.type === 'select') {
        const parts = tiers
          .filter((t) => t.optionValue !== undefined)
          .map((t) => `${t.optionValue} (${t.score > 0 ? `+${t.score}` : t.score}đ)`);
        return parts.length > 0 ? parts.join(', ') : 'Chưa thiết lập mức điểm lựa chọn';
      }
      return `${tiers.length} mức điểm thiết lập`;
    }
    if (group.method === 'MATRIX') {
      const secField = availableSecondaryFields.find((f) => f.key === group.secondaryFieldKey);
      return `Kết hợp với "${secField?.label ?? group.secondaryFieldKey ?? 'chưa chọn'}": ${(group.matrix ?? []).length} ô tra cứu điểm`;
    }
    return 'Chưa cấu hình chi tiết';
  }, [group, field.label, field.type, availableSecondaryFields]);

  const handleSaveRule = () => {
    if (group.method === 'LINEAR' && group.linear) {
      if (!group.linear.unitSize || group.linear.unitSize <= 0) {
        notification.error('Quy tắc mức điểm tăng/giảm: bước tăng (unitSize) phải lớn hơn 0.');
        return;
      }
      const cap =
        group.linear.cap !== undefined &&
        group.linear.cap !== null &&
        String(group.linear.cap).trim() !== '' &&
        !Number.isNaN(Number(group.linear.cap)) &&
        Number(group.linear.cap) > 0
          ? Number(group.linear.cap)
          : undefined;
      if (cap !== undefined && cap < group.linear.baseScore) {
        notification.error(
          'Quy tắc mức điểm tăng/giảm: điểm trần phải lớn hơn hoặc bằng điểm cơ bản.',
        );
        return;
      }
      if (
        group.linear.bonusThreshold !== undefined &&
        (group.linear.bonusScore === undefined || Number.isNaN(group.linear.bonusScore))
      ) {
        notification.error('Quy tắc mức điểm tăng/giảm: vui lòng nhập số điểm cộng thêm.');
        return;
      }
    }
    if (group.method === 'MATRIX') {
      if (!group.secondaryFieldKey) {
        notification.error('Quy tắc bảng tra 2 điều kiện: vui lòng chọn trường thứ hai.');
        return;
      }
    }
    notification.success(`Đã lưu cấu hình quy tắc chấm điểm cho "${field.label}".`);
    setIsCollapsed(true);
    onDone?.();
  };

  const handleReset = () => {
    if (group.method === 'TIERS') {
      const tiers: TierRule[] =
        field.type === 'select'
          ? appendOtherTierIfNeeded(
              (field.options ?? []).map((opt) => ({ optionValue: opt, score: 1 })),
              field,
              (optionValue) => ({ optionValue, score: 1 }),
            )
          : [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 1 }];

      onChange({
        ...group,
        tiers,
        linear: null,
        matrix: undefined,
        secondaryFieldKey: null,
        disqualifyIfUnmatched: false,
      });
    } else if (group.method === 'LINEAR') {
      onChange({
        ...group,
        linear: {
          threshold: 0,
          baseScore: 1,
          unitSize: 1,
          pointsPerUnit: 1,
          cap: undefined,
          bonusThreshold: undefined,
          bonusScore: undefined,
        },
        tiers: undefined,
        matrix: undefined,
        secondaryFieldKey: null,
        disqualifyIfUnmatched: false,
      });
    } else if (group.method === 'MATRIX') {
      const secondary = availableSecondaryFields[0]?.key ?? null;
      onChange({
        ...group,
        secondaryFieldKey: secondary,
        matrix: [],
        tiers: undefined,
        linear: null,
        disqualifyIfUnmatched: false,
      });
    }
  };

  const handleMethodChange = (newMethod: ScoringMethod) => {
    if (newMethod === group.method) {
      return;
    }

    if (newMethod === 'TIERS') {
      const tiers: TierRule[] =
        field.type === 'select'
          ? appendOtherTierIfNeeded(
              (field.options ?? []).map((opt) => ({ optionValue: opt, score: 1 })),
              field,
              (optionValue) => ({ optionValue, score: 1 }),
            )
          : [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 1 }];

      onChange({
        ...group,
        method: 'TIERS',
        tiers,
        linear: null,
        matrix: undefined,
        secondaryFieldKey: null,
      });
    } else if (newMethod === 'LINEAR') {
      onChange({
        ...group,
        method: 'LINEAR',
        linear: {
          threshold: 0,
          baseScore: 1,
          unitSize: 1,
          pointsPerUnit: 1,
          cap: undefined,
          bonusThreshold: undefined,
          bonusScore: undefined,
        },
        tiers: undefined,
        matrix: undefined,
        secondaryFieldKey: null,
      });
    } else if (newMethod === 'MATRIX') {
      const secondary = availableSecondaryFields[0]?.key ?? null;
      onChange({
        ...group,
        method: 'MATRIX',
        secondaryFieldKey: secondary,
        matrix: [],
        tiers: undefined,
        linear: null,
      });
    }
  };

  // ---------------------------------------------------------------------------
  // COLLAPSED VIEW: Compact summary card with "Chỉnh sửa" button
  // ---------------------------------------------------------------------------
  if (isCollapsed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs transition">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="grid size-7 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-2xs">
            {group.method === 'TIERS' && <Layers className="size-3.5" />}
            {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
            {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-900">
                {group.method === 'TIERS' && 'Mức điểm cố định'}
                {group.method === 'LINEAR' && 'Mức điểm tăng/giảm'}
                {group.method === 'MATRIX' && 'Bảng tra 2 điều kiện'}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
              {collapsedSummary}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <Edit2 className="size-3 text-slate-500" />
            <span>Chỉnh sửa</span>
          </button>

          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              title="Xoá quy tắc tính điểm này"
              className="grid size-6 place-items-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 text-xs text-slate-800 transition sm:p-5">
      {/* Header: Method segmented control & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/60 pb-3">
        {/* Method Segmented Selector */}
        <div
          role="radiogroup"
          aria-label="Phương thức chấm điểm"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs"
        >
          <MethodPillOption
            active={group.method === 'TIERS'}
            label="Mức điểm cố định"
            method="TIERS"
            onClick={() => handleMethodChange('TIERS')}
          />
          {isNumberField && (
            <MethodPillOption
              active={group.method === 'LINEAR'}
              label="Mức điểm tăng/giảm"
              method="LINEAR"
              onClick={() => handleMethodChange('LINEAR')}
            />
          )}
          <MethodPillOption
            active={group.method === 'MATRIX'}
            label="Bảng tra 2 điều kiện"
            method="MATRIX"
            onClick={() => handleMethodChange('MATRIX')}
          />
        </div>

        {/* Right side actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            title="Đặt lại quy tắc về mặc định"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
          >
            <RotateCcw className="size-3" />
            <span>Đặt lại</span>
          </button>

          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              title="Xóa quy tắc tính điểm"
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 transition hover:text-rose-700"
            >
              <Trash2 className="size-3" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      {/* Body per method */}
      <div>
        {group.method === 'TIERS' && (
          <TiersEditor
            field={field}
            tiers={group.tiers ?? []}
            onChange={(tiers) => onChange({ ...group, tiers })}
          />
        )}

        {group.method === 'LINEAR' && isNumberField && (
          <LinearEditor
            field={field}
            linear={
              group.linear ?? {
                threshold: 0,
                baseScore: 1,
                unitSize: 1,
                pointsPerUnit: 1,
              }
            }
            onChange={(linear) => onChange({ ...group, linear })}
          />
        )}

        {group.method === 'MATRIX' && (
          <MatrixEditor
            primaryField={field}
            secondaryFieldKey={group.secondaryFieldKey ?? null}
            availableSecondaryFields={availableSecondaryFields}
            matrix={group.matrix ?? []}
            onChange={(secondaryFieldKey, matrix) =>
              onChange({ ...group, secondaryFieldKey, matrix })
            }
          />
        )}
      </div>

      <div className="flex justify-end border-t border-slate-200/60 pt-3">
        <Button
          type="button"
          size="sm"
          onClick={handleSaveRule}
          className="bg-accent hover:bg-accent-strong h-8 gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs transition active:scale-98"
        >
          <Check className="size-3.5" />
          <span>Lưu</span>
        </Button>
      </div>
    </div>
  );
}

function formatTierDescription(tier: TierRule, fieldLabel: string): string {
  const mode = detectTierMode(tier);
  const minVal = tier.min !== undefined && Number.isFinite(tier.min) ? tier.min : '...';
  const maxVal = tier.max !== undefined && Number.isFinite(tier.max) ? tier.max : '...';

  switch (mode) {
    case 'gte':
      return `Đạt từ ${minVal} ${fieldLabel} trở lên`;
    case 'gt':
      return `Đạt lớn hơn ${minVal} ${fieldLabel}`;
    case 'range':
      return `Từ ${minVal} đến dưới ${maxVal} ${fieldLabel}`;
    case 'range_inc':
      return `Từ ${minVal} đến ${maxVal} ${fieldLabel} (lấy cả ${maxVal})`;
    case 'lt':
      return `Dưới ${maxVal} ${fieldLabel}`;
    case 'lte':
      return `Tối đa ${maxVal} ${fieldLabel} trở xuống`;
    case 'all':
      return `Mọi mức ${fieldLabel} (không giới hạn)`;
  }
}

type TierMode = 'gte' | 'range' | 'range_inc' | 'lt' | 'lte' | 'gt' | 'all';

function detectTierMode(tier: TierRule): TierMode {
  if (tier.mode) {
    return tier.mode;
  }
  const hasMin = tier.min !== undefined && Number.isFinite(tier.min);
  const hasMax = tier.max !== undefined && Number.isFinite(tier.max);

  if (hasMin && hasMax) {
    return tier.maxInclusive ? 'range_inc' : 'range';
  }
  if (hasMin && !hasMax) {
    return tier.minInclusive === false ? 'gt' : 'gte';
  }
  if (!hasMin && hasMax) {
    return tier.maxInclusive ? 'lte' : 'lt';
  }
  return 'gte';
}

// -----------------------------------------------------------------------------
// 1. TIERS EDITOR
// -----------------------------------------------------------------------------
function TiersEditor({
  field,
  onChange,
  tiers,
}: {
  field: AchievementAttributeField;
  onChange: (tiers: TierRule[]) => void;
  tiers: TierRule[];
}) {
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

// -----------------------------------------------------------------------------
// 2. LINEAR EDITOR
// -----------------------------------------------------------------------------
function LinearEditor({
  field,
  linear,
  onChange,
}: {
  field: AchievementAttributeField;
  linear: LinearRule;
  onChange: (linear: LinearRule) => void;
}) {
  const threshold = linear.threshold;
  const baseScore = linear.baseScore;
  const unitSize = linear.unitSize;
  const pointsPerUnit = linear.pointsPerUnit;
  const rawCap =
    linear.cap !== undefined && linear.cap !== null && String(linear.cap).trim() !== ''
      ? Number(linear.cap)
      : undefined;
  const hasCap = rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0;

  const previewDescription = useMemo(() => {
    const safeThreshold = threshold !== undefined && Number.isFinite(threshold) ? threshold : 0;
    const safeBase = baseScore !== undefined && Number.isFinite(baseScore) ? baseScore : 0;
    const safeUnit =
      unitSize !== undefined && Number.isFinite(unitSize) && unitSize > 0 ? unitSize : 1;
    const safePoints =
      pointsPerUnit !== undefined && Number.isFinite(pointsPerUnit) ? pointsPerUnit : 0;

    const actionText =
      safePoints > 0
        ? `cộng thêm ${safePoints} điểm`
        : safePoints < 0
          ? `trừ đi ${Math.abs(safePoints)} điểm`
          : 'không đổi điểm';

    let desc = `Khi "${field.label}" đạt từ ${safeThreshold} trở lên: tính ${safeBase} điểm khởi điểm; sau đó cứ mỗi ${safeUnit} đơn vị tăng thêm sẽ ${actionText}.`;

    if (hasCap && rawCap !== undefined) {
      desc += ` Tối đa không quá ${rawCap} điểm.`;
    }

    return desc;
  }, [threshold, field.label, baseScore, unitSize, pointsPerUnit, hasCap, rawCap]);

  return (
    <div className="space-y-3.5">
      {/* 4-column parameter grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div>
          <span className="mb-1 block text-[11px] font-medium text-slate-500">
            Mốc bắt đầu tính (≥)
          </span>
          <NumberInput
            className={fieldClass}
            value={threshold}
            onChange={(v) =>
              onChange({
                ...linear,
                threshold: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="0"
          />
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-slate-500">Điểm khởi điểm</span>
          <NumberInput
            className={fieldClass}
            value={baseScore}
            onChange={(v) =>
              onChange({
                ...linear,
                baseScore: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="0"
          />
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-slate-500">
            Bước tăng giá trị (+)
          </span>
          <NumberInput
            className={fieldClass}
            value={unitSize}
            onChange={(v) =>
              onChange({
                ...linear,
                unitSize: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="1"
          />
        </div>

        <div>
          <span className="mb-1 block text-[11px] font-medium text-slate-500">
            Điểm thay đổi mỗi bước (đ)
          </span>
          <NumberInput
            className={fieldClass}
            value={pointsPerUnit}
            onChange={(v) =>
              onChange({
                ...linear,
                pointsPerUnit: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="1"
          />
        </div>
      </div>

      {/* Optional Cap Setting */}
      <div className="space-y-2 border-t border-slate-200/60 pt-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none hover:text-slate-900">
          <input
            type="checkbox"
            checked={hasCap}
            onChange={(e) => {
              if (e.target.checked) {
                onChange({
                  ...linear,
                  cap:
                    rawCap !== undefined && rawCap >= (baseScore || 0) ? rawCap : baseScore || 10,
                });
              } else {
                onChange({
                  ...linear,
                  cap: undefined,
                });
              }
            }}
            className="accent-accent size-3.5 rounded"
          />
          <span>Thiết lập điểm tối đa</span>
        </label>

        {hasCap && (
          <div className="max-w-xs pl-5">
            <span className="mb-1 block text-[11px] font-medium text-slate-500">
              Mức điểm tối đa
            </span>
            <NumberInput
              className={fieldClass}
              value={linear.cap}
              onChange={(v) =>
                onChange({
                  ...linear,
                  cap: Number.isNaN(v) ? undefined : v,
                })
              }
              placeholder="Ví dụ: 10"
            />
          </div>
        )}
      </div>

      {/* Visual formula preview */}
      <div className="rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs text-slate-700">
        <div className="flex items-start gap-2">
          <span className="font-mono text-[11px] leading-relaxed text-slate-700">
            {previewDescription}
          </span>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// 3. MATRIX EDITOR
// -----------------------------------------------------------------------------
function MatrixEditor({
  availableSecondaryFields,
  matrix,
  onChange,
  primaryField,
  secondaryFieldKey,
}: {
  availableSecondaryFields: AchievementAttributeField[];
  matrix: MatrixCell[];
  onChange: (secondaryFieldKey: string | null, matrix: MatrixCell[]) => void;
  primaryField: AchievementAttributeField;
  secondaryFieldKey: string | null;
}) {
  const secondaryField = useMemo(
    () => availableSecondaryFields.find((f) => f.key === secondaryFieldKey),
    [availableSecondaryFields, secondaryFieldKey],
  );
  const numericField = [primaryField, secondaryField].find((field) => field?.type === 'number');
  const optionField = [primaryField, secondaryField].find((field) => field?.type === 'select');
  const numericAxis = primaryField.type === 'number' ? 'row' : 'column';
  const optionAxis = numericAxis === 'row' ? 'column' : 'row';

  // Generate rows from primary field
  const rows: MatrixAxis[] = useMemo(() => {
    if (primaryField.type === 'select') {
      return (primaryField.options ?? []).map((opt) => ({ optionValue: opt }));
    }
    // If number, extract unique ranges from matrix or default range
    return [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false }];
  }, [primaryField]);

  // Generate cols from secondary field
  const cols: MatrixAxis[] = useMemo(() => {
    if (!secondaryField) {
      return [];
    }
    if (secondaryField.type === 'select') {
      return (secondaryField.options ?? []).map((opt) => ({ optionValue: opt }));
    }
    return [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false }];
  }, [secondaryField]);

  // Map of cells: key = `${rowKey}__${colKey}`
  const cellMap = useMemo(() => {
    const map = new Map<string, number>();
    matrix.forEach((c) => {
      const rk = c.row.optionValue ?? `${c.row.min}_${c.row.max}`;
      const ck = c.column.optionValue ?? `${c.column.min}_${c.column.max}`;
      map.set(`${rk}__${ck}`, c.score);
    });
    return map;
  }, [matrix]);

  const updateCell = (row: MatrixAxis, column: MatrixAxis, score: number) => {
    const rk = row.optionValue ?? `${row.min}_${row.max}`;
    const ck = column.optionValue ?? `${column.min}_${column.max}`;
    const nextMatrix = matrix.filter((c) => {
      const crk = c.row.optionValue ?? `${c.row.min}_${c.row.max}`;
      const cck = c.column.optionValue ?? `${c.column.min}_${c.column.max}`;
      return !(crk === rk && cck === ck);
    });
    nextMatrix.push({ row, column, score });
    onChange(secondaryFieldKey, nextMatrix);
  };

  const axisLabel = (axis: MatrixAxis): string => {
    if (axis.optionValue !== undefined) {
      return axis.optionValue;
    }
    const hasMin = axis.min !== undefined && Number.isFinite(axis.min);
    const hasMax = axis.max !== undefined && Number.isFinite(axis.max);
    if (hasMin && hasMax) {
      return `${axis.minInclusive !== false ? '≥' : '>'}${axis.min} đến ${axis.maxInclusive ? '≤' : '<'}${axis.max}`;
    }
    if (hasMin && !hasMax) {
      return axis.minInclusive === false ? `> ${axis.min}` : `≥ ${axis.min}`;
    }
    if (!hasMin && hasMax) {
      return axis.maxInclusive ? `≤ ${axis.max}` : `< ${axis.max}`;
    }
    return 'Tất cả';
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-slate-600">Trường kết hợp (cột):</span>
        <select
          value={secondaryFieldKey ?? ''}
          onChange={(e) => onChange(e.target.value || null, matrix)}
          className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-800"
        >
          <option value="">-- Chọn trường thứ 2 --</option>
          {availableSecondaryFields.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {!secondaryField && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
          <AlertCircle className="size-4 shrink-0" />
          <span>Vui lòng chọn trường thứ hai để cấu hình bảng ma trận điểm.</span>
        </div>
      )}

      {secondaryField && cols.length === 0 && (
        <p className="text-xs text-amber-700 italic">
          Trường thứ hai chưa có danh sách phương án (options) hoặc khoảng số.
        </p>
      )}

      {numericField && optionField && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="p-3">
                  {optionField.label}
                </th>
                <th scope="col" className="p-3">
                  Khoảng {numericField.label} và điểm cộng
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(optionField.options ?? []).map((option) => (
                <tr key={option}>
                  <th scope="row" className="p-3 align-top font-semibold">
                    {option}
                  </th>
                  <td className="min-w-96 p-3">
                    <fieldset aria-label={`Khoảng điểm ${option}`}>
                      <TiersEditor
                        field={numericField}
                        tiers={matrix
                          .filter((cell) => cell[optionAxis].optionValue === option)
                          .map((cell) => ({
                            ...cell[numericAxis],
                            maxInclusive: cell[numericAxis].maxInclusive !== false,
                            mode:
                              !Number.isFinite(cell[numericAxis].min) &&
                              !Number.isFinite(cell[numericAxis].max)
                                ? 'all'
                                : undefined,
                            score: cell.score,
                          }))}
                        onChange={(tiers) => {
                          const cells = tiers.map(
                            ({ min, max, minInclusive, maxInclusive, score }) => {
                              const range = { min, max, minInclusive, maxInclusive };
                              return {
                                row: numericAxis === 'row' ? range : { optionValue: option },
                                column: numericAxis === 'column' ? range : { optionValue: option },
                                score,
                              };
                            },
                          );
                          onChange(secondaryFieldKey, [
                            ...matrix.filter((cell) => cell[optionAxis].optionValue !== option),
                            ...cells,
                          ]);
                        }}
                      />
                    </fieldset>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {secondaryField && cols.length > 0 && !(numericField && optionField) && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="sticky left-0 border-r border-b border-slate-200 bg-slate-50 p-2 font-semibold">
                  {primaryField.label} \ {secondaryField.label}
                </th>
                {cols.map((col, cIdx) => (
                  <th
                    key={cIdx}
                    className="border-b border-slate-200 p-2 text-center font-semibold whitespace-nowrap"
                  >
                    {axisLabel(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="bg-surface">
                  <td className="sticky left-0 border-r border-b border-slate-200 bg-white p-2 font-medium whitespace-nowrap">
                    {axisLabel(row)}
                  </td>
                  {cols.map((col, cIdx) => {
                    const rk = row.optionValue ?? `${row.min}_${row.max}`;
                    const ck = col.optionValue ?? `${col.min}_${col.max}`;
                    const score = cellMap.get(`${rk}__${ck}`) ?? 0;
                    return (
                      <td key={cIdx} className="border-b border-slate-200 p-1.5 text-center">
                        <NumberInput
                          className="mx-auto h-7.5 w-16 rounded border border-slate-200 bg-white text-center font-mono text-xs font-medium text-slate-900 outline-none focus:border-slate-800"
                          value={score}
                          onChange={(val) =>
                            updateCell(
                              row,
                              col,
                              Number.isNaN(val) ? (undefined as unknown as number) : val,
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
