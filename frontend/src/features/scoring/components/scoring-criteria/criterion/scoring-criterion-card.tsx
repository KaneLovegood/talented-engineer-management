'use client';

import {
  ArrowRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  FileCheck,
  FileText,
  Grid3X3,
  Hash,
  Layers,
  ListFilter,
  Pencil,
  Scale,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Type,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionPreviewDialog } from '@/features/scoring/components/scoring-criteria/dialogs/criterion-preview-dialog';
import type {
  EvaluationCriterion,
  ScoringGroup,
  ScoringMethod,
} from '@/features/scoring/types/scoring.types';

const FIELD_TYPE_LABELS: Record<string, string> = {
  text: 'Văn bản ngắn',
  textarea: 'Văn bản dài',
  number: 'Kiểu số',
  date: 'Ngày tháng',
  select: 'Danh sách chọn',
};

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

function formatValidationBounds(val?: {
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  minLength?: number;
  maxLength?: number;
}): string[] {
  if (!val) {
    return [];
  }
  const details: string[] = [];

  const hasMin = val.min !== undefined && val.min !== null && String(val.min) !== '';
  const hasMax = val.max !== undefined && val.max !== null && String(val.max) !== '';

  if (hasMin && hasMax) {
    details.push(`Từ ${val.min} đến ${val.max}`);
  } else if (hasMin) {
    details.push(`Tối thiểu ${val.min}`);
  } else if (hasMax) {
    details.push(`Tối đa ${val.max}`);
  }

  if (val.step) {
    details.push(`Bước nhảy ${val.step}`);
  }
  if (val.integer) {
    details.push('Số nguyên');
  }

  const hasMinL =
    val.minLength !== undefined && val.minLength !== null && String(val.minLength) !== '';
  const hasMaxL =
    val.maxLength !== undefined && val.maxLength !== null && String(val.maxLength) !== '';

  if (hasMinL && hasMaxL) {
    details.push(`Độ dài ${val.minLength} – ${val.maxLength} ký tự`);
  } else if (hasMinL) {
    details.push(`Tối thiểu ${val.minLength} ký tự`);
  } else if (hasMaxL) {
    details.push(`Tối đa ${val.maxLength} ký tự`);
  }

  return details;
}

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

