'use client';

import { Grid3X3, Layers, Sliders } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionScoringConfig, ScoringMethod } from '@/features/scoring/types/scoring.types';

const getMethodLabel = (method: ScoringMethod): string => {
  switch (method) {
    case 'TIERS':
      return 'Phân bậc / Bậc thang';
    case 'LINEAR':
      return 'Tuyến tính';
    case 'MATRIX':
      return 'Ma trận 2 chiều';
  }
};

function formatTierCondition(t: {
  min?: number;
  max?: number;
  minInclusive?: boolean;
  maxInclusive?: boolean;
  optionValue?: string;
}): string {
  const opt = t.optionValue ? String(t.optionValue).trim() : '';
  if (opt) {
    return `Lựa chọn: ${opt}`;
  }

  const min = t.min !== undefined && t.min !== null && String(t.min) !== '' ? Number(t.min) : undefined;
  const max = t.max !== undefined && t.max !== null && String(t.max) !== '' ? Number(t.max) : undefined;
  const hasMin = min !== undefined && !isNaN(min);
  const hasMax = max !== undefined && !isNaN(max);

  if (hasMin && hasMax) {
    return `${t.minInclusive !== false ? '≥ ' : '> '}${min} đến ${t.maxInclusive ? '≤ ' : '< '}${max}`;
  }
  if (hasMin && !hasMax) {
    return `${t.minInclusive !== false ? '≥ ' : '> '}${min}`;
  }
  if (!hasMin && hasMax) {
    return `${t.maxInclusive ? '≤ ' : '< '}${max}`;
  }
  return 'Mọi giá trị khác';
}

function formatAxisLabel(axis: { min?: number; max?: number; optionValue?: string }): string {
  if (axis.optionValue) {
    return axis.optionValue;
  }
  if (axis.min !== undefined && axis.max !== undefined) {
    return `${axis.min} - ${axis.max}`;
  }
  if (axis.min !== undefined) {
    return `≥ ${axis.min}`;
  }
  if (axis.max !== undefined) {
    return `≤ ${axis.max}`;
  }
  return 'Khác';
}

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
    return inputSchema.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key;
  };

  return (
    <div className="space-y-3 text-xs">
      {groups.map((group, idx) => {
        const lin = group.linear;
        const threshold =
          lin?.threshold !== undefined && lin?.threshold !== null && String(lin.threshold) !== ''
            ? Number(lin.threshold)
            : 0;
        const baseScore =
          lin?.baseScore !== undefined && lin?.baseScore !== null && String(lin.baseScore) !== ''
            ? Number(lin.baseScore)
            : 0;
        const unitSize =
          lin?.unitSize !== undefined && lin?.unitSize !== null && String(lin.unitSize) !== ''
            ? Number(lin.unitSize)
            : 1;
        const pointsPerUnit =
          lin?.pointsPerUnit !== undefined && lin?.pointsPerUnit !== null && String(lin.pointsPerUnit) !== ''
            ? Number(lin.pointsPerUnit)
            : 0;

        const rawBonusThreshold =
          lin?.bonusThreshold !== undefined && lin?.bonusThreshold !== null && String(lin.bonusThreshold) !== ''
            ? Number(lin.bonusThreshold)
            : undefined;
        const rawBonusScore =
          lin?.bonusScore !== undefined && lin?.bonusScore !== null && String(lin.bonusScore) !== ''
            ? Number(lin.bonusScore)
            : undefined;
        const hasBonus =
          rawBonusThreshold !== undefined &&
          rawBonusScore !== undefined &&
          !isNaN(rawBonusThreshold) &&
          !isNaN(rawBonusScore);

        const rawCap =
          lin?.cap !== undefined && lin?.cap !== null && String(lin.cap) !== '' ? Number(lin.cap) : undefined;
        const hasCap = rawCap !== undefined && !isNaN(rawCap) && rawCap > 0;

        return (
          <div
            key={group.id || idx}
            className="rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-2xs"
          >
            {/* Group Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-md bg-[#d9e2ff] text-[#002b6b]">
                  {group.method === 'TIERS' && <Layers className="size-3.5" />}
                  {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
                  {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
                </span>
                <span className="font-bold text-[#002b6b]">{getFieldLabel(group.fieldKey)}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                  {getMethodLabel(group.method)}
                </span>
              </div>

              {group.disqualifyIfUnmatched && (
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                  Không khớp điều kiện: Loại hồ sơ (0đ)
                </span>
              )}
            </div>

            {/* Group Content */}
            <div className="mt-3">
              {/* TIERS METHOD */}
              {group.method === 'TIERS' && (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {(group.tiers ?? []).map((t, tIdx) => {
                      const condition = formatTierCondition(t);
                      const score = Number(t.score) || 0;
                      return (
                        <div
                          key={tIdx}
                          className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2"
                        >
                          <span className="font-medium text-[#191c1e]">{condition}</span>
                          <span
                            className={`font-bold ${
                              score < 0 ? 'text-rose-600' : 'text-[#002b6b]'
                            }`}
                          >
                            {score > 0 ? `+${score}` : score} điểm
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LINEAR METHOD */}
              {group.method === 'LINEAR' && (
                <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                    <div className="text-[10px] font-bold text-[#62656f] uppercase">Mốc khởi điểm</div>
                    <div className="mt-1 font-semibold text-[#191c1e]">
                      Từ mốc &ge; {threshold}
                    </div>
                    <div className="text-[11px] font-bold text-[#002b6b]">+{baseScore} điểm</div>
                  </div>

                  <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                    <div className="text-[10px] font-bold text-[#62656f] uppercase">Tăng theo bước</div>
                    <div className="mt-1 font-semibold text-[#191c1e]">
                      Mỗi +{unitSize} đơn vị
                    </div>
                    <div className="text-[11px] font-bold text-[#002b6b]">+{pointsPerUnit} điểm</div>
                  </div>

                  {hasBonus && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
                      <div className="text-[10px] font-bold text-emerald-800 uppercase">Thưởng vượt ngưỡng</div>
                      <div className="mt-1 font-semibold text-emerald-950">
                        Đạt &ge; {rawBonusThreshold}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-700">+{rawBonusScore} điểm thưởng</div>
                    </div>
                  )}

                  {hasCap && (
                    <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                      <div className="text-[10px] font-bold text-[#62656f] uppercase">Điểm trần tối đa</div>
                      <div className="mt-1 font-semibold text-[#191c1e]">
                        Giới hạn trần
                      </div>
                      <div className="text-[11px] font-bold text-amber-700">{rawCap} điểm</div>
                    </div>
                  )}
                </div>
              )}

              {/* MATRIX METHOD */}
              {group.method === 'MATRIX' && (
                <div className="space-y-2">
                  <p className="text-[11px] text-[#434651]">
                    Kết hợp 2 trường: <strong>{getFieldLabel(group.fieldKey)}</strong> &times;{' '}
                    <strong>{getFieldLabel(group.secondaryFieldKey ?? '')}</strong>
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {(group.matrix ?? []).map((cell, cIdx) => {
                      const rowText = formatAxisLabel(cell.row);
                      const colText = formatAxisLabel(cell.column);
                      const score = Number(cell.score) || 0;
                      return (
                        <div
                          key={cIdx}
                          className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2"
                        >
                          <div className="flex items-center gap-1.5 text-xs text-[#191c1e]">
                            <span className="font-semibold">{rowText}</span>
                            <span className="text-slate-400">&times;</span>
                            <span className="font-semibold">{colText}</span>
                          </div>
                          <span className="font-bold text-[#002b6b]">
                            {score > 0 ? `+${score}` : score} điểm
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
