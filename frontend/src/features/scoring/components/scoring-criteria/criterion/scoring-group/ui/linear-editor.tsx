'use client';

import { useMemo } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import type { LinearRule } from '@/features/scoring/types/scoring.types';

import { scoringGroupFieldClass } from '../lib/scoring-group-lib';

interface LinearEditorProps {
  field: AchievementAttributeField;
  linear: LinearRule;
  onChange: (linear: LinearRule) => void;
}

export function LinearEditor({ field, linear, onChange }: LinearEditorProps) {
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
            className={scoringGroupFieldClass}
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
            className={scoringGroupFieldClass}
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
            className={scoringGroupFieldClass}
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
            className={scoringGroupFieldClass}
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
              className={scoringGroupFieldClass}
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
