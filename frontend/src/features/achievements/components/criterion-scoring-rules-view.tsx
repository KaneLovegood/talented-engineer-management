'use client';

import {
  Award,
  BookOpen,
  Calendar,
  FileText,
  Grid3X3,
  Hash,
  Layers,
  ListChecks,
  ListFilter,
  Scale,
  Sliders,
  Sparkles,
  Type,
} from 'lucide-react';
import React from 'react';

import type {
  AchievementAttributeField,
  ActiveCycleCriterion,
} from '@/features/achievements/types/achievement.types';
import type { ScoringGroup, ScoringMethod } from '@/features/scoring/types/scoring.types';

const FIELD_TYPE_LABELS: Record<string, string> = {
  date: 'Ngày tháng',
  number: 'Kiểu số',
  select: 'Danh sách chọn',
  text: 'Văn bản ngắn',
  textarea: 'Văn bản dài',
};

const getMethodLabel = (method: ScoringMethod): string => {
  switch (method) {
    case 'TIERS':
      return 'Phân bậc / Bậc thang điểm';
    case 'LINEAR':
      return 'Công thức tính tuyến tính';
    case 'MATRIX':
      return 'Ma trận kết hợp 2 chiều';
    default:
      return method;
  }
};

function formatTierCondition(t: {
  max?: number;
  maxInclusive?: boolean;
  min?: number;
  minInclusive?: boolean;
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

function formatAxisLabel(axis: { max?: number; min?: number; optionValue?: string }): string {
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

function formatValidationBounds(val?: {
  integer?: boolean;
  max?: number;
  maxLength?: number;
  min?: number;
  minLength?: number;
  step?: number;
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

function getFieldIcon(type: AchievementAttributeField['type']) {
  switch (type) {
    case 'number':
      return <Hash className="size-3.5 text-[#395ca5]" />;
    case 'date':
      return <Calendar className="size-3.5 text-[#0b6b3e]" />;
    case 'select':
      return <ListFilter className="size-3.5 text-[#d97706]" />;
    case 'textarea':
      return <FileText className="size-3.5 text-[#62656f]" />;
    default:
      return <Type className="size-3.5 text-[#002b6b]" />;
  }
}

export function CriterionScoringRulesView({ criterion }: { criterion: ActiveCycleCriterion }) {
  const fields = criterion.inputSchema ?? [];
  const groups = criterion.scoring?.groups ?? [];
  const matrixGroups = groups.filter((g) => g.method === 'MATRIX');
  const maxScore =
    criterion.maxScore ??
    (criterion.pointsDescription ? Number(criterion.pointsDescription) : undefined);
  const weight = criterion.weight ?? 1;
  const fallbackScore = criterion.fallbackScore ?? 0;

  const getFieldLabel = (key: string) => {
    return fields.find((f) => f.key.toUpperCase() === key.toUpperCase())?.label ?? key;
  };

  const getFieldGroups = (fieldKey: string) => {
    return groups.filter(
      (g) => g.method !== 'MATRIX' && g.fieldKey.toUpperCase() === fieldKey.toUpperCase(),
    );
  };

  const hasScoringGroups = groups.length > 0;
  const hasSpecialConfig =
    Boolean(criterion.gpaConfig) ||
    Boolean(criterion.creditConfig) ||
    Boolean(criterion.professionalTrainingConfig);

  return (
    <div className="animate-in fade-in space-y-4 pt-2 text-xs duration-200">
      {/* 1. Header Overview & Score Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50/70 to-indigo-50/40 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {maxScore !== undefined && !isNaN(maxScore) && maxScore > 0 && (
            <span className="shadow-3xs inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-bold text-[#002b6b]">
              <Award className="size-3.5 text-[#002b6b]" />
              Điểm tối đa: {maxScore} điểm
            </span>
          )}

          {weight !== undefined && !isNaN(weight) && weight !== 1 && (
            <span className="shadow-3xs inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700">
              <Scale className="size-3.5 text-slate-500" />
              Trọng số: &times;{weight}
            </span>
          )}

          {fallbackScore > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
              Điểm mặc định: {fallbackScore} đ
            </span>
          )}

          <span
            className={`rounded-lg px-2.5 py-1 font-bold ${
              criterion.isMandatory
                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {criterion.isMandatory ? 'Tiêu chuẩn bắt buộc' : 'Tiêu chuẩn tùy chọn (cộng thêm)'}
          </span>
        </div>

        {criterion.allowMultipleEvidence !== undefined && (
          <span className="text-[11px] font-medium text-slate-500">
            {criterion.allowMultipleEvidence
              ? '✓ Cho phép nộp nhiều tệp minh chứng'
              : '✓ Tối đa 1 tệp minh chứng'}
          </span>
        )}
      </div>

      {/* Description / Policy Note */}
      {(criterion.description || criterion.condition) && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 leading-relaxed text-slate-700">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-500" />
            <div className="space-y-1">
              <p className="font-semibold text-slate-900">Quy định &amp; Hướng dẫn:</p>
              <p className="text-slate-600">{criterion.description || criterion.condition}</p>
            </div>
          </div>
        </div>
      )}

      {/* 2. Concrete Scoring Rules */}
      {hasScoringGroups ? (
        <div className="shadow-3xs space-y-3 rounded-xl border border-blue-200/80 bg-white p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              <ListChecks className="size-4 text-[#002b6b]" />
              Bảng quy tắc chấm điểm chi tiết ({groups.length} nhóm quy tắc)
            </h5>
            <span className="text-[11px] text-slate-400">Tự động đối soát &amp; chấm điểm</span>
          </div>

          {/* Fields and direct rule mappings */}
          <div className="space-y-3">
            {fields.map((field, fIdx) => {
              const fieldGroups = getFieldGroups(field.key);
              if (fieldGroups.length === 0) {
                return null;
              }

              return (
                <div
                  key={field.key}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="grid size-5 place-items-center rounded bg-blue-100 text-[11px] font-bold text-[#002b6b]">
                        {fIdx + 1}
                      </span>
                      <span className="font-bold text-slate-900">{field.label}</span>
                      <span className="text-[11px] text-slate-500">
                        ({FIELD_TYPE_LABELS[field.type] || field.type})
                      </span>
                    </div>
                  </div>

                  {/* Rules for this field */}
                  <div className="space-y-2">
                    {fieldGroups.map((group) => (
                      <RuleGroupCard key={group.id} group={group} />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Unbound or general rules if any */}
            {groups
              .filter(
                (g) =>
                  g.method !== 'MATRIX' &&
                  !fields.some((f) => f.key.toUpperCase() === g.fieldKey.toUpperCase()),
              )
              .map((group) => (
                <RuleGroupCard key={group.id} group={group} />
              ))}
          </div>

          {/* Matrix Scoring Rules */}
          {matrixGroups.length > 0 && (
            <div className="space-y-3 pt-2">
              <h6 className="flex items-center gap-1.5 text-xs font-bold text-[#002b6b] uppercase">
                <Grid3X3 className="size-3.5 text-[#002b6b]" />
                Ma trận tính điểm kết hợp ({matrixGroups.length})
              </h6>

              {matrixGroups.map((group) => (
                <div
                  key={group.id}
                  className="shadow-3xs rounded-xl border border-blue-200/80 bg-white p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2 font-bold text-[#002b6b]">
                      <span>{getFieldLabel(group.fieldKey)}</span>
                      <span className="text-slate-400">&times;</span>
                      <span>{getFieldLabel(group.secondaryFieldKey ?? '')}</span>
                    </div>
                    {group.disqualifyIfUnmatched && (
                      <span className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Không khớp ma trận: 0đ (Loại)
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
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                        >
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <span className="font-semibold">{rowText}</span>
                            <span className="text-slate-400">&times;</span>
                            <span className="font-semibold">{colText}</span>
                          </div>
                          <span
                            className={`font-bold ${score > 0 ? 'text-[#002b6b]' : score < 0 ? 'text-rose-600' : 'text-slate-500'}`}
                          >
                            {score > 0 ? `+${score}` : score} điểm
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : hasSpecialConfig ? (
        /* Special System Config (GPA / Credits / Training) */
        <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/40 p-4">
          <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#002b6b] uppercase">
            <ListChecks className="size-4" /> Quy chế tính điểm chuẩn hóa
          </h5>

          {criterion.gpaConfig && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  GPA tối thiểu yêu cầu
                </span>
                <span className="mt-0.5 block text-sm font-bold text-[#002b6b]">
                  &ge; {criterion.gpaConfig.minimumGpa} (Thang điểm {criterion.gpaConfig.scale})
                </span>
              </div>
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Điểm sàn cơ sở
                </span>
                <span className="mt-0.5 block text-sm font-bold text-emerald-700">
                  +{criterion.gpaConfig.baseScore} điểm
                </span>
              </div>
              {criterion.gpaConfig.pointsPerIncrement > 0 && (
                <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3 sm:col-span-2">
                  <span className="block text-[11px] font-semibold text-slate-500">
                    Cộng điểm lũy tiến
                  </span>
                  <span className="mt-0.5 block text-xs font-bold text-indigo-900">
                    Mỗi +{criterion.gpaConfig.gpaIncrement} điểm GPA &rarr; cộng thêm +
                    {criterion.gpaConfig.pointsPerIncrement} điểm (tối đa{' '}
                    {criterion.gpaConfig.maximumGpa})
                  </span>
                </div>
              )}
            </div>
          )}

          {criterion.creditConfig && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Số tín chỉ tích lũy tối thiểu
                </span>
                <span className="mt-0.5 block text-sm font-bold text-[#002b6b]">
                  &ge; {criterion.creditConfig.minimumPassedCredits} tín chỉ
                </span>
              </div>
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Quy định nợ tín chỉ
                </span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900">
                  {criterion.creditConfig.allowFailedCredits
                    ? `Cho phép nợ tối đa ${criterion.creditConfig.allowedFailedCredits ?? 0} tín chỉ`
                    : 'Không nợ môn / 0 tín chỉ không đạt'}
                </span>
              </div>
            </div>
          )}

          {criterion.professionalTrainingConfig && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Thời lượng tối thiểu
                </span>
                <span className="mt-0.5 block text-sm font-bold text-[#002b6b]">
                  &ge; {criterion.professionalTrainingConfig.minimumDurationHours} giờ đào tạo
                </span>
              </div>
              <div className="shadow-3xs rounded-lg border border-blue-200/80 bg-white p-3">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Hình thức công nhận
                </span>
                <span className="mt-0.5 block text-sm font-bold text-slate-900">
                  {[
                    criterion.professionalTrainingConfig.allowOffline
                      ? 'Trực tiếp (Offline)'
                      : null,
                    criterion.professionalTrainingConfig.allowOnline ? 'Trực tuyến (Online)' : null,
                  ]
                    .filter(Boolean)
                    .join(' / ') || 'Tất cả hình thức'}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* 3. Input Fields to Submit */}
      {fields.length > 0 && (
        <div className="shadow-3xs space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
          <h5 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-800 uppercase">
            <BookOpen className="size-3.5 text-[#002b6b]" />
            Các thông tin sinh viên cần kê khai ({fields.length} trường)
          </h5>

          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map((f) => {
              const valBounds = formatValidationBounds(f.validation);
              return (
                <div
                  key={f.key}
                  className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      {getFieldIcon(f.type)}
                      <span>{f.label}</span>
                      {f.required && <span className="text-rose-600">*</span>}
                    </div>
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      {FIELD_TYPE_LABELS[f.type] || f.type}
                    </span>
                  </div>

                  {f.placeholder && (
                    <p className="mt-1 truncate text-[11px] text-slate-500 italic">
                      Gợi ý: {f.placeholder}
                    </p>
                  )}

                  {f.options && f.options.length > 0 && (
                    <p className="mt-1 truncate text-[11px] text-slate-600">
                      Lựa chọn: {f.options.join(', ')}
                    </p>
                  )}

                  {valBounds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {valBounds.map((b, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Evidence Requirement Box */}
      <div className="shadow-3xs space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5">
        <h5 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-800 uppercase">
          <FileText className="size-3.5 text-[#002b6b]" />
          Hồ sơ minh chứng cần nộp
        </h5>
        <p className="pl-5 leading-relaxed text-slate-700">
          {criterion.evidence ||
            'Nộp các văn bản, giấy chứng nhận hoặc bảng điểm hợp lệ có dấu xác nhận.'}
        </p>
        <p className="pt-0.5 pl-5 text-[11px] text-slate-500">
          {criterion.requiresStudentSelection
            ? '✓ Sinh viên tự tải tệp minh chứng lên Kho thành tích để đối chiếu khi nộp hồ sơ.'
            : '✓ Dữ liệu do IUH tự động liên kết và đối soát, sinh viên không cần tải tệp thủ công.'}
        </p>
      </div>
    </div>
  );
}

function RuleGroupCard({ group }: { group: ScoringGroup }) {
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
    <div className="shadow-3xs rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#002b6b]">
          {group.method === 'TIERS' && <Layers className="size-3.5 text-[#395ca5]" />}
          {group.method === 'LINEAR' && <Sliders className="size-3.5 text-[#395ca5]" />}
          <span>{getMethodLabel(group.method)}</span>
        </div>

        {group.disqualifyIfUnmatched && (
          <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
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
                  className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50/50 px-2.5 py-1.5"
                >
                  <span className="text-[11px] font-medium text-slate-800">{condition}</span>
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
            <div className="rounded-md border border-slate-200 bg-slate-50/50 p-2">
              <div className="text-[10px] text-slate-400 uppercase">Mốc khởi điểm</div>
              <div className="text-[11px] font-bold text-[#002b6b]">
                Từ mốc &ge; {threshold} &rarr; +{baseScore} điểm
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50/50 p-2">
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
