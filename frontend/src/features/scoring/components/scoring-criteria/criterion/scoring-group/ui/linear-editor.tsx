'use client';

import { ArrowRight } from 'lucide-react';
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

function formatNum(value: number): string {
  return String(Math.round(value * 10_000) / 10_000);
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

  const { previewDescription, sampleCases } = useMemo(() => {
    const safeThreshold = threshold !== undefined && Number.isFinite(threshold) ? threshold : 0;
    const safeBase = baseScore !== undefined && Number.isFinite(baseScore) ? baseScore : 0;
    const safeUnit =
      unitSize !== undefined && Number.isFinite(unitSize) && unitSize > 0 ? unitSize : 1;
    const safePoints =
      pointsPerUnit !== undefined && Number.isFinite(pointsPerUnit) ? pointsPerUnit : 0;

    const actionText =
      safePoints > 0
        ? `cộng thêm ${formatNum(safePoints)} điểm`
        : safePoints < 0
          ? `trừ ${formatNum(Math.abs(safePoints))} điểm`
          : 'giữ nguyên số điểm';

    const label = field.label.trim() || 'quy tắc này';
    let desc = `Đạt từ ${formatNum(safeThreshold)} trở lên nhận ${formatNum(safeBase)} điểm; sau đó cứ tăng thêm ${formatNum(safeUnit)} sẽ ${actionText}.`;
    if (safeThreshold > 0) {
      desc = `Nếu "${label}" dưới ${formatNum(safeThreshold)} thì 0 điểm. ${desc}`;
    } else {
      desc = `Với "${label}": ${desc}`;
    }
    if (hasCap && rawCap !== undefined) {
      desc += ` Tổng điểm tối đa không vượt quá ${formatNum(rawCap)} điểm.`;
    }

    const stepIndices = safePoints === 0 ? [0] : [0, 1, 2];
    const samples = stepIndices.map((step) => {
      const inputVal = safeThreshold + step * safeUnit;
      const computed = safeBase + step * safePoints;
      const capped = hasCap && rawCap !== undefined ? Math.min(computed, rawCap) : computed;
      return {
        input: formatNum(inputVal),
        score: formatNum(capped),
      };
    });

    return { previewDescription: desc, sampleCases: samples };
  }, [threshold, field.label, baseScore, unitSize, pointsPerUnit, hasCap, rawCap]);

  return (
    <div className="space-y-3.5">
      {/* 4-column parameter grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div>
          <span className="text-fg-muted mb-1 block text-xs font-medium">Bắt đầu tính từ (≥)</span>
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
          <span className="text-fg-muted mb-1 block text-xs font-medium">Điểm tại mốc đầu</span>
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
          <span className="text-fg-muted mb-1 block text-xs font-medium">Mỗi khi tăng thêm</span>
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
          <span className="text-fg-muted mb-1 block text-xs font-medium">Cộng / trừ thêm (đ)</span>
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
      <div className="border-line/60 space-y-2 border-t pt-2.5">
        <label className="text-fg flex cursor-pointer items-center gap-2 text-xs font-medium select-none">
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
          <span>Giới hạn mức điểm tối đa</span>
        </label>

        {hasCap && (
          <div className="max-w-xs pl-5">
            <span className="text-fg-muted mb-1 block text-xs font-medium">Mức điểm tối đa</span>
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

      {/* Human-friendly formula preview + live sample calculations */}
      <div className="border-line/70 bg-surface space-y-2 rounded-lg border p-3 text-xs">
        <p className="text-fg-muted leading-relaxed">{previewDescription}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-fg-subtle text-xs font-medium">Tính thử:</span>
          {sampleCases.map((sample) => (
            <span
              key={sample.input}
              className="border-line/70 bg-surface-2/70 text-fg inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs tabular-nums"
            >
              <span>{sample.input}</span>
              <ArrowRight className="text-fg-subtle size-3" aria-hidden="true" />
              <strong className="text-accent font-semibold">{sample.score}đ</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