function FieldRuleBlock({ group }: { group: ScoringGroup }) {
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
    <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs">
      {/* Rule Header */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#e2e8f0] pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#002b6b]">
          {group.method === 'TIERS' && <Layers className="size-3.5 text-[#395ca5]" />}
          {group.method === 'LINEAR' && <Sliders className="size-3.5 text-[#395ca5]" />}
          <span>Quy tắc: {getMethodLabel(group.method)}</span>
        </div>

        {group.disqualifyIfUnmatched && (
          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
            Không khớp: 0đ (Loại)
          </span>
        )}
      </div>

      {/* Rule Details */}
      <div className="mt-2.5">
        {group.method === 'TIERS' && (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {(group.tiers ?? []).map((t, tIdx) => {
              const condition = formatTierCondition(t);
              const score = Number(t.score) || 0;
              return (
                <div
                  key={tIdx}
                  className="flex items-center justify-between rounded-md border border-[#e2e8f0] bg-white px-2.5 py-1.5 shadow-2xs"
                >
                  <span className="text-[11px] font-medium text-[#191c1e]">{condition}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      score < 0 ? 'text-rose-600' : 'text-[#002b6b]'
                    }`}
                  >
                    {score > 0 ? `+${score}` : score} điểm
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {group.method === 'LINEAR' && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-[#e2e8f0] bg-white p-2 shadow-2xs">
              <div className="text-[10px] text-slate-400 uppercase">Mốc khởi điểm</div>
              <div className="text-[11px] font-bold text-[#002b6b]">
                Từ mốc &ge; {threshold} &rarr; +{baseScore} điểm
              </div>
            </div>

            <div className="rounded-md border border-[#e2e8f0] bg-white p-2 shadow-2xs">
              <div className="text-[10px] text-slate-400 uppercase">Tăng theo bước</div>
              <div className="text-[11px] font-bold text-sky-800">
                Mỗi +{unitSize} đơn vị &rarr; +{pointsPerUnit} điểm
              </div>
            </div>

            {hasBonus && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-2">
                <div className="text-[10px] text-emerald-700 uppercase">Thưởng vượt ngưỡng</div>
                <div className="text-[11px] font-bold text-emerald-800">
                  Đạt &ge; {rawBonusThreshold} &rarr; +{rawBonusScore} điểm thưởng
                </div>
              </div>
            )}

            {hasCap && (
              <div className="rounded-md border border-amber-200 bg-amber-50/60 p-2">
                <div className="text-[10px] text-amber-700 uppercase">Điểm trần tối đa</div>
                <div className="text-[11px] font-bold text-amber-900">
                  Khống chế tối đa {rawCap} điểm
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ScoringCriterionCard({
  criterion,
  index,
  isBusy = false,
  isEditable,
  onDelete,
  onEdit,
  onPreview,
}: {
  criterion: EvaluationCriterion;
  index?: number;
  isBusy?: boolean;
  isEditable: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onPreview: () => void;
}) {
  const { canDelete, canUpdate } = useRbac();
  const [isExpanded, setIsExpanded] = useState(false);
  const [showStudentPreview, setShowStudentPreview] = useState(false);

  const fields = criterion.inputSchema ?? [];
  const groups = criterion.scoring?.groups ?? [];

  // Categorize scoring groups
  const matrixGroups = groups.filter((g) => g.method === 'MATRIX');
  const getFieldGroups = (fieldKey: string) => {
    return groups.filter(
      (g) => g.method !== 'MATRIX' && g.fieldKey.toUpperCase() === fieldKey.toUpperCase(),
    );
  };

  const getFieldLabel = (key: string) => {
    return fields.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key;
  };

  return (
    <article className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-xs transition hover:border-[#002b6b]/40">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {index !== undefined && (
              <span className="font-mono text-xs font-bold text-slate-400">#{index + 1}</span>
            )}
            <h3 className="font-[family-name:var(--font-hanken)] text-base font-bold text-[#002b6b]">
              {criterion.name}
            </h3>

            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                criterion.isMandatory
                  ? 'bg-[#ffdad6] text-[#93000a]'
                  : 'bg-[#e9efff] text-[#002b6b]'
              }`}
            >
              {criterion.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
            </span>

            {criterion.templateCode && (
              <span className="inline-flex items-center gap-1 rounded bg-[#d9e2ff] px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                <Sparkles className="size-2.5 text-amber-500" />
                Mẫu: {criterion.templateCode}
              </span>
            )}
          </div>

          {criterion.description && (
            <p className="line-clamp-2 text-xs text-[#434651]">{criterion.description}</p>
          )}
        </div>

        {/* Score Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg bg-[#f0f4ff] px-3 py-1 text-center">
            <div className="text-[10px] font-semibold text-[#62656f] uppercase">Điểm tối đa</div>
            <div className="text-sm font-bold text-[#002b6b]">{criterion.maxScore} đ</div>
          </div>

          {criterion.weight !== 1 && (
            <div className="rounded-lg bg-slate-100 px-3 py-1 text-center">
              <div className="text-[10px] font-semibold text-[#62656f] uppercase">Trọng số</div>
              <div className="text-sm font-bold text-[#191c1e]">&times;{criterion.weight}</div>
            </div>
          )}

          {criterion.fallbackScore > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-1 text-center">
              <div className="text-[10px] font-semibold text-amber-800 uppercase">
                Điểm mặc định
              </div>
              <div className="text-sm font-bold text-amber-900">{criterion.fallbackScore} đ</div>
            </div>
          )}
        </div>
      </div>

      {/* Fields & Rules Summary Toggle */}
      <div className="mt-4 space-y-3 border-t border-[#f1f5f9] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-[#434651]">
            <span>
              <strong>{fields.length}</strong> trường thu thập
            </span>
            <span>&bull;</span>
            <span>
              <strong>{groups.length}</strong> nhóm quy tắc chấm
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#002b6b] hover:underline"
          >
            {isExpanded ? (
              <>
                Thu gọn chi tiết <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                Xem cấu hình chi tiết <ChevronDown className="size-3.5" />
              </>
            )}
          </button>
        </div>

        {/* Expanded Details: Unified Field-to-Rule Architecture */}
        {isExpanded && (
          <div className="space-y-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            {/* 1. Fields & Directly Associated Scoring Rules */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FileText className="size-4 text-[#002b6b]" />
                  <h4 className="text-xs font-bold tracking-wide text-[#002b6b] uppercase">
                    Chi tiết trường nộp &amp; Quy tắc chấm điểm ({fields.length} trường)
                  </h4>
                </div>
              </div>

              {fields.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#c4c6d2] bg-white p-4 text-center text-xs text-slate-400">
                  Chưa có trường thông tin sinh viên nào được cấu hình.
                </p>
              ) : (
                <div className="space-y-3">
                  {fields.map((f, fIdx) => {
                    const typeLabel = FIELD_TYPE_LABELS[f.type] || f.type;
                    const valDetails = formatValidationBounds(f.validation);
                    const associatedGroups = getFieldGroups(f.key);

                    return (
                      <div
                        key={f.key}
                        className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-2xs transition hover:border-[#002b6b]/30"
                      >
                        {/* Field Header */}
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f1f5f9] pb-3">
                          <div className="flex items-center gap-2">
                            <span className="grid size-6 place-items-center rounded-md bg-[#d9e2ff] text-xs font-bold text-[#002b6b]">
                              {fIdx + 1}
                            </span>
                            <div className="flex items-center gap-1.5 font-bold text-[#191c1e]">
                              {f.type === 'number' && <Hash className="size-4 text-[#395ca5]" />}
                              {f.type === 'date' && <Calendar className="size-4 text-[#0b6b3e]" />}
                              {f.type === 'select' && (
                                <ListFilter className="size-4 text-[#d97706]" />
                              )}
                              {f.type === 'textarea' && (
                                <FileText className="size-4 text-[#62656f]" />
                              )}
                              {(!f.type || f.type === 'text') && (
                                <Type className="size-4 text-[#002b6b]" />
                              )}
                              <span className="text-sm text-[#002b6b]">{f.label}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {typeLabel}
                            </span>
                            {f.required ? (
                              <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                Bắt buộc
                              </span>
                            ) : (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                                Tùy chọn
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Field Metadata Constraints */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#434651]">
                          {f.placeholder && (
                            <span className="text-slate-500 italic">
                              Gợi ý: &ldquo;{f.placeholder}&rdquo;
                            </span>
                          )}

                          {f.options && f.options.length > 0 && (
                            <span className="text-slate-600">
                              <strong className="text-slate-500">Tùy chọn:</strong>{' '}
                              {f.options.join(', ')}
                            </span>
                          )}

                          {valDetails.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1">
                              {valDetails.map((detail, dIdx) => (
                                <span
                                  key={dIdx}
                                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {detail}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Associated Scoring Rule */}
                        <div className="mt-3.5 space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#002b6b]">
                            <ArrowRight className="size-3.5 text-[#395ca5]" />
                            <span>Cơ chế tính điểm cho trường này:</span>
                          </div>

                          {associatedGroups.length === 0 ? (
                            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-2.5 text-xs text-slate-500">
                              Trường thông tin thu thập minh chứng (không tính điểm độc lập).
                            </div>
                          ) : (
                            associatedGroups.map((g) => <FieldRuleBlock key={g.id} group={g} />)
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Matrix Scoring Rules (Combining multiple fields) */}
            {matrixGroups.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Grid3X3 className="size-4 text-[#002b6b]" />
                  <h4 className="text-xs font-bold tracking-wide text-[#002b6b] uppercase">
                    Quy tắc Ma trận kết hợp ({matrixGroups.length} nhóm)
                  </h4>
                </div>

                {matrixGroups.map((group) => (
                  <div
                    key={group.id}
                    className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] pb-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="grid size-6 place-items-center rounded-md bg-[#d9e2ff] text-[#002b6b]">
                          <Grid3X3 className="size-3.5" />
                        </span>
                        <span className="font-bold text-[#002b6b]">
                          {getFieldLabel(group.fieldKey)} &times;{' '}
                          {getFieldLabel(group.secondaryFieldKey ?? '')}
                        </span>
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-[#434651]">
                          Ma trận 2 chiều
                        </span>
                      </div>

                      {group.disqualifyIfUnmatched && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                          Không khớp: 0đ (Loại)
                        </span>
                      )}
                    </div>

                    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {(group.matrix ?? []).map((cell, cIdx) => {
                        const rowText = formatAxisLabel(cell.row);
                        const colText = formatAxisLabel(cell.column);
                        const score = Number(cell.score) || 0;
                        return (
                          <div
                            key={cIdx}
                            className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-1.5 font-medium text-[#191c1e]">
                              <span>{rowText}</span>
                              <span className="text-slate-300">&times;</span>
                              <span>{colText}</span>
                            </div>
                            <span className="font-bold text-[#002b6b]">
                              {score > 0 ? `+${score}` : score} đ
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 3. Global Evaluation & Evidence Configuration */}
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-1.5">
                <FileCheck className="size-4 text-[#002b6b]" />
                <h4 className="text-xs font-bold tracking-wide text-[#002b6b] uppercase">
                  Cấu hình đánh giá &amp; Minh chứng tiêu chí
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <div className="flex items-center gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[#f0f4ff] text-[#002b6b]">
                    <Scale className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Trọng số</div>
                    <div className="truncate font-bold text-[#002b6b]">
                      &times;{criterion.weight ?? 1}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-amber-50 text-amber-700">
                    <Hash className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Điểm mặc định</div>
                    <div className="truncate font-bold text-amber-900">
                      {criterion.fallbackScore ?? 0} đ
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-700">
                    <FileCheck className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Minh chứng</div>
                    <div className="truncate font-bold text-[#191c1e]">
                      {criterion.allowMultipleEvidence ? 'Nộp nhiều file' : 'Tối đa 1 file'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[#d9e2ff] text-[#002b6b]">
                    <Tag className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Tính chất</div>
                    <div
                      className={`truncate font-bold ${
                        criterion.isMandatory ? 'text-rose-700' : 'text-[#002b6b]'
                      }`}
                    >
                      {criterion.isMandatory ? 'Bắt buộc đạt' : 'Cộng điểm thêm'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStudentPreview(true)}
            className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Eye className="size-3.5" /> Xem form sinh viên
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPreview}
            className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Calculator className="size-3.5" /> Thử tính điểm
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {isEditable && canUpdate('CRITERIA') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={onEdit}
              className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#f0f4ff]"
            >
              <Pencil className="size-3.5" /> Chỉnh sửa
            </Button>
          )}

          {isEditable && canDelete('CRITERIA') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={onDelete}
              className="h-8 gap-1.5 border-rose-200 text-xs text-rose-600 hover:border-rose-300 hover:bg-rose-50"
            >
              <Trash2 className="size-3.5" /> Xóa
            </Button>
          )}
        </div>
      </div>

      {/* Student Form Preview Dialog */}
      {showStudentPreview && (
        <CriterionPreviewDialog
          criterion={criterion}
          onClose={() => setShowStudentPreview(false)}
        />
      )}
    </article>
  );
}
