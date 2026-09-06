'use client';

import { AlertCircle, Hash, ListFilter, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringRuleInput } from '@/features/scoring/types/scoring.types';

const fieldClass =
  'h-9 w-full rounded-md border border-[#c4c6d2] bg-white px-2.5 text-xs text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20';

export function CustomCriterionRulesEditor({
  fields,
  onChange,
  rules,
  scoringMetricCodes,
}: {
  fields: AchievementAttributeField[];
  onChange: (rules: ScoringRuleInput[]) => void;
  rules: ScoringRuleInput[];
  scoringMetricCodes: Set<string>;
}) {
  const scoredFields = useMemo(() => {
    return fields.filter(
      (f) =>
        (scoringMetricCodes.has(f.mapsTo ?? f.key) || f.scoring?.mode === 'AUTO') &&
        (f.type === 'number' || f.type === 'select'),
    );
  }, [fields, scoringMetricCodes]);

  const manualFields = useMemo(() => {
    return fields.filter((f) => f.scoring?.mode === 'MANUAL');
  }, [fields]);

  const rulesByMetric = useMemo(() => {
    const map = new Map<string, ScoringRuleInput[]>();
    for (const rule of rules) {
      const list = map.get(rule.metricCode) ?? [];
      list.push(rule);
      map.set(rule.metricCode, list);
    }
    return map;
  }, [rules]);

  const validationIssues = useMemo(() => {
    const issues: string[] = [];

    scoredFields.forEach((field) => {
      const metricCode = field.mapsTo ?? field.key;
      const fieldRules = rulesByMetric.get(metricCode) ?? [];

      if (field.type === 'number') {
        const ranges = fieldRules
          .filter((r) => r.ruleType === 'NUMERIC_RANGE')
          .map((r) => ({
            min: r.minValue ?? -Infinity,
            minInc: r.minInclusive !== false,
            max: r.maxValue ?? Infinity,
            maxInc: Boolean(r.maxInclusive),
            score: r.convertedScore,
          }));

        // Check inverted
        ranges.forEach((rng, idx) => {
          if (rng.min > rng.max) {
            issues.push(`Trường "${field.label}": Mức điểm #${idx + 1} có giá trị từ lớn hơn đến.`);
          }
        });

        // Check overlaps
        for (let i = 0; i < ranges.length; i++) {
          for (let j = i + 1; j < ranges.length; j++) {
            const r1 = ranges[i]!;
            const r2 = ranges[j]!;
            const overlaps =
              r1.min < r2.max &&
              r2.min < r1.max &&
              !(r1.max === r2.min && (!r1.maxInc || !r2.minInc)) &&
              !(r2.max === r1.min && (!r2.maxInc || !r1.minInc));
            if (overlaps) {
              issues.push(
                `Trường "${field.label}": Mức điểm #${i + 1} và #${j + 1} có khoảng số chồng lấn nhau.`,
              );
            }
          }
        }
      } else if (field.type === 'select') {
        const seenOptions = new Set<string>();
        fieldRules.forEach((r, idx) => {
          if (!r.categoryValue) {
            issues.push(`Trường "${field.label}": Mức điểm #${idx + 1} chưa chọn giá trị.`);
          } else if (seenOptions.has(r.categoryValue.toLowerCase())) {
            issues.push(`Trường "${field.label}": Giá trị "${r.categoryValue}" bị trùng lặp.`);
          } else {
            seenOptions.add(r.categoryValue.toLowerCase());
          }
        });
      }
    });

    return issues;
  }, [scoredFields, rulesByMetric]);

  const handleAddRule = (field: AchievementAttributeField) => {
    const metricCode = field.mapsTo ?? field.key;
    const newRule: ScoringRuleInput =
      field.type === 'number'
        ? {
            metricCode,
            ruleType: 'NUMERIC_RANGE',
            minValue: 0,
            minInclusive: true,
            maxValue: 10,
            maxInclusive: false,
            convertedScore: 1,
          }
        : {
            metricCode,
            ruleType: 'CATEGORY_MATCH',
            categoryValue: field.options?.[0] ?? '',
            convertedScore: 1,
          };
    onChange([...rules, newRule]);
  };

  const handlePatchRule = (globalIndex: number, patch: Partial<ScoringRuleInput>) => {
    const next = rules.map((r, i) => (i === globalIndex ? { ...r, ...patch } : r));
    onChange(next);
  };

  const handleDeleteRule = (globalIndex: number) => {
    const next = rules.filter((_, i) => i !== globalIndex);
    onChange(next);
  };

  if (scoredFields.length === 0 && manualFields.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#fcfdff] p-5 text-center text-xs text-[#747782]">
        Chưa có ô thông tin nào được bật <strong>"Dùng để chấm điểm"</strong>.
        <br />
        Hãy quay lại bước cấu hình trường để bật chấm điểm cho các trường cần đánh giá.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h4 className="text-sm font-bold text-[#191c1e]">Quy tắc tính điểm tiêu chí</h4>
        <p className="text-xs text-[#62656f]">
          Trong một thành tích, điểm các ô được cộng dồn, hệ thống lấy thành tích được duyệt có điểm
          cao nhất và chặn tại điểm tối đa của tiêu chí.
        </p>
      </div>

      {validationIssues.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-xs text-[#93000a]"
        >
          <div className="flex items-center gap-1.5 font-bold">
            <AlertCircle className="size-4 shrink-0" />
            <span>Cần điều chỉnh quy tắc:</span>
          </div>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
            {validationIssues.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-4">
        {scoredFields.map((field) => {
          const metricCode = field.mapsTo ?? field.key;
          const fieldRuleEntries = rules
            .map((rule, idx) => ({ rule, globalIndex: idx }))
            .filter((item) => item.rule.metricCode === metricCode);

          return (
            <div
              key={field.key}
              className="rounded-xl border border-[#e0e3e6] bg-white p-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0f2f5] pb-3">
                <div className="flex items-center gap-2">
                  {field.type === 'number' ? (
                    <Hash className="size-4 text-[#395ca5]" />
                  ) : (
                    <ListFilter className="size-4 text-[#d97706]" />
                  )}
                  <span className="text-xs font-bold text-[#191c1e]">{field.label}</span>
                  <span className="rounded bg-[#f2f4f7] px-2 py-0.5 text-[10px] font-medium text-[#434651]">
                    {field.type === 'number' ? 'Chấm theo khoảng số' : 'Chấm theo lựa chọn'}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleAddRule(field)}
                  className="h-8 border-[#395ca5]/50 text-xs font-medium text-[#002b6b] hover:bg-[#e9efff]/60"
                >
                  <Plus className="mr-1 size-3" /> Thêm mức điểm
                </Button>
              </div>

              {fieldRuleEntries.length === 0 ? (
                <div className="py-4 text-center text-xs text-[#747782]">
                  Chưa có mức điểm nào cho ô này. Nhấn <strong>Thêm mức điểm</strong> để cấu hình.
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {fieldRuleEntries.map(({ globalIndex, rule }, localIdx) => (
                    <div
                      key={globalIndex}
                      className="flex flex-wrap items-center gap-2 rounded-lg bg-[#f7f9fc] p-2.5 text-xs"
                    >
                      <span className="w-5 font-bold text-[#747782]">#{localIdx + 1}</span>

                      {field.type === 'number' ? (
                        <>
                          <span className="text-[#62656f]">Từ:</span>
                          <div className="flex w-24 items-center">
                            <input
                              type="number"
                              value={rule.minValue ?? ''}
                              onChange={(e) =>
                                handlePatchRule(globalIndex, {
                                  minValue: e.target.value !== '' ? Number(e.target.value) : undefined,
                                })
                              }
                              className={fieldClass}
                              placeholder="Min"
                            />
                          </div>
                          <label className="flex items-center gap-1 text-[11px] text-[#434651]">
                            <input
                              type="checkbox"
                              checked={rule.minInclusive !== false}
                              onChange={(e) =>
                                handlePatchRule(globalIndex, { minInclusive: e.target.checked })
                              }
                              className="size-3.5 rounded"
                            />
                            lấy cả mốc
                          </label>

                          <span className="ml-2 text-[#62656f]">Đến:</span>
                          <div className="flex w-24 items-center">
                            <input
                              type="number"
                              value={rule.maxValue ?? ''}
                              onChange={(e) =>
                                handlePatchRule(globalIndex, {
                                  maxValue: e.target.value !== '' ? Number(e.target.value) : undefined,
                                })
                              }
                              className={fieldClass}
                              placeholder="Max"
                            />
                          </div>
                          <label className="flex items-center gap-1 text-[11px] text-[#434651]">
                            <input
                              type="checkbox"
                              checked={Boolean(rule.maxInclusive)}
                              onChange={(e) =>
                                handlePatchRule(globalIndex, { maxInclusive: e.target.checked })
                              }
                              className="size-3.5 rounded"
                            />
                            lấy cả mốc
                          </label>
                        </>
                      ) : (
                        <>
                          <span className="text-[#62656f]">Khi chọn:</span>
                          <select
                            value={rule.categoryValue ?? ''}
                            onChange={(e) =>
                              handlePatchRule(globalIndex, { categoryValue: e.target.value })
                            }
                            className={`${fieldClass} max-w-xs`}
                          >
                            <option value="">-- Chọn lựa chọn --</option>
                            {(field.options ?? []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </>
                      )}

                      <span className="ml-auto text-[#62656f]">Điểm:</span>
                      <div className="w-20">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={rule.convertedScore}
                          onChange={(e) =>
                            handlePatchRule(globalIndex, {
                              convertedScore: Number(e.target.value) || 0,
                            })
                          }
                          className={`${fieldClass} font-bold text-[#002b6b]`}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteRule(globalIndex)}
                        aria-label="Xóa mức điểm"
                        className="grid size-7 place-items-center rounded text-[#ba1a1a] hover:bg-[#ffdad6]"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {manualFields.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="border-t border-[#e0e3e6] pt-4">
              <h5 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Các trường người duyệt chấm tay ({manualFields.length})
              </h5>
              <p className="mt-0.5 text-[11px] text-[#62656f]">
                Các trường này không áp dụng công thức tự động mà sẽ do người duyệt cho điểm trực tiếp theo hướng dẫn khi thẩm định hồ sơ.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {manualFields.map((field) => (
                <div
                  key={field.key}
                  className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 text-xs text-[#191c1e]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#002b6b]">{field.label}</span>
                    <span className="rounded bg-amber-200 px-2 py-0.5 font-bold text-amber-900">
                      Tối đa {field.scoring?.maxScore ?? 0} điểm
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#434651]">
                    <strong>Hướng dẫn chấm:</strong> {field.scoring?.guidance || '(Chưa có hướng dẫn)'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

