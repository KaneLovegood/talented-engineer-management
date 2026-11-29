'use client';

import { AlertCircle } from 'lucide-react';
import { useMemo } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import type { MatrixAxis, MatrixCell } from '@/features/scoring/types/scoring.types';

import { TiersEditor } from './tiers-editor';

interface MatrixEditorProps {
  availableSecondaryFields: AchievementAttributeField[];
  matrix: MatrixCell[];
  onChange: (secondaryFieldKey: string | null, matrix: MatrixCell[]) => void;
  primaryField: AchievementAttributeField;
  secondaryFieldKey: string | null;
}

export function MatrixEditor({
  availableSecondaryFields,
  matrix,
  onChange,
  primaryField,
  secondaryFieldKey,
}: MatrixEditorProps) {
  const secondaryField = useMemo(
    () => availableSecondaryFields.find((f) => f.key === secondaryFieldKey),
    [availableSecondaryFields, secondaryFieldKey],
  );
  const numericField = [primaryField, secondaryField].find((field) => field?.type === 'number');
  const optionField = [primaryField, secondaryField].find((field) => field?.type === 'select');
  const numericAxis = primaryField.type === 'number' ? 'row' : 'column';
  const optionAxis = numericAxis === 'row' ? 'column' : 'row';

  // Generate rows from primary field
  const rows: MatrixAxis[] = useMemo(() => {
    if (primaryField.type === 'select') {
      return (primaryField.options ?? []).map((opt) => ({ optionValue: opt }));
    }
    // If number, extract unique ranges from matrix or default range
    return [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false }];
  }, [primaryField]);

  // Generate cols from secondary field
  const cols: MatrixAxis[] = useMemo(() => {
    if (!secondaryField) {
      return [];
    }
    if (secondaryField.type === 'select') {
      return (secondaryField.options ?? []).map((opt) => ({ optionValue: opt }));
    }
    return [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false }];
  }, [secondaryField]);

  // Map of cells: key = `${rowKey}__${colKey}`
  const cellMap = useMemo(() => {
    const map = new Map<string, number>();
    matrix.forEach((c) => {
      const rk = c.row.optionValue ?? `${c.row.min}_${c.row.max}`;
      const ck = c.column.optionValue ?? `${c.column.min}_${c.column.max}`;
      map.set(`${rk}__${ck}`, c.score);
    });
    return map;
  }, [matrix]);

  const updateCell = (row: MatrixAxis, column: MatrixAxis, score: number) => {
    const rk = row.optionValue ?? `${row.min}_${row.max}`;
    const ck = column.optionValue ?? `${column.min}_${column.max}`;
    const nextMatrix = matrix.filter((c) => {
      const crk = c.row.optionValue ?? `${c.row.min}_${c.row.max}`;
      const cck = c.column.optionValue ?? `${c.column.min}_${c.column.max}`;
      return !(crk === rk && cck === ck);
    });
    nextMatrix.push({ row, column, score });
    onChange(secondaryFieldKey, nextMatrix);
  };

  const axisLabel = (axis: MatrixAxis): string => {
    if (axis.optionValue !== undefined) {
      return axis.optionValue;
    }
    const hasMin = axis.min !== undefined && Number.isFinite(axis.min);
    const hasMax = axis.max !== undefined && Number.isFinite(axis.max);
    if (hasMin && hasMax) {
      const left = axis.minInclusive !== false ? '[' : '(';
      const right = axis.maxInclusive ? ']' : ')';
      return `${left}${axis.min}, ${axis.max}${right}`;
    }
    if (hasMin && !hasMax) {
      return axis.minInclusive === false ? `> ${axis.min}` : `≥ ${axis.min}`;
    }
    if (!hasMin && hasMax) {
      return axis.maxInclusive ? `≤ ${axis.max}` : `< ${axis.max}`;
    }
    return 'Tất cả';
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-fg-muted text-xs font-medium">Kết hợp thêm với quy tắc:</span>
        <select
          value={secondaryFieldKey ?? ''}
          onChange={(e) => onChange(e.target.value || null, matrix)}
          className="border-line/80 bg-surface text-fg focus:border-accent h-8 cursor-pointer rounded-md border px-2.5 text-xs font-medium outline-none"
        >
          <option value="">-- Chọn quy tắc kết hợp --</option>
          {availableSecondaryFields.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {!secondaryField && (
        <div className="bg-warn-soft text-warn border-warn/25 flex items-center gap-2 rounded-lg border p-3 text-xs">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Chọn thêm một quy tắc khác (ví dụ: Vai trò, Hạng giải) để lập bảng tra điểm theo 2 điều
            kiện.
          </span>
        </div>
      )}

      {secondaryField && cols.length === 0 && (
        <p className="text-warn text-xs italic">
          Quy tắc kết hợp chưa có lựa chọn hoặc thang số nào. Hãy thêm đáp án ở quy tắc đó trước.
        </p>
      )}

      {numericField && optionField && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="table-header-brand bg-slate-50 text-slate-600">
              <tr>
                <th scope="col" className="p-3">
                  {optionField.label}
                </th>
                <th scope="col" className="p-3">
                  Khoảng {numericField.label} và điểm cộng
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(optionField.options ?? []).map((option) => (
                <tr key={option}>
                  <th scope="row" className="p-3 align-top font-semibold">
                    {option}
                  </th>
                  <td className="min-w-96 p-3">
                    <fieldset aria-label={`Khoảng điểm ${option}`}>
                      <TiersEditor
                        field={numericField}
                        tiers={matrix
                          .filter((cell) => cell[optionAxis].optionValue === option)
                          .map((cell) => ({
                            ...cell[numericAxis],
                            maxInclusive: cell[numericAxis].maxInclusive !== false,
                            mode:
                              !Number.isFinite(cell[numericAxis].min) &&
                              !Number.isFinite(cell[numericAxis].max)
                                ? 'all'
                                : undefined,
                            score: cell.score,
                          }))}
                        onChange={(tiers) => {
                          const cells = tiers.map(
                            ({ min, max, minInclusive, maxInclusive, score }) => {
                              const range = { min, max, minInclusive, maxInclusive };
                              return {
                                row: numericAxis === 'row' ? range : { optionValue: option },
                                column: numericAxis === 'column' ? range : { optionValue: option },
                                score,
                              };
                            },
                          );
                          onChange(secondaryFieldKey, [
                            ...matrix.filter((cell) => cell[optionAxis].optionValue !== option),
                            ...cells,
                          ]);
                        }}
                      />
                    </fieldset>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {secondaryField && cols.length > 0 && !(numericField && optionField) && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="table-header-brand bg-slate-50 text-slate-600">
              <tr>
                <th className="sticky left-0 border-r border-b border-slate-200 bg-slate-50 p-2 font-semibold">
                  {primaryField.label} \ {secondaryField.label}
                </th>
                {cols.map((col, cIdx) => (
                  <th
                    key={cIdx}
                    className="border-b border-slate-200 p-2 text-center font-semibold whitespace-nowrap"
                  >
                    {axisLabel(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="bg-surface">
                  <td className="sticky left-0 border-r border-b border-slate-200 bg-white p-2 font-medium whitespace-nowrap">
                    {axisLabel(row)}
                  </td>
                  {cols.map((col, cIdx) => {
                    const rk = row.optionValue ?? `${row.min}_${row.max}`;
                    const ck = col.optionValue ?? `${col.min}_${col.max}`;
                    const score = cellMap.get(`${rk}__${ck}`) ?? 0;
                    return (
                      <td key={cIdx} className="border-b border-slate-200 p-1.5 text-center">
                        <NumberInput
                          className="mx-auto h-7.5 w-16 rounded border border-slate-200 bg-white text-center font-mono text-xs font-medium text-slate-900 outline-none focus:border-slate-800"
                          value={score}
                          onChange={(val) =>
                            updateCell(
                              row,
                              col,
                              Number.isNaN(val) ? (undefined as unknown as number) : val,
                            )
                          }
                          placeholder="0"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
