import {
  AlertCircle,
  Check,
  ChevronUp,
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
import { notification } from '@/lib/notification';

const fieldClass =
  'h-9 w-full rounded-md border border-line-strong bg-white px-2.5 text-xs text-fg outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20';

const METHOD_GUIDES: Record<
  ScoringMethod,
  {
    title: string;
    description: string;
    suggestion: string;
  }
> = {
  TIERS: {
    title: 'Phân bậc / Bậc thang',
    description:
      'Chia giá trị thành các khoảng số [Từ - Đến] hoặc gán mức điểm cố định cho từng phương án lựa chọn.',
    suggestion:
      'Xếp loại (Xuất sắc / Giỏi), cấp giải thưởng (Nhất / Nhì / Ba), khoảng điểm TOEIC / IELTS, điểm rèn luyện.',
  },
  LINEAR: {
    title: 'Tuyến tính',
    description:
      'Điểm cơ bản tại mốc đầu, sau đó mỗi bước tăng giá trị sẽ tự động cộng thêm điểm (có thể thêm điểm thưởng khi vượt mốc).',
    suggestion:
      'Điểm GPA (ví dụ: từ 3.2, mỗi 0.1 cộng +0.25đ), số tín chỉ tích lũy, số giờ nghiên cứu / tập huấn.',
  },
  MATRIX: {
    title: 'Ma trận 2 chiều',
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
        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
          active
            ? 'bg-slate-900 text-white shadow-2xs'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {label}
      </button>

      {hovered && (
        <div className="animate-in fade-in zoom-in-95 border-line-strong text-fg pointer-events-none absolute top-full left-1/2 z-50 mt-2 w-72 -translate-x-1/2 rounded-xl border bg-white p-3 text-xs shadow-xl duration-150 sm:w-80">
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
}: {
  allFields: AchievementAttributeField[];
  field: AchievementAttributeField;
  group: ScoringGroup;
  onChange: (group: ScoringGroup) => void;
  onRemove?: () => void;
  onDone?: () => void;
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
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
      let text = `Từ ${threshold ?? 0} ${field.label} được ${baseScore ?? 0}đ; mỗi +${unitSize ?? 1} được +${pointsPerUnit ?? 0}đ.`;
      if (bonusThreshold !== undefined && bonusScore !== undefined) {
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
      return `${tiers.length} khoảng điểm bậc thang`;
    }
    if (group.method === 'MATRIX') {
      const secField = availableSecondaryFields.find((f) => f.key === group.secondaryFieldKey);
      return `Kết hợp với "${secField?.label ?? group.secondaryFieldKey ?? 'chưa chọn'}": ${(group.matrix ?? []).length} ô ma trận điểm`;
    }
    return 'Chưa cấu hình chi tiết';
  }, [group, field.label, field.type, availableSecondaryFields]);

  const handleSaveRule = () => {
    if (group.method === 'LINEAR' && group.linear) {
      if (!group.linear.unitSize || group.linear.unitSize <= 0) {
        notification.error('Quy tắc tuyến tính: bước tăng (unitSize) phải lớn hơn 0.');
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
        notification.error('Quy tắc tuyến tính: điểm trần phải lớn hơn hoặc bằng điểm cơ bản.');
        return;
      }
      if (
        group.linear.bonusThreshold !== undefined &&
        (group.linear.bonusScore === undefined || Number.isNaN(group.linear.bonusScore))
      ) {
        notification.error('Quy tắc tuyến tính: vui lòng nhập số điểm cộng thêm.');
        return;
      }
    }
    if (group.method === 'MATRIX') {
      if (!group.secondaryFieldKey) {
        notification.error('Quy tắc ma trận: vui lòng chọn trường thứ hai.');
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
          ? (field.options ?? []).map((opt) => ({ optionValue: opt, score: 1 }))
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
          ? (field.options ?? []).map((opt) => ({ optionValue: opt, score: 1 }))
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
                {group.method === 'TIERS' && 'Bậc thang'}
                {group.method === 'LINEAR' && 'Tuyến tính'}
                {group.method === 'MATRIX' && 'Ma trận 2 chiều'}
              </span>
              <span className="text-[11px] text-slate-400">· {field.label}</span>
              {group.disqualifyIfUnmatched && (
                <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                  Loại nếu không khớp
                </span>
              )}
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
    <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-xs transition">
      {/* Header: Title, Method selector, Reset button, Collapse button, Remove button */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">Quy tắc chấm điểm</span>
          <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
            {field.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Method Pill Selector with per-option tooltips */}
          <div
            role="radiogroup"
            aria-label="Phương thức chấm điểm"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-medium"
          >
            <MethodPillOption
              active={group.method === 'TIERS'}
              label="Bậc thang"
              method="TIERS"
              onClick={() => handleMethodChange('TIERS')}
            />
            {isNumberField && (
              <MethodPillOption
                active={group.method === 'LINEAR'}
                label="Tuyến tính"
                method="LINEAR"
                onClick={() => handleMethodChange('LINEAR')}
              />
            )}
            <MethodPillOption
              active={group.method === 'MATRIX'}
              label="Ma trận 2 chiều"
              method="MATRIX"
              onClick={() => handleMethodChange('MATRIX')}
            />
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              title="Đặt lại quy tắc về mặc định"
              className="h-7 gap-1 px-2 text-[11px] text-slate-500 hover:bg-white hover:text-slate-900"
            >
              <RotateCcw aria-hidden="true" className="size-3 text-slate-400" />
              <span>Đặt lại</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsCollapsed(true)}
              title="Thu gọn quy tắc"
              className="h-7 gap-1 px-2 text-[11px] text-slate-500 hover:bg-white hover:text-slate-900"
            >
              <ChevronUp aria-hidden="true" className="size-3.5 text-slate-400" />
              <span>Thu gọn</span>
            </Button>

            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label="Xoá quy tắc chấm điểm này"
                className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Disqualify if unmatched checkbox */}
      <div className="mt-3 flex items-center gap-2">
        <label className="text-fg-muted flex cursor-pointer items-center gap-2 font-medium">
          <input
            type="checkbox"
            checked={Boolean(group.disqualifyIfUnmatched)}
            onChange={(e) => onChange({ ...group, disqualifyIfUnmatched: e.target.checked })}
            className="border-line-strong text-accent focus:ring-accent/20 size-4 rounded focus:ring-2"
          />
          <span>Loại hồ sơ nếu không khớp mức nào</span>
        </label>
      </div>

      {/* Body per method */}
      <div className="mt-3">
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

      {/* Footer: Save rule action */}
      <div className="border-line mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <span className="text-fg-subtle text-[11px]">
          Quy tắc sẽ được tính toán trực tiếp vào bảng xem trước và tổng điểm.
        </span>
        <Button
          type="button"
          size="sm"
          onClick={handleSaveRule}
          className="bg-accent hover:bg-accent-strong h-8 gap-1.5 px-3.5 text-xs font-semibold text-white"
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

    // Ensure all options are present in tiers
    const currentMap = new Map<string, number>();
    tiers.forEach((t) => {
      if (t.optionValue !== undefined) {
        currentMap.set(t.optionValue, t.score);
      }
    });

    const updateOptionScore = (opt: string, score: number) => {
      const nextTiers = options.map((optionValue) => ({
        optionValue,
        score: optionValue === opt ? score : (currentMap.get(optionValue) ?? 0),
      }));
      onChange(nextTiers);
    };

    if (options.length === 0) {
      return (
        <p className="py-2 text-amber-700 italic">
          Trường lựa chọn này chưa có danh sách phương án (options). Vui lòng cấu hình các phương án
          của trường trước.
        </p>
      );
    }

    return (
      <div className="space-y-2">
        <p className="text-fg-subtle text-[11px]">
          Điểm quy đổi cho từng lựa chọn (cho phép điểm âm):
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {options.map((opt) => {
            const currentScore = currentMap.get(opt) ?? 0;
            return (
              <div
                key={opt}
                className="border-line flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 shadow-2xs"
              >
                <span className="text-fg truncate text-xs font-medium" title={opt}>
                  {opt}
                </span>
                <div className="flex w-20 shrink-0 items-center gap-1 sm:w-24">
                  <NumberInput
                    className="border-line-strong text-fg focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white px-2 text-xs transition outline-none focus:ring-2"
                    value={currentScore}
                    onChange={(val) =>
                      updateOptionScore(
                        opt,
                        Number.isNaN(val) ? (undefined as unknown as number) : val,
                      )
                    }
                    placeholder="0"
                  />
                  <span className="text-fg-subtle text-xs font-semibold">đ</span>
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
        <p className="text-fg-subtle text-[11px]">
          Thiết lập các mức điểm cho từng điều kiện đạt được (điểm có thể âm):
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addRangeTier}
          className="text-accent hover:bg-accent-soft h-7 gap-1 px-2 text-[11px]"
        >
          <Plus aria-hidden="true" className="size-3" /> Thêm mức
        </Button>
      </div>

      {tiers.length === 0 ? (
        <div className="border-line-strong rounded-lg border border-dashed p-4 text-center text-slate-500">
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
                className="border-line hover:border-line-strong space-y-2 rounded-xl border bg-white p-3 shadow-2xs transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Left: Badge + Condition controls */}
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                    {/* Badge Index */}
                    <span className="bg-accent-soft text-accent flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-bold">
                      {idx + 1}
                    </span>

                    {/* Mode dropdown */}
                    <select
                      value={mode}
                      onChange={(e) => handleModeChange(idx, e.target.value as TierMode)}
                      className="border-line-strong bg-bg text-accent focus:border-accent h-8 shrink-0 cursor-pointer rounded-lg border px-2 text-xs font-semibold transition outline-none hover:bg-slate-100 focus:bg-white"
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
                      <div className="text-fg-muted flex items-center gap-1 text-xs">
                        <span className="text-fg-subtle font-medium">Mốc:</span>
                        <div className="w-16 sm:w-20">
                          <NumberInput
                            className="border-line-strong text-fg focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white px-2 text-xs transition outline-none focus:ring-2"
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
                      <div className="text-fg-muted flex items-center gap-1 text-xs">
                        <span className="text-fg-subtle font-medium">Từ:</span>
                        <div className="w-14 sm:w-16">
                          <NumberInput
                            className="border-line-strong text-fg focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white px-2 text-xs transition outline-none focus:ring-2"
                            value={tier.min}
                            onChange={(v) =>
                              updateTier(idx, { mode, min: Number.isNaN(v) ? undefined : v })
                            }
                            placeholder="0"
                          />
                        </div>
                        <span className="text-fg-subtle font-medium">
                          {mode === 'range' ? 'đến dưới:' : 'đến:'}
                        </span>
                        <div className="w-14 sm:w-16">
                          <NumberInput
                            className="border-line-strong text-fg focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white px-2 text-xs transition outline-none focus:ring-2"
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
                      <div className="text-fg-muted flex items-center gap-1 text-xs">
                        <span className="text-fg-subtle font-medium">Mốc:</span>
                        <div className="w-16 sm:w-20">
                          <NumberInput
                            className="border-line-strong text-fg focus:border-accent focus:ring-accent/20 h-8 w-full rounded-md border bg-white px-2 text-xs transition outline-none focus:ring-2"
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
                      <span className="text-fg-subtle text-xs italic">
                        Áp dụng cho mọi giá trị {field.label}
                      </span>
                    )}
                  </div>

                  {/* Right: Score + Delete */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="border-line-strong bg-bg focus-within:border-accent focus-within:ring-accent/20 flex items-center gap-1 rounded-lg border px-2 py-0.5 transition focus-within:bg-white focus-within:ring-2">
                      <span className="text-fg-muted text-[11px] font-semibold">Điểm:</span>
                      <div className="flex w-14 items-center gap-0.5 sm:w-16">
                        <NumberInput
                          className="text-accent h-7 w-full border-0 bg-transparent px-1 text-center text-xs font-bold shadow-none outline-none focus:ring-0"
                          value={tier.score}
                          onChange={(v) =>
                            updateTier(idx, {
                              mode,
                              score: Number.isNaN(v) ? (undefined as unknown as number) : v,
                            })
                          }
                          placeholder="0"
                        />
                        <span className="text-accent text-xs font-bold">đ</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeTier(idx)}
                      aria-label={`Xoá mức ${idx + 1}`}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </div>

                {/* Natural Vietnamese explanation banner */}
                <div className="border-accent-line/70 bg-accent-soft/80 text-accent flex flex-wrap items-center justify-between gap-1.5 rounded-lg border px-3 py-1.5 text-xs">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="shrink-0 font-semibold">👉 Diễn giải:</span>
                    <span className="text-fg truncate font-medium sm:whitespace-normal">
                      {desc}
                    </span>
                  </div>
                  <span className="text-accent shrink-0 font-bold">&rarr; {scoreDisplay} điểm</span>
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
  const hasBonus = linear.bonusThreshold !== undefined || linear.bonusScore !== undefined;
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

    let desc = `Từ ${safeThreshold} ${field.label} được ${safeBase} điểm; mỗi ${safeUnit} tăng thêm +${safePoints} điểm.`;

    if (
      linear.bonusThreshold !== undefined &&
      Number.isFinite(linear.bonusThreshold) &&
      linear.bonusScore !== undefined &&
      Number.isFinite(linear.bonusScore)
    ) {
      desc += ` Đạt từ ${linear.bonusThreshold} ${field.label} trở lên được cộng thêm +${linear.bonusScore} điểm thưởng.`;
    }

    if (hasCap && rawCap !== undefined) {
      desc += ` (Tối đa ${rawCap} điểm)`;
    }

    return desc;
  }, [
    threshold,
    field.label,
    baseScore,
    unitSize,
    pointsPerUnit,
    linear.bonusThreshold,
    linear.bonusScore,
    hasCap,
    rawCap,
  ]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <span className="text-fg-muted mb-1 block text-[11px] font-medium">Mốc bắt đầu</span>
          <NumberInput
            className={fieldClass}
            value={threshold}
            onChange={(v) =>
              onChange({
                ...linear,
                threshold: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="Ví dụ: 3.2"
          />
        </div>

        <div>
          <span className="text-fg-muted mb-1 block text-[11px] font-medium">Điểm tại mốc</span>
          <NumberInput
            className={fieldClass}
            value={baseScore}
            onChange={(v) =>
              onChange({
                ...linear,
                baseScore: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="Ví dụ: 1.0"
          />
        </div>

        <div>
          <span className="text-fg-muted mb-1 block text-[11px] font-medium">Mỗi bước tăng</span>
          <NumberInput
            className={fieldClass}
            value={unitSize}
            onChange={(v) =>
              onChange({
                ...linear,
                unitSize: Number.isNaN(v) ? (undefined as unknown as number) : v,
              })
            }
            placeholder="Ví dụ: 0.1"
          />
        </div>

        <div>
          <span className="text-fg-muted mb-1 block text-[11px] font-medium">
            Điểm mỗi bước tăng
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
            placeholder="Ví dụ: 0.25"
          />
        </div>
      </div>

      {/* Optional bonus points section */}
      <div className="border-line space-y-2.5 rounded-lg border bg-white p-3">
        <label className="text-accent flex cursor-pointer items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={hasBonus}
            onChange={(e) => {
              if (e.target.checked) {
                onChange({
                  ...linear,
                  bonusThreshold: linear.bonusThreshold ?? (threshold || 0),
                  bonusScore: linear.bonusScore ?? 1,
                });
              } else {
                onChange({
                  ...linear,
                  bonusThreshold: undefined,
                  bonusScore: undefined,
                });
              }
            }}
            className="border-line-strong text-accent focus:ring-accent/20 size-4 rounded focus:ring-2"
          />
          <span>Thiết lập điểm cộng thêm khi vượt mốc đặc biệt (Tùy chọn)</span>
        </label>

        {hasBonus && (
          <div className="grid gap-3 pt-1 sm:grid-cols-2">
            <div>
              <span className="text-fg-muted mb-1 block text-[11px] font-medium">
                Mức đạt điểm cộng thêm
              </span>
              <NumberInput
                className={fieldClass}
                value={linear.bonusThreshold}
                onChange={(v) =>
                  onChange({
                    ...linear,
                    bonusThreshold: Number.isNaN(v) ? undefined : v,
                  })
                }
                placeholder="Ví dụ: 3.6"
              />
              <span className="text-fg-subtle mt-0.5 block text-[10px]">
                Khi {field.label} đạt từ mốc này trở lên
              </span>
            </div>

            <div>
              <span className="text-fg-muted mb-1 block text-[11px] font-medium">
                Điểm cộng thêm (+ điểm)
              </span>
              <NumberInput
                className={fieldClass}
                value={linear.bonusScore}
                onChange={(v) =>
                  onChange({
                    ...linear,
                    bonusScore: Number.isNaN(v) ? undefined : v,
                  })
                }
                placeholder="Ví dụ: 2.0"
              />
              <span className="text-fg-subtle mt-0.5 block text-[10px]">
                Số điểm thưởng cộng trực tiếp nếu đạt mốc trên
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Optional cap section */}
      <div className="border-line space-y-2.5 rounded-lg border bg-white p-3">
        <label className="text-accent flex cursor-pointer items-center gap-2 text-xs font-semibold">
          <input
            type="checkbox"
            checked={hasCap}
            onChange={(e) => {
              if (e.target.checked) {
                onChange({
                  ...linear,
                  cap: rawCap !== undefined && rawCap >= (baseScore || 0) ? rawCap : baseScore || 1,
                });
              } else {
                onChange({
                  ...linear,
                  cap: undefined,
                });
              }
            }}
            className="border-line-strong text-accent focus:ring-accent/20 size-4 rounded focus:ring-2"
          />
          <span>Thiết lập điểm trần cho quy tắc này (Tùy chọn)</span>
        </label>

        {hasCap && (
          <div className="pt-1">
            <span className="text-fg-muted mb-1 block text-[11px] font-medium">
              Điểm trần tối đa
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
              placeholder="Ví dụ: 100"
            />
            <span className="text-fg-subtle mt-0.5 block text-[10px]">
              Điểm quy tắc tuyến tính này sẽ không vượt quá mức trần này (phải &ge; điểm cơ bản).
            </span>
          </div>
        )}
      </div>

      <div className="border-accent-line bg-accent-soft text-accent rounded-lg border p-2.5 text-[11px]">
        <strong>Mô tả trực quan:</strong> {previewDescription}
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
        <span className="text-fg-muted font-medium">Trường kết hợp (cột):</span>
        <select
          value={secondaryFieldKey ?? ''}
          onChange={(e) => onChange(e.target.value || null, matrix)}
          className="border-line-strong text-fg h-8 rounded-lg border bg-white px-2 text-xs font-medium outline-none"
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
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
          <AlertCircle className="size-4 shrink-0" />
          <span>Vui lòng chọn trường thứ hai để cấu hình bảng ma trận điểm.</span>
        </div>
      )}

      {secondaryField && cols.length === 0 && (
        <p className="text-amber-700 italic">
          Trường thứ hai chưa có danh sách phương án (options) hoặc khoảng số.
        </p>
      )}

      {secondaryField && cols.length > 0 && (
        <div className="border-line overflow-x-auto rounded-lg border bg-white shadow-2xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-bg text-fg-muted">
              <tr>
                <th className="border-line bg-bg sticky left-0 border-r border-b p-2 font-semibold">
                  {primaryField.label} \ {secondaryField.label}
                </th>
                {cols.map((col, cIdx) => (
                  <th
                    key={cIdx}
                    className="border-line border-b p-2 text-center font-semibold whitespace-nowrap"
                  >
                    {axisLabel(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-bg">
                  <td className="border-line sticky left-0 border-r border-b bg-white p-2 font-medium whitespace-nowrap">
                    {axisLabel(row)}
                  </td>
                  {cols.map((col, cIdx) => {
                    const rk = row.optionValue ?? `${row.min}_${row.max}`;
                    const ck = col.optionValue ?? `${col.min}_${col.max}`;
                    const score = cellMap.get(`${rk}__${ck}`) ?? 0;
                    return (
                      <td key={cIdx} className="border-line border-b p-1.5 text-center">
                        <NumberInput
                          className="mx-auto h-8 w-20 text-center font-medium"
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
