'use client';

import { Calculator, Grid3X3, Layers, Sliders } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionScoringConfig, ScoringMethod } from '@/features/scoring/types/scoring.types';
import { formatMatrixAxisLabel } from '@/features/scoring/utils/format-matrix-axis';

const getMethodLabel = (method: ScoringMethod): string => {
  switch (method) {
    case 'TIERS':
      return 'Mức điểm cố định';
    case 'LINEAR':
      return 'Mức điểm tăng/giảm';
    case 'MATRIX':
      return 'Bảng tra 2 điều kiện';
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
      <div className="border-line-strong text-fg-subtle rounded-xl border border-dashed bg-white p-4 text-center text-xs">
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
            className="border-line overflow-hidden rounded-xl border bg-white shadow-2xs"
          >
            {/* Header nhóm quy tắc */}
            <div className="border-line flex flex-wrap items-center justify-between gap-2 border-b bg-slate-50/70 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="bg-accent-soft text-accent grid size-6 place-items-center rounded-md">
                  {group.method === 'TIERS' && <Layers className="size-3.5" />}
                  {group.method === 'LINEAR' && <Sliders className="size-3.5" />}
                  {group.method === 'MATRIX' && <Grid3X3 className="size-3.5" />}
                </span>
                <span className="text-fg text-xs font-bold">{getFieldLabel(group.fieldKey)}</span>
                <span className="text-fg-subtle rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold">
                  {getMethodLabel(group.method)}
                </span>
              </div>

              {group.disqualifyIfUnmatched && (
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                  Không khớp điều kiện: 0đ (Loại)
                </span>
              )}
            </div>

            {/* Nội dung quy tắc dạng phẳng trực quan (không lồng thẻ) */}
            <div>
              {/* 1. MATRIX METHOD: Bảng tra 2 điều kiện (2D Matrix Table với hỗ trợ scroll) */}
              {group.method === 'MATRIX' &&
                (() => {
                  const matrixCells = group.matrix ?? [];
                  const primaryLabel = getFieldLabel(group.fieldKey);
                  const secondaryLabel = getFieldLabel(group.secondaryFieldKey ?? '');

                  if (matrixCells.length === 0) {
                    return (
                      <div className="text-fg-subtle p-4 text-center text-xs">
                        Chưa có dữ liệu bảng tra 2 điều kiện.
                      </div>
                    );
                  }

                  // Trích xuất các nhãn trục dòng và cột theo thứ tự xuất hiện
                  const rowLabels: string[] = [];
                  const colLabels: string[] = [];
                  const cellLookup = new Map<string, number>();

                  for (const cell of matrixCells) {
                    const rText = formatMatrixAxisLabel(cell.row).trim();
                    const cText = formatMatrixAxisLabel(cell.column).trim();

                    if (!rowLabels.includes(rText)) {
                      rowLabels.push(rText);
                    }
                    if (!colLabels.includes(cText)) {
                      colLabels.push(cText);
                    }
                    cellLookup.set(`${rText}:::${cText}`, Number(cell.score) || 0);
                  }

                  return (
                    <div>
                      {/* Khung cuộn bảng tra 2 chiều (nếu dài/rộng quá thì cho scroll cả 2 chiều) */}
                      <div className="max-h-[360px] overflow-auto">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="table-header-brand">
                            <tr className="border-line bg-surface-2 text-fg-subtle border-b text-[11px] font-bold tracking-wider uppercase">
                              {/* Ô tiêu đề góc trên cùng bên trái */}
                              <th
                                scope="col"
                                className="border-line text-fg sticky top-0 left-0 z-30 border-r bg-slate-100/95 px-3.5 py-2.5 font-bold whitespace-nowrap shadow-2xs backdrop-blur-xs"
                              >
                                {primaryLabel} \ {secondaryLabel}
                              </th>
                              {/* Các cột ngang */}
                              {colLabels.map((cLabel) => (
                                <th
                                  key={cLabel}
                                  scope="col"
                                  className="border-line text-fg sticky top-0 z-20 border-r bg-slate-100/95 px-3.5 py-2.5 text-center font-bold whitespace-nowrap shadow-2xs backdrop-blur-xs last:border-r-0"
                                >
                                  {cLabel}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-line/60 divide-y">
                            {rowLabels.map((rLabel) => (
                              <tr key={rLabel} className="transition-colors hover:bg-slate-50/70">
                                {/* Cột nhãn dòng cố định bên trái khi scroll ngang */}
                                <th
                                  scope="row"
                                  className="border-line text-fg sticky left-0 z-10 border-r bg-slate-50/95 px-3.5 py-2.5 font-semibold whitespace-nowrap shadow-2xs backdrop-blur-xs"
                                >
                                  {rLabel}
                                </th>
                                {/* Các ô giao điểm hiển thị điểm số */}
                                {colLabels.map((cLabel) => {
                                  const key = `${rLabel}:::${cLabel}`;
                                  const hasValue = cellLookup.has(key);
                                  const score = cellLookup.get(key) ?? 0;

                                  return (
                                    <td
                                      key={cLabel}
                                      className="border-line border-r px-3.5 py-2 text-center align-middle whitespace-nowrap last:border-r-0"
                                    >
                                      {hasValue ? (
                                        <span className="bg-accent-soft text-accent inline-flex items-center justify-center rounded-md px-2 py-0.5 text-xs font-bold">
                                          {score > 0 ? `+${score}` : score}đ
                                        </span>
                                      ) : (
                                        <span className="font-mono text-slate-300">—</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

              {/* 2. TIERS METHOD: Bảng bậc thang điểm gọn gàng */}
              {group.method === 'TIERS' && (
                <div className="overflow-hidden">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="table-header-brand">
                      <tr className="border-line bg-surface-2/40 text-fg-subtle border-b text-[11px] font-bold tracking-wider uppercase">
                        <th scope="col" className="px-4 py-2 font-semibold">
                          Mốc điều kiện xét duyệt ({getFieldLabel(group.fieldKey)})
                        </th>
                        <th scope="col" className="px-4 py-2 text-right font-semibold">
                          Điểm quy đổi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-line/60 divide-y">
                      {(group.tiers ?? []).map((t, tIdx) => {
                        const condition = formatTierCondition(t);
                        const score = Number(t.score) || 0;
                        return (
                          <tr key={tIdx} className="transition-colors hover:bg-slate-50/60">
                            <td className="text-fg px-4 py-2.5 font-medium">
                              <div className="flex items-center gap-2">
                                <span className="bg-accent size-1.5 rounded-full" />
                                <span>{condition}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${
                                  score < 0
                                    ? 'bg-rose-50 text-rose-600'
                                    : 'bg-accent-soft text-accent'
                                }`}
                              >
                                {score > 0 ? `+${score}` : score} điểm
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 3. LINEAR METHOD: Bảng tham số tăng giảm tuyến tính */}
              {group.method === 'LINEAR' && (
                <div className="p-4">
                  <div className="divide-line border-line grid grid-cols-1 divide-y rounded-xl border bg-slate-50/50 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    <div className="flex items-start gap-3 p-3.5">
                      <div className="bg-accent-soft text-accent grid size-8 shrink-0 place-items-center rounded-lg">
                        <Calculator className="size-4" />
                      </div>
                      <div>
                        <div className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">
                          Mốc khởi điểm
                        </div>
                        <div className="text-fg mt-0.5 text-xs font-semibold">
                          Từ mốc &ge; {threshold}
                        </div>
                        <div className="text-accent text-xs font-bold">
                          +{baseScore} điểm ban đầu
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3.5">
                      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-700">
                        <Sliders className="size-4" />
                      </div>
                      <div>
                        <div className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">
                          Tăng theo bước
                        </div>
                        <div className="text-fg mt-0.5 text-xs font-semibold">
                          Mỗi +{unitSize} đơn vị vượt mốc
                        </div>
                        <div className="text-xs font-bold text-sky-800">
                          +{pointsPerUnit} điểm / bước
                        </div>
                      </div>
                    </div>
                  </div>

                  {(hasBonus || hasCap) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {hasBonus && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
                          <span className="font-bold">★ Thưởng vượt ngưỡng:</span>
                          <span>Đạt từ &ge; {rawBonusThreshold}</span>
                          <span className="font-bold text-emerald-700">+{rawBonusScore} điểm</span>
                        </div>
                      )}
                      {hasCap && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                          <span className="font-bold">⚑ Khống chế trần:</span>
                          <span>Tối đa {rawCap} điểm</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
