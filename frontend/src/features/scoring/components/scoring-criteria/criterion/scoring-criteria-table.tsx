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
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-2">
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

      <div className="mt-2.5">
        {group.method === 'TIERS' && (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {(group.tiers ?? []).map((t, tIdx) => {
              const condition = formatTierCondition(t);
              const score = Number(t.score) || 0;
              return (
                <div
                  key={tIdx}
                  className="flex items-center justify-between rounded-md border border-slate-200/80 bg-slate-50/50 px-2.5 py-1.5"
                >
                  <span className="text-[11px] font-medium text-slate-700">{condition}</span>
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      score < 0 ? 'text-rose-600' : 'text-accent'
                    }`}
                  >
                    {score > 0 ? `+${score}` : score} đ
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {group.method === 'LINEAR' && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-slate-200/80 bg-slate-50/50 p-2">
              <div className="text-[10px] text-slate-400 uppercase">Mốc khởi điểm</div>
              <div className="text-accent text-[11px] font-bold">
                Từ mốc &ge; {threshold} &rarr; +{baseScore} đ
              </div>
            </div>

            <div className="rounded-md border border-slate-200/80 bg-slate-50/50 p-2">
              <div className="text-[10px] text-slate-400 uppercase">Tăng theo bước</div>
              <div className="text-[11px] font-bold text-sky-800">
                Mỗi +{unitSize} đơn vị &rarr; +{pointsPerUnit} đ
              </div>
            </div>

            {hasBonus && (
              <div className="rounded-md border border-slate-200/80 bg-slate-50/50 p-2">
                <div className="text-[10px] text-slate-400 uppercase">Điểm thưởng thêm</div>
                <div className="text-[11px] font-bold text-emerald-800">
                  Vượt &ge; {rawBonusThreshold} &rarr; +{rawBonusScore} đ
                </div>
              </div>
            )}

            {hasCap && (
              <div className="rounded-md border border-slate-200/80 bg-slate-50/50 p-2">
                <div className="text-[10px] text-slate-400 uppercase">Trần tối đa</div>
                <div className="text-[11px] font-bold text-slate-700">Tối đa {rawCap} đ</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export interface ScoringCriteriaTableProps {
  criteria: EvaluationCriterion[];
  isBusy?: boolean;
  isEditable?: boolean;
  onEdit: (criterion: EvaluationCriterion) => void;
  onDelete: (criterionId: string) => void;
  onPreview: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriteriaTable({
  criteria,
  isBusy,
  isEditable,
  onEdit,
  onDelete,
  onPreview,
}: ScoringCriteriaTableProps) {
  const { canUpdate, canDelete } = useRbac();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [previewStudentCriterion, setPreviewStudentCriterion] =
    useState<EvaluationCriterion | null>(null);

  const toggleExpand = (criterionId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(criterionId)) {
        next.delete(criterionId);
      } else {
        next.add(criterionId);
      }
      return next;
    });
  };

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th scope="col" className="w-12 px-4 py-3 text-center">
                  STT
                </th>
                <th scope="col" className="min-w-[240px] px-4 py-3">
                  Tiêu chí
                </th>
                <th scope="col" className="w-48 px-4 py-3">
                  Cơ chế chấm
                </th>
                <th scope="col" className="w-28 px-4 py-3 text-right">
                  Điểm tối đa
                </th>
                <th scope="col" className="w-20 px-4 py-3 text-center">
                  Trọng số
                </th>
                <th scope="col" className="w-28 px-4 py-3 text-right">
                  Điểm mặc định
                </th>
                <th scope="col" className="w-24 px-4 py-3 text-center">
                  Minh chứng
                </th>
                <th scope="col" className="w-36 px-4 py-3 text-right">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {criteria.map((criterion, index) => {
                const isExpanded = expandedIds.has(criterion.id);
                const fields = criterion.inputSchema ?? [];
                const groups: ScoringGroup[] = criterion.scoring?.groups ?? [];
                const matrixGroups = groups.filter((g) => g.method === 'MATRIX');

                const getFieldGroups = (fieldKey: string) => {
                  return groups.filter(
                    (g) =>
                      g.method !== 'MATRIX' && g.fieldKey.toUpperCase() === fieldKey.toUpperCase(),
                  );
                };

                const getFieldLabel = (key: string) => {
                  return (
                    fields.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key
                  );
                };

                const usedMethods = Array.from(new Set(groups.map((g) => g.method)));

                return (
                  <React.Fragment key={criterion.id}>
                    <tr
                      className={`transition-colors ${
                        isExpanded ? 'bg-slate-50/60' : 'hover:bg-slate-50/40'
                      }`}
                    >
                      {/* STT */}
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-400">
                        #{index + 1}
                      </td>

                      {/* Tiêu chí */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{criterion.name}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                criterion.isMandatory
                                  ? 'border border-rose-200/60 bg-rose-50 text-rose-700'
                                  : 'border border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {criterion.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
                            </span>
                            {criterion.templateCode && (
                              <span className="bg-accent-soft text-accent inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                                <Sparkles className="size-2.5 text-amber-500" />
                                Mẫu
                              </span>
                            )}
                          </div>
                          {criterion.description && (
                            <p
                              className="line-clamp-1 text-xs text-slate-500"
                              title={criterion.description}
                            >
                              {criterion.description}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Cơ chế chấm */}
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {usedMethods.length === 0 ? (
                              <span className="text-[11px] text-slate-400 italic">
                                Không tính điểm
                              </span>
                            ) : (
                              usedMethods.map((m) => (
                                <span
                                  key={m}
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                                    m === 'TIERS'
                                      ? 'border border-sky-200/60 bg-sky-50 text-sky-700'
                                      : m === 'LINEAR'
                                        ? 'border border-indigo-200/60 bg-indigo-50 text-indigo-700'
                                        : 'border border-purple-200/60 bg-purple-50 text-purple-700'
                                  }`}
                                >
                                  {getMethodLabel(m)}
                                </span>
                              ))
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {fields.length} trường • {groups.length} nhóm quy tắc
                          </span>
                        </div>
                      </td>

                      {/* Điểm tối đa */}
                      <td className="px-4 py-3 text-right">
                        <span className="text-accent font-mono text-xs font-bold whitespace-nowrap">
                          {criterion.maxScore} đ
                        </span>
                      </td>

                      {/* Trọng số */}
                      <td className="px-4 py-3 text-center">
                        <span className="font-mono text-xs font-medium whitespace-nowrap text-slate-700">
                          &times;{criterion.weight ?? 1}
                        </span>
                      </td>

                      {/* Điểm mặc định */}
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-xs whitespace-nowrap text-slate-600">
                          {criterion.fallbackScore ?? 0} đ
                        </span>
                      </td>

                      {/* Minh chứng */}
                      <td className="px-4 py-3 text-center">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-600">
                          {criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp'}
                        </span>
                      </td>

                      {/* Thao tác */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Xem form sinh viên - ${criterion.name}`}
                            title="Xem form sinh viên"
                            onClick={() => setPreviewStudentCriterion(criterion)}
                            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-slate-100"
                          >
                            <Eye aria-hidden="true" className="size-4" />
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Thử tính điểm - ${criterion.name}`}
                            title="Thử tính điểm"
                            onClick={() => onPreview(criterion)}
                            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-slate-100"
                          >
                            <Calculator aria-hidden="true" className="size-4" />
                          </Button>

                          {isEditable && canUpdate('CRITERIA') && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isBusy}
                              aria-label={`Chỉnh sửa tiêu chí - ${criterion.name}`}
                              title="Chỉnh sửa tiêu chí"
                              onClick={() => onEdit(criterion)}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                          )}

                          {isEditable && canDelete('CRITERIA') && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isBusy}
                              aria-label={`Xóa tiêu chí - ${criterion.name}`}
                              title="Xóa tiêu chí"
                              onClick={() => onDelete(criterion.id)}
                              className="grid size-8 cursor-pointer place-items-center rounded-lg p-0 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={
                              isExpanded
                                ? `Thu gọn chi tiết - ${criterion.name}`
                                : `Xem cấu hình chi tiết - ${criterion.name}`
                            }
                            title={isExpanded ? 'Thu gọn chi tiết' : 'Xem cấu hình chi tiết'}
                            onClick={() => toggleExpand(criterion.id)}
                            className={`grid size-8 cursor-pointer place-items-center rounded-lg p-0 transition-colors ${
                              isExpanded
                                ? 'bg-slate-200/80 text-slate-800'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            {isExpanded ? (
                              <ChevronUp aria-hidden="true" className="size-4" />
                            ) : (
                              <ChevronDown aria-hidden="true" className="size-4" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>

                    {/* Expandable Detail Sub-row */}
                    {isExpanded && (
                      <tr className="bg-[#FBFBFA]">
                        <td colSpan={8} className="border-t border-slate-200/80 px-5 py-4">
                          <div className="space-y-4">
                            {/* 1. Fields & Directly Associated Scoring Rules */}
                            <div className="space-y-2.5">
                              <div className="flex items-center gap-1.5">
                                <FileText className="text-accent size-4" />
                                <h4 className="text-accent text-xs font-bold tracking-wide uppercase">
                                  Trường nộp thông tin &amp; Quy tắc ({fields.length} trường)
                                </h4>
                              </div>

                              {fields.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-slate-200 bg-white p-3 text-center text-xs text-slate-400">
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
                                        className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs"
                                      >
                                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                                          <div className="flex items-center gap-2">
                                            <span className="bg-accent-soft text-accent grid size-5 place-items-center rounded text-[11px] font-bold">
                                              {fIdx + 1}
                                            </span>
                                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                              {f.type === 'number' && (
                                                <Hash className="text-accent size-3.5" />
                                              )}
                                              {f.type === 'date' && (
                                                <Calendar className="size-3.5 text-emerald-600" />
                                              )}
                                              {f.type === 'select' && (
                                                <ListFilter className="size-3.5 text-amber-600" />
                                              )}
                                              {f.type === 'textarea' && (
                                                <FileText className="size-3.5 text-slate-500" />
                                              )}
                                              {(!f.type || f.type === 'text') && (
                                                <Type className="text-accent size-3.5" />
                                              )}
                                              <span className="text-accent text-xs font-bold">
                                                {f.label}
                                              </span>
                                            </div>
                                          </div>

                                          <div className="flex items-center gap-1.5">
                                            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                                              {typeLabel}
                                            </span>
                                            {f.required ? (
                                              <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                Bắt buộc
                                              </span>
                                            ) : (
                                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                                                Tùy chọn
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                          {f.placeholder && (
                                            <span className="italic">
                                              Gợi ý: &ldquo;{f.placeholder}&rdquo;
                                            </span>
                                          )}
                                          {f.options && f.options.length > 0 && (
                                            <span>
                                              <strong>Tùy chọn:</strong> {f.options.join(', ')}
                                            </span>
                                          )}
                                          {valDetails.length > 0 && (
                                            <span className="text-slate-600">
                                              <strong>Giới hạn:</strong> {valDetails.join(' • ')}
                                            </span>
                                          )}
                                        </div>

                                        <div className="mt-2.5 space-y-1.5">
                                          <div className="text-accent flex items-center gap-1 text-[11px] font-semibold">
                                            <ArrowRight className="text-accent size-3" />
                                            <span>Cơ chế tính điểm cho trường này:</span>
                                          </div>

                                          {associatedGroups.length === 0 ? (
                                            <div className="rounded border border-dashed border-slate-200 bg-slate-50/50 p-2 text-xs text-slate-500">
                                              Trường thông tin thu thập minh chứng (không tính điểm
                                              độc lập).
                                            </div>
                                          ) : (
                                            associatedGroups.map((g) => (
                                              <FieldRuleBlock key={g.id} group={g} />
                                            ))
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* 2. Matrix Scoring Rules */}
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
                                    className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-xs">
                                      <div className="flex items-center gap-2">
                                        <span className="bg-accent-soft text-accent grid size-5 place-items-center rounded">
                                          <Grid3X3 className="size-3" />
                                        </span>
                                        <span className="text-accent font-bold">
                                          {getFieldLabel(group.fieldKey)} &times;{' '}
                                          {getFieldLabel(group.secondaryFieldKey ?? '')}
                                        </span>
                                        <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                          Bảng tra 2 điều kiện
                                        </span>
                                      </div>

                                      {group.disqualifyIfUnmatched && (
                                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                          Không khớp: 0đ (Loại)
                                        </span>
                                      )}
                                    </div>

                                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                      {(group.matrix ?? []).map((cell, cIdx) => {
                                        const rowText = formatAxisLabel(cell.row);
                                        const colText = formatAxisLabel(cell.column);
                                        const score = Number(cell.score) || 0;
                                        return (
                                          <div
                                            key={cIdx}
                                            className="flex items-center justify-between rounded border border-slate-200/80 bg-slate-50/50 px-2.5 py-1.5 text-xs"
                                          >
                                            <div className="flex items-center gap-1.5 font-medium text-slate-700">
                                              <span>{rowText}</span>
                                              <span className="text-slate-300">&times;</span>
                                              <span>{colText}</span>
                                            </div>
                                            <span className="text-accent font-mono font-bold">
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
                            <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
                              <div className="mb-2.5 flex items-center gap-1.5">
                                <FileCheck className="text-accent size-4" />
                                <h4 className="text-accent text-xs font-bold tracking-wide uppercase">
                                  Cấu hình đánh giá &amp; Minh chứng tiêu chí
                                </h4>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                                <div className="flex items-center gap-2 rounded border border-slate-200/80 bg-slate-50/50 p-2">
                                  <span className="bg-accent-soft text-accent grid size-6 shrink-0 place-items-center rounded">
                                    <Scale className="size-3" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      Trọng số
                                    </div>
                                    <div className="text-accent truncate font-mono font-bold">
                                      &times;{criterion.weight ?? 1}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 rounded border border-slate-200/80 bg-slate-50/50 p-2">
                                  <span className="grid size-6 shrink-0 place-items-center rounded bg-amber-50 text-amber-700">
                                    <Hash className="size-3" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      Điểm mặc định
                                    </div>
                                    <div className="truncate font-mono font-bold text-amber-900">
                                      {criterion.fallbackScore ?? 0} đ
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 rounded border border-slate-200/80 bg-slate-50/50 p-2">
                                  <span className="grid size-6 shrink-0 place-items-center rounded bg-emerald-50 text-emerald-700">
                                    <FileCheck className="size-3" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      Minh chứng
                                    </div>
                                    <div className="truncate font-bold text-slate-800">
                                      {criterion.allowMultipleEvidence
                                        ? 'Nộp nhiều tệp'
                                        : 'Tối đa 1 tệp'}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 rounded border border-slate-200/80 bg-slate-50/50 p-2">
                                  <span className="bg-accent-soft text-accent grid size-6 shrink-0 place-items-center rounded">
                                    <Tag className="size-3" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      Tính chất
                                    </div>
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
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {previewStudentCriterion && (
        <CriterionPreviewDialog
          criterion={previewStudentCriterion}
          onClose={() => setPreviewStudentCriterion(null)}
        />
      )}
    </>
  );
}
