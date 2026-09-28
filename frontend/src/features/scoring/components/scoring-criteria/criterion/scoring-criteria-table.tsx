'use client';

import {
  ArrowRight,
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
  MoreVertical,
  Pencil,
  Scale,
  Sliders,
  Tag,
  Trash2,
  Type,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type {
  EvaluationCriterion,
  ScoringGroup,
  ScoringMethod,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';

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
  const hasMin = min !== undefined && !Number.isNaN(min);
  const hasMax = max !== undefined && !Number.isNaN(max);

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
    !Number.isNaN(rawBonusThreshold) &&
    !Number.isNaN(rawBonusScore);

  const rawCap =
    lin?.cap !== undefined && lin?.cap !== null && String(lin.cap) !== ''
      ? Number(lin.cap)
      : undefined;
  const hasCap = rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0;

  return (
    <div className="rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#EAEAEA] pb-2">
        <div className="flex items-center gap-1.5 font-medium text-stone-800">
          {group.method === 'TIERS' && <Layers className="size-3.5 text-stone-400" />}
          {group.method === 'LINEAR' && <Sliders className="size-3.5 text-stone-400" />}
          <span>Quy tắc: {getMethodLabel(group.method)}</span>
        </div>

        {group.disqualifyIfUnmatched && (
          <span className="rounded-full border border-[#F5C2C4]/50 bg-[#FDEBEC] px-2 py-0.5 text-[10px] font-medium text-[#9F2F2D]">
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
                  className="flex items-center justify-between rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1.5"
                >
                  <span className="text-[11px] font-medium text-stone-700">{condition}</span>
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      score < 0 ? 'text-[#9F2F2D]' : 'text-stone-900'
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
            <div className="rounded-md border border-[#EAEAEA] bg-white p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                Mốc khởi điểm
              </div>
              <div className="text-[11px] font-bold text-stone-900">
                Từ mốc &ge; {threshold} &rarr; +{baseScore} đ
              </div>
            </div>

            <div className="rounded-md border border-[#EAEAEA] bg-white p-2.5">
              <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                Tăng theo bước
              </div>
              <div className="text-[11px] font-bold text-stone-900">
                Mỗi +{unitSize} đơn vị &rarr; +{pointsPerUnit} đ
              </div>
            </div>

            {hasBonus && (
              <div className="rounded-md border border-[#EAEAEA] bg-white p-2.5">
                <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                  Điểm thưởng thêm
                </div>
                <div className="text-[11px] font-bold text-[#346538]">
                  Vượt &ge; {rawBonusThreshold} &rarr; +{rawBonusScore} đ
                </div>
              </div>
            )}

            {hasCap && (
              <div className="rounded-md border border-[#EAEAEA] bg-white p-2.5">
                <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                  Trần tối đa
                </div>
                <div className="text-[11px] font-bold text-stone-700">Tối đa {rawCap} đ</div>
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
  onPreview?: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriteriaTable({
  criteria,
  isBusy,
  isEditable,
  onDelete,
  onEdit,
  onPreview,
}: ScoringCriteriaTableProps) {
  const { canDelete, canUpdate } = useRbac();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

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
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] table-fixed border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-[#EAEAEA] bg-[#FBFBFA] text-[11px] font-medium tracking-wider text-stone-500 uppercase">
            <tr>
              <th scope="col" className="w-14 px-3 py-3 text-center">
                STT
              </th>
              <th scope="col" className="w-[42%] px-5 py-3 text-left">
                Tiêu chí
              </th>
              <th scope="col" className="w-28 px-5 py-3 text-right whitespace-nowrap">
                Điểm tối đa
              </th>
              <th scope="col" className="w-24 px-4 py-3 text-center whitespace-nowrap">
                Trọng số
              </th>
              <th scope="col" className="w-32 px-4 py-3 text-center whitespace-nowrap">
                Minh chứng
              </th>
              <th scope="col" className="w-20 px-4 py-3 pr-5 text-right whitespace-nowrap">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0EE]">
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
                return fields.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key;
              };

              const rowBgClass = isExpanded
                ? 'bg-[#F7F6F3]/70'
                : 'bg-white hover:bg-[#FBFBFA] transition-colors';

              return (
                <React.Fragment key={criterion.id}>
                  <tr className={rowBgClass}>
                    {/* STT */}
                    <td className="px-3 py-4 text-center align-middle font-mono text-xs font-medium text-stone-400 tabular-nums">
                      {index + 1}
                    </td>

                    {/* Tiêu chí */}
                    <td className="px-5 py-4 align-middle">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleExpand(criterion.id)}
                            title={isExpanded ? 'Nhấn để thu gọn' : 'Nhấn để xem chi tiết quy tắc'}
                            className="cursor-pointer text-left font-medium text-stone-900 transition-colors hover:text-stone-600"
                          >
                            {criterion.name}
                          </button>
                          {criterion.isMandatory ? (
                            <span className="inline-flex items-center rounded-full border border-[#F5C2C4]/50 bg-[#FDEBEC] px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-[#9F2F2D]">
                              Bắt buộc
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-[#E5E5E2]/60 bg-[#F4F4F2] px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-[#60605E]">
                              Không bắt buộc
                            </span>
                          )}
                        </div>
                        {criterion.description && (
                          <p
                            className="line-clamp-1 text-xs text-stone-500"
                            title={criterion.description}
                          >
                            {criterion.description}
                          </p>
                        )}
                      </div>
                    </td>

                    {/* Điểm tối đa */}
                    <td className="px-5 py-4 text-right align-middle whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-stone-900 tabular-nums sm:text-sm">
                        {criterion.maxScore}{' '}
                        <span className="font-sans text-xs font-normal text-stone-400">đ</span>
                      </span>
                    </td>

                    {/* Trọng số */}
                    <td className="px-4 py-4 text-center align-middle whitespace-nowrap">
                      <span className="font-mono text-xs font-medium text-stone-700 tabular-nums sm:text-sm">
                        {criterion.weight ?? 1}
                      </span>
                    </td>

                    {/* Minh chứng */}
                    <td className="px-4 py-4 text-center align-middle whitespace-nowrap">
                      <span className="inline-flex items-center justify-center rounded-full border border-[#E5E5E2]/70 bg-[#F4F4F2] px-3 py-0.5 text-[11px] font-medium tracking-wide text-[#4A4A48]">
                        {criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp'}
                      </span>
                    </td>

                    {/* Thao tác (Kebab Dropdown Menu) */}
                    <td className="px-4 py-4 pr-5 text-right align-middle whitespace-nowrap">
                      <div className="flex items-center justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            type="button"
                            aria-label={`Thao tác tiêu chí ${criterion.name}`}
                            title="Thao tác"
                            className="grid size-8 cursor-pointer place-items-center rounded-md text-stone-400 transition-colors outline-none hover:bg-stone-100 hover:text-stone-700 focus-visible:ring-1 focus-visible:ring-stone-400"
                          >
                            <MoreVertical className="size-4" aria-hidden="true" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent side="bottom" align="end" className="w-52 p-1">
                            <DropdownMenuItem onClick={() => toggleExpand(criterion.id)}>
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="size-4 shrink-0 text-stone-500" />
                                  <span>Thu gọn chi tiết</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="size-4 shrink-0 text-stone-500" />
                                  <span>Xem chi tiết quy tắc</span>
                                </>
                              )}
                            </DropdownMenuItem>

                            <DropdownMenuItem
                              onClick={() =>
                                onPreview
                                  ? onPreview(criterion)
                                  : openCriterionPreviewFromCriterion(criterion)
                              }
                            >
                              <Eye className="size-4 shrink-0 text-stone-500" />
                              <span>Xem trước &amp; tính điểm</span>
                            </DropdownMenuItem>

                            {isEditable && (canUpdate('CRITERIA') || canDelete('CRITERIA')) && (
                              <DropdownMenuSeparator />
                            )}

                            {isEditable && canUpdate('CRITERIA') && (
                              <DropdownMenuItem disabled={isBusy} onClick={() => onEdit(criterion)}>
                                <Pencil className="size-4 shrink-0 text-stone-500" />
                                <span>Chỉnh sửa tiêu chí</span>
                              </DropdownMenuItem>
                            )}

                            {isEditable && canDelete('CRITERIA') && (
                              <DropdownMenuItem
                                destructive
                                disabled={isBusy}
                                onClick={() => onDelete(criterion.id)}
                              >
                                <Trash2 className="size-4 shrink-0" />
                                <span>Xóa tiêu chí</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>

                  {/* Expandable Detail Sub-row */}
                  {isExpanded && (
                    <tr className="bg-[#FBFBFA]">
                      <td colSpan={6} className="border-t border-[#EAEAEA] px-6 py-5">
                        <div className="space-y-4">
                          {/* 1. Fields & Associated Scoring Rules */}
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <FileText className="size-4 text-stone-500" />
                              <h4 className="text-xs font-medium tracking-wider text-stone-600 uppercase">
                                Trường nộp thông tin &amp; Quy tắc ({fields.length} trường)
                              </h4>
                            </div>

                            {fields.length === 0 ? (
                              <p className="rounded-lg border border-dashed border-[#EAEAEA] bg-white p-4 text-center text-xs text-stone-400">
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
                                      className="rounded-lg border border-[#EAEAEA] bg-white p-4"
                                    >
                                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F0F0EE] pb-3">
                                        <div className="flex items-center gap-2.5">
                                          <span className="grid size-5 place-items-center rounded bg-[#F4F4F2] font-mono text-[10px] font-medium text-stone-600">
                                            {fIdx + 1}
                                          </span>
                                          <div className="flex items-center gap-1.5 font-medium text-stone-900">
                                            {f.type === 'number' && (
                                              <Hash className="size-3.5 text-stone-400" />
                                            )}
                                            {f.type === 'date' && (
                                              <Calendar className="size-3.5 text-stone-400" />
                                            )}
                                            {f.type === 'select' && (
                                              <ListFilter className="size-3.5 text-stone-400" />
                                            )}
                                            {f.type === 'textarea' && (
                                              <FileText className="size-3.5 text-stone-400" />
                                            )}
                                            {(!f.type || f.type === 'text') && (
                                              <Type className="size-3.5 text-stone-400" />
                                            )}
                                            <span className="text-xs font-semibold text-stone-900">
                                              {f.label}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                          <span className="rounded-full border border-[#E5E5E2]/60 bg-[#F4F4F2] px-2.5 py-0.5 text-[10px] font-medium text-stone-600">
                                            {typeLabel}
                                          </span>
                                          {f.required ? (
                                            <span className="rounded-full border border-[#F5C2C4]/50 bg-[#FDEBEC] px-2.5 py-0.5 text-[10px] font-medium text-[#9F2F2D]">
                                              Bắt buộc
                                            </span>
                                          ) : (
                                            <span className="rounded-full border border-[#E5E5E2]/40 bg-[#F4F4F2] px-2.5 py-0.5 text-[10px] text-stone-500">
                                              Tùy chọn
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                                        {f.placeholder && (
                                          <span className="italic">
                                            Gợi ý: &ldquo;{f.placeholder}&rdquo;
                                          </span>
                                        )}
                                        {f.options && f.options.length > 0 && (
                                          <span>
                                            <strong className="font-medium text-stone-700">
                                              Tùy chọn:
                                            </strong>{' '}
                                            {f.options.join(', ')}
                                          </span>
                                        )}
                                        {valDetails.length > 0 && (
                                          <span className="text-stone-600">
                                            <strong className="font-medium text-stone-700">
                                              Giới hạn:
                                            </strong>{' '}
                                            {valDetails.join(' • ')}
                                          </span>
                                        )}
                                      </div>

                                      <div className="mt-3 space-y-1.5">
                                        <div className="flex items-center gap-1 text-[11px] font-medium text-stone-700">
                                          <ArrowRight className="size-3 text-stone-400" />
                                          <span>Cơ chế tính điểm cho trường này:</span>
                                        </div>

                                        {associatedGroups.length === 0 ? (
                                          <div className="rounded-lg border border-dashed border-[#EAEAEA] bg-[#FBFBFA] p-2.5 text-xs text-stone-500">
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
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <Grid3X3 className="size-4 text-stone-500" />
                                <h4 className="text-xs font-medium tracking-wider text-stone-600 uppercase">
                                  Quy tắc Bảng tra kết hợp ({matrixGroups.length} nhóm)
                                </h4>
                              </div>

                              {matrixGroups.map((group) => (
                                <div
                                  key={group.id}
                                  className="rounded-lg border border-[#EAEAEA] bg-white p-4"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0EE] pb-2.5 text-xs">
                                    <div className="flex items-center gap-2">
                                      <span className="grid size-5 place-items-center rounded bg-[#F4F4F2] text-stone-700">
                                        <Grid3X3 className="size-3" />
                                      </span>
                                      <span className="font-semibold text-stone-900">
                                        {getFieldLabel(group.fieldKey)} &times;{' '}
                                        {getFieldLabel(group.secondaryFieldKey ?? '')}
                                      </span>
                                      <span className="rounded-full border border-[#E5E5E2]/60 bg-[#F4F4F2] px-2.5 py-0.5 text-[10px] font-medium text-stone-600">
                                        Bảng tra 2 điều kiện
                                      </span>
                                    </div>

                                    {group.disqualifyIfUnmatched && (
                                      <span className="rounded-full border border-[#F5C2C4]/50 bg-[#FDEBEC] px-2 py-0.5 text-[10px] font-medium text-[#9F2F2D]">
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
                                          className="flex items-center justify-between rounded-md border border-[#EAEAEA] bg-[#FBFBFA] px-2.5 py-1.5 text-xs"
                                        >
                                          <div className="flex items-center gap-1.5 font-medium text-stone-700">
                                            <span>{rowText}</span>
                                            <span className="text-stone-300">&times;</span>
                                            <span>{colText}</span>
                                          </div>
                                          <span className="font-mono font-bold text-stone-900">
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
                          <div className="rounded-lg border border-[#EAEAEA] bg-white p-4">
                            <div className="mb-3 flex items-center gap-2">
                              <FileCheck className="size-4 text-stone-500" />
                              <h4 className="text-xs font-medium tracking-wider text-stone-600 uppercase">
                                Cấu hình đánh giá &amp; Minh chứng tiêu chí
                              </h4>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                              <div className="flex items-center gap-2.5 rounded-md border border-[#EAEAEA] bg-[#FBFBFA] p-2.5">
                                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-[#EAEAEA] bg-white text-stone-700">
                                  <Scale className="size-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                                    Trọng số
                                  </div>
                                  <div className="truncate font-mono font-bold text-stone-900">
                                    {criterion.weight ?? 1}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 rounded-md border border-[#CDE3CD]/60 bg-[#EDF3EC] p-2.5">
                                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-[#B9DDB9] bg-white text-[#346538]">
                                  <FileCheck className="size-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[10px] font-medium tracking-wider text-[#346538]/70 uppercase">
                                    Minh chứng
                                  </div>
                                  <div className="truncate font-medium text-[#346538]">
                                    {criterion.allowMultipleEvidence
                                      ? 'Nộp nhiều tệp'
                                      : 'Tối đa 1 tệp'}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 rounded-md border border-[#EAEAEA] bg-[#FBFBFA] p-2.5">
                                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-[#EAEAEA] bg-white text-stone-700">
                                  <Tag className="size-3.5" />
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[10px] font-medium tracking-wider text-stone-400 uppercase">
                                    Tính chất
                                  </div>
                                  <div
                                    className={`truncate font-medium ${
                                      criterion.isMandatory ? 'text-[#9F2F2D]' : 'text-stone-700'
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
    </>
  );
}
