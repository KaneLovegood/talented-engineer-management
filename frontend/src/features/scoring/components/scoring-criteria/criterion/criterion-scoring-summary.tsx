'use client';

import { Grid3X3, Layers, Sliders } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionScoringConfig, ScoringMethod } from '@/features/scoring/types/scoring.types';

const getMethodLabel = (method: ScoringMethod): string => {
  switch (method) {
    case 'TIERS':
      return 'Bậc thang';
    case 'LINEAR':
      return 'Tuyến tính';
    case 'MATRIX':
      return 'Ma trận';
  }
};

export function CriterionScoringSummary({
  inputSchema = [],
  scoring,
}: {
  inputSchema?: AchievementAttributeField[];
  scoring?: CriterionScoringConfig | null;
}) {
  const groups = scoring?.groups ?? [];

  if (groups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#c4c6d2] p-3 text-center text-xs text-[#62656f]">
        Chưa có quy tắc chấm điểm nào được thiết lập.
      </div>
    );
  }

  const getFieldLabel = (key: string) => {
    return inputSchema.find((f) => f.key === key)?.label ?? key;
  };

  return (
    <div className="space-y-2 text-xs">
      {groups.map((group, idx) => (
        <div
          key={group.id || idx}
          className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#e2e8f0]/80 pb-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[#002b6b]">
              {group.method === 'TIERS' && <Layers className="size-3.5" />}
              {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
              {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
              <span>{getFieldLabel(group.fieldKey)}</span>
              <span className="text-[11px] font-normal text-[#62656f]">
                ({getMethodLabel(group.method)})
              </span>
            </div>

            {group.disqualifyIfUnmatched && (
              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                Loại nếu không khớp
              </span>
            )}
          </div>

          <div className="mt-1.5 text-[11px] text-[#434651]">
            {group.method === 'TIERS' && (
              <div className="flex flex-wrap gap-1.5">
                {(group.tiers ?? []).map((t, tIdx) => {
                  let condition = t.optionValue ?? '';
                  if (t.optionValue === undefined) {
                    const hasMin = t.min !== undefined && Number.isFinite(t.min);
                    const hasMax = t.max !== undefined && Number.isFinite(t.max);
                    if (hasMin && hasMax) {
                      condition = `${t.minInclusive !== false ? '≥' : '>'}${t.min} đến ${t.maxInclusive ? '≤' : '<'}${t.max}`;
                    } else if (hasMin && !hasMax) {
                      condition = `${t.minInclusive !== false ? '≥' : '>'}${t.min}`;
                    } else if (!hasMin && hasMax) {
                      condition = `${t.maxInclusive ? '≤' : '<'}${t.max}`;
                    } else {
                      condition = 'Tất cả';
                    }
                  }
                  return (
                    <span
                      key={tIdx}
                      className="inline-flex items-center gap-1 rounded border border-[#e2e8f0] bg-white px-2 py-0.5"
                    >
                      <span>{condition}</span>
                      <strong className={t.score < 0 ? 'text-rose-600' : 'text-[#002b6b]'}>
                        &rarr; {t.score > 0 ? `+${t.score}` : t.score}đ
                      </strong>
                    </span>
                  );
                })}
              </div>
            )}

            {group.method === 'LINEAR' && group.linear && (
              <p>
                Từ mốc <strong>{group.linear.threshold}</strong> được{' '}
                <strong>{group.linear.baseScore}đ</strong>; mỗi +
                <strong>{group.linear.unitSize}</strong> được{' '}
                <strong>+{group.linear.pointsPerUnit}đ</strong>
                {group.linear.bonusThreshold !== undefined &&
                  group.linear.bonusScore !== undefined && (
                    <span className="font-semibold text-[#0b6b3e]">
                      {' '}
                      (đạt &ge; {group.linear.bonusThreshold} cộng thêm +{group.linear.bonusScore}đ)
                    </span>
                  )}
                {group.linear.cap !== undefined && <span> (tối đa {group.linear.cap}đ)</span>}.
              </p>
            )}

            {group.method === 'MATRIX' && (
              <p>
                Kết hợp với trường <strong>{getFieldLabel(group.secondaryFieldKey ?? '')}</strong>:
                {(group.matrix ?? []).length} mức điểm.
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
