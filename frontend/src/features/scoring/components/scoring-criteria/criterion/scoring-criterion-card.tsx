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
      return 'Mức điểm cố định';
    case 'LINEAR':
      return 'Mức điểm tăng/giảm';
    case 'MATRIX':
      return 'Bảng tra 2 điều kiện';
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
    <div className="border-line bg-bg rounded-lg border p-3 text-xs">
      {/* Rule Header */}
      <div className="border-line flex flex-wrap items-center justify-between gap-1.5 border-b pb-2">
        <div className="text-accent flex items-center gap-1.5 font-semibold">
          {group.method === 'TIERS' && <Layers className="text-accent size-3.5" />}
          {group.method === 'LINEAR' && <Sliders className="text-accent size-3.5" />}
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
                  className="border-line flex items-center justify-between rounded-md border bg-white px-2.5 py-1.5 shadow-2xs"
                >
                  <span className="text-fg text-[11px] font-medium">{condition}</span>
                  <span
                    className={`text-[11px] font-bold ${
                      score < 0 ? 'text-rose-600' : 'text-accent'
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
            <div className="border-line rounded-md border bg-white p-2 shadow-2xs">
              <div className="text-[10px] text-slate-400 uppercase">Mốc khởi điểm</div>
              <div className="text-accent text-[11px] font-bold">
                Từ mốc &ge; {threshold} &rarr; +{baseScore} điểm
              </div>
            </div>

            <div className="border-line rounded-md border bg-white p-2 shadow-2xs">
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
    <article className="border-line-strong hover:border-accent/40 rounded-xl border bg-white p-5 shadow-xs transition">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {index !== undefined && (
              <span className="font-mono text-xs font-bold text-slate-400">#{index + 1}</span>
            )}
            <h3 className="text-accent font-[family-name:var(--font-hanken)] text-base font-bold">
              {criterion.name}
            </h3>

            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                criterion.isMandatory ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'
              }`}
            >
              {criterion.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
            </span>

            {criterion.templateCode && (
              <span className="bg-accent-soft text-accent inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold">
                <Sparkles className="size-2.5 text-amber-500" />
                Tiêu chí mẫu
              </span>
            )}
          </div>

          {criterion.description && (
            <p className="text-fg-muted line-clamp-2 text-xs">{criterion.description}</p>
          )}
        </div>

        {/* Score Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-accent-soft rounded-lg px-3 py-1 text-center">
            <div className="text-fg-subtle text-[10px] font-semibold uppercase">Điểm tối đa</div>
            <div className="text-accent text-sm font-bold">{criterion.maxScore} đ</div>
          </div>

          {criterion.weight !== 1 && (
            <div className="rounded-lg bg-slate-100 px-3 py-1 text-center">
              <div className="text-fg-subtle text-[10px] font-semibold uppercase">Trọng số</div>
              <div className="text-fg text-sm font-bold">&times;{criterion.weight}</div>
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
      <div className="border-line mt-4 space-y-3 border-t pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-fg-muted flex items-center gap-3">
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
            className="text-accent flex items-center gap-1 text-[11px] font-semibold hover:underline"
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
          <div className="border-line bg-bg space-y-4 rounded-xl border p-4">
            {/* 1. Fields & Directly Associated Scoring Rules */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <FileText className="text-accent size-4" />
                  <h4 className="text-accent text-xs font-bold tracking-wide uppercase">
                    Chi tiết trường nộp &amp; Quy tắc chấm điểm ({fields.length} trường)
                  </h4>
                </div>
              </div>

              {fields.length === 0 ? (
                <p className="border-line-strong rounded-lg border border-dashed bg-white p-4 text-center text-xs text-slate-400">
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
                        className="border-line hover:border-accent/30 rounded-xl border bg-white p-4 shadow-2xs transition"
                      >
                        {/* Field Header */}
                        <div className="border-line flex flex-wrap items-start justify-between gap-2 border-b pb-3">
                          <div className="flex items-center gap-2">
                            <span className="bg-accent-soft text-accent grid size-6 place-items-center rounded-md text-xs font-bold">
                              {fIdx + 1}
                            </span>
                            <div className="text-fg flex items-center gap-1.5 font-bold">
                              {f.type === 'number' && <Hash className="text-accent size-4" />}
                              {f.type === 'date' && <Calendar className="text-ok size-4" />}
                              {f.type === 'select' && <ListFilter className="text-warn size-4" />}
                              {f.type === 'textarea' && (
                                <FileText className="text-fg-subtle size-4" />
                              )}
                              {(!f.type || f.type === 'text') && (
                                <Type className="text-accent size-4" />
                              )}
                              <span className="text-accent text-sm">{f.label}</span>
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
                        <div className="text-fg-muted mt-2.5 flex flex-wrap items-center gap-2 text-xs">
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
                          <div className="text-accent flex items-center gap-1.5 text-xs font-bold">
                            <ArrowRight className="text-accent size-3.5" />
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
                  <Grid3X3 className="text-accent size-4" />
                  <h4 className="text-accent text-xs font-bold tracking-wide uppercase">
                    Quy tắc Bảng tra kết hợp ({matrixGroups.length} nhóm)
                  </h4>
                </div>

                {matrixGroups.map((group) => (
                  <div
                    key={group.id}
                    className="border-line rounded-xl border bg-white p-4 shadow-2xs"
                  >
                    <div className="border-line flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="bg-accent-soft text-accent grid size-6 place-items-center rounded-md">
                          <Grid3X3 className="size-3.5" />
                        </span>
                        <span className="text-accent font-bold">
                          {getFieldLabel(group.fieldKey)} &times;{' '}
                          {getFieldLabel(group.secondaryFieldKey ?? '')}
                        </span>
                        <span className="text-fg-muted rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold">
                          Bảng tra 2 điều kiện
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
                            className="border-line bg-bg flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
                          >
                            <div className="text-fg flex items-center gap-1.5 font-medium">
                              <span>{rowText}</span>
                              <span className="text-slate-300">&times;</span>
                              <span>{colText}</span>
                            </div>
                            <span className="text-accent font-bold">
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
            <div className="border-line rounded-xl border bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-1.5">
                <FileCheck className="text-accent size-4" />
                <h4 className="text-accent text-xs font-bold tracking-wide uppercase">
                  Cấu hình đánh giá &amp; Minh chứng tiêu chí
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <div className="border-line bg-bg flex items-center gap-2.5 rounded-lg border p-2.5">
                  <span className="bg-accent-soft text-accent grid size-7 shrink-0 place-items-center rounded-md">
                    <Scale className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Trọng số</div>
                    <div className="text-accent truncate font-bold">
                      &times;{criterion.weight ?? 1}
                    </div>
                  </div>
                </div>

                <div className="border-line bg-bg flex items-center gap-2.5 rounded-lg border p-2.5">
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

                <div className="border-line bg-bg flex items-center gap-2.5 rounded-lg border p-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-700">
                    <FileCheck className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Minh chứng</div>
                    <div className="text-fg truncate font-bold">
                      {criterion.allowMultipleEvidence ? 'Nộp nhiều file' : 'Tối đa 1 file'}
                    </div>
                  </div>
                </div>

                <div className="border-line bg-bg flex items-center gap-2.5 rounded-lg border p-2.5">
                  <span className="bg-accent-soft text-accent grid size-7 shrink-0 place-items-center rounded-md">
                    <Tag className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-400 uppercase">Tính chất</div>
                    <div
                      className={`truncate font-bold ${
                        criterion.isMandatory ? 'text-rose-700' : 'text-accent'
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
      <div className="border-line mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStudentPreview(true)}
            className="text-accent hover:bg-accent-soft h-8 gap-1.5 text-xs"
          >
            <Eye className="size-3.5" /> Xem form sinh viên
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPreview}
            className="text-accent hover:bg-accent-soft h-8 gap-1.5 text-xs"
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
              className="text-accent hover:bg-accent-soft h-8 gap-1.5 text-xs"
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
