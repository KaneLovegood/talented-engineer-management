'use client';

import { ArrowRight, Calculator, Grid3X3, Layers, Sliders } from 'lucide-react';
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
    return `Lựa chọn "${opt}"`;
  }

  const min =
    t.min !== undefined && t.min !== null && String(t.min) !== '' ? Number(t.min) : undefined;
  const max =
    t.max !== undefined && t.max !== null && String(t.max) !== '' ? Number(t.max) : undefined;
  const hasMin = min !== undefined && !isNaN(min);
  const hasMax = max !== undefined && !isNaN(max);

  if (hasMin && hasMax) {
    return `Từ ${t.minInclusive !== false ? '≥ ' : '> '}${min} đến ${t.maxInclusive ? '≤ ' : '< '}${max}`;
  }
  if (hasMin && !hasMax) {
    return `Đạt ${t.minInclusive !== false ? '≥ ' : '> '}${min}`;
  }
  if (!hasMin && hasMax) {
    return `Đạt ${t.maxInclusive ? '≤ ' : '< '}${max}`;
  }
  return 'Mọi giá trị khác';
}

function formatAxisLabel(axis: { min?: number; max?: number; optionValue?: string }): string {
  if (axis.optionValue) {
    return axis.optionValue;
  }
  if (axis.min !== undefined && axis.max !== undefined) {
    return `${axis.min} – ${axis.max}`;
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
      <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-xs text-[#62656f]">
        Chưa có quy tắc tính điểm tự động nào được thiết lập cho tiêu chí này.
      </div>
    );
  }

  const getFieldLabel = (key: string) => {
    return inputSchema.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key;
  };

  return (
    <div className="space-y-3">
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
          lin?.pointsPerUnit !== undefined &&
          lin?.pointsPerUnit !== null &&
          String(lin.pointsPerUnit) !== ''
            ? Number(lin.pointsPerUnit)
            : 0;

        const rawBonusThreshold =
          lin?.bonusThreshold !== undefined &&
          lin?.bonusThreshold !== null &&
          String(lin.bonusThreshold) !== ''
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
          lin?.cap !== undefined && lin?.cap !== null && String(lin.cap) !== ''
            ? Number(lin.cap)
            : undefined;
        const hasCap = rawCap !== undefined && !isNaN(rawCap) && rawCap > 0;

        return (
          <div
            key={group.id || idx}
            className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-2xs"
          >
            {/* Group Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] bg-slate-50/60 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="grid size-6 place-items-center rounded-md bg-[#d9e2ff] text-[#002b6b]">
                  {group.method === 'TIERS' && <Layers className="size-3.5" />}
                  {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
                  {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
                </span>
                <span className="text-xs font-bold text-[#002b6b]">
                  {getFieldLabel(group.fieldKey)}
                </span>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#434651]">
                  {getMethodLabel(group.method)}
                </span>
              </div>

              {group.disqualifyIfUnmatched && (
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                  Không khớp điều kiện: 0đ (Loại)
                </span>
              )}
            </div>

            {/* Group Body */}
            <div className="p-3.5">
              {/* TIERS METHOD */}
              {group.method === 'TIERS' && (
                <div className="space-y-1.5">
                  {(group.tiers ?? []).map((t, tIdx) => {
                    const condition = formatTierCondition(t);
                    const score = Number(t.score) || 0;
                    return (
                      <div
                        key={tIdx}
                        className="flex items-center justify-between rounded-lg border border-[#f1f5f9] bg-[#fcfdff] px-3 py-2 text-xs transition hover:border-[#cbd5e1]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="size-1.5 rounded-full bg-[#002b6b]" />
                          <span className="font-medium text-[#191c1e]">{condition}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <ArrowRight className="size-3 text-slate-400" />
                          <span
                            className={`rounded-md px-2 py-0.5 font-bold ${
                              score < 0 ? 'bg-rose-50 text-rose-600' : 'bg-[#e9efff] text-[#002b6b]'
                            }`}
                          >
                            {score > 0 ? `+${score}` : score} điểm
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* LINEAR METHOD */}
              {group.method === 'LINEAR' && (
                <div className="space-y-3 text-xs">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                      <div className="grid size-7 shrink-0 place-items-center rounded-md bg-[#d9e2ff] text-[#002b6b]">
                        <Calculator className="size-3.5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-slate-400 uppercase">
                          Mốc khởi điểm
                        </div>
                        <div className="text-xs font-semibold text-[#191c1e]">
                          Từ mốc &ge; {threshold}
                        </div>
                        <div className="text-xs font-bold text-[#002b6b]">
                          +{baseScore} điểm ban đầu
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                      <div className="grid size-7 shrink-0 place-items-center rounded-md bg-sky-50 text-sky-700">
                        <Sliders className="size-3.5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-slate-400 uppercase">
                          Tăng theo bước
                        </div>
                        <div className="text-xs font-semibold text-[#191c1e]">
                          Mỗi +{unitSize} đơn vị vượt mốc
                        </div>
                        <div className="text-xs font-bold text-sky-800">
                          +{pointsPerUnit} điểm / bước
                        </div>
                      </div>
                    </div>

                    {hasBonus && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
                        <div className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-100 text-emerald-800">
                          ★
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                            Thưởng vượt ngưỡng
                          </div>
                          <div className="text-xs font-semibold text-emerald-950">
                            Đạt từ &ge; {rawBonusThreshold}
                          </div>
                          <div className="text-xs font-bold text-emerald-800">
                            +{rawBonusScore} điểm thưởng
                          </div>
                        </div>
                      </div>
                    )}

                    {hasCap && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
                        <div className="grid size-7 shrink-0 place-items-center rounded-md bg-amber-100 text-amber-800">
                          ⚑
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-amber-700 uppercase">
                            Điểm trần tối đa
                          </div>
                          <div className="text-xs font-semibold text-amber-950">
                            Khống chế tối đa
                          </div>
                          <div className="text-xs font-bold text-amber-900">{rawCap} điểm</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* MATRIX METHOD */}
              {group.method === 'MATRIX' &&
                (() => {
                  const matrixCells = group.matrix ?? [];
                  // Group cells by row value (e.g. certificate type)
                  const rowGroups = matrixCells.reduce<Record<string, typeof matrixCells>>(
                    (acc, cell) => {
                      const rowKey = formatAxisLabel(cell.row);
                      if (!acc[rowKey]) {
                        acc[rowKey] = [];
                      }
                      acc[rowKey].push(cell);
                      return acc;
                    },
                    {},
                  );

                  return (
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-[#434651]">
                        <span>
                          Giao giữa <strong>{getFieldLabel(group.fieldKey)}</strong> &times;{' '}
                          <strong>{getFieldLabel(group.secondaryFieldKey ?? '')}</strong>
                        </span>
                        <span className="text-slate-400">
                          {matrixCells.length} điều kiện giao cắt
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {Object.entries(rowGroups).map(([rowLabel, cells]) => (
                          <div
                            key={rowLabel}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-3"
                          >
                            <div className="mb-2 flex items-center justify-between">
                              <div className="flex items-center gap-2 font-bold text-[#002b6b]">
                                <span className="size-1.5 rounded-full bg-[#002b6b]" />
                                <span>{rowLabel}</span>
                              </div>
                              <span className="text-[10px] font-medium text-slate-400">
                                {cells.length} mốc
                              </span>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                              {cells.map((cell, cIdx) => {
                                const colText = formatAxisLabel(cell.column);
                                const score = Number(cell.score) || 0;
                                return (
                                  <div
                                    key={cIdx}
                                    className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 shadow-2xs transition hover:border-blue-200"
                                  >
                                    <span className="font-medium text-slate-700">{colText}</span>
                                    <span className="rounded-md bg-[#edf3ff] px-2 py-0.5 text-xs font-bold text-[#002b6b]">
                                      {score > 0 ? `+${score}` : score}đ
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
