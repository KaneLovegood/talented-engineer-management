'use client';

import type { ReactNode } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionScoringConfig,
  LinearRule,
  MatrixCell,
  ScoringMethod,
  TierRule,
} from '@/features/scoring/types/scoring.types';

const METHOD_LABELS: Record<ScoringMethod, string> = {
  TIERS: 'Theo mốc',
  LINEAR: 'Theo bước',
  MATRIX: 'Kết hợp hai điều kiện',
};

function readNumber(value: number | null | undefined): number | undefined {
  if (value === undefined || value === null || String(value).trim() === '') {
    return undefined;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function formatTierCondition(tier: TierRule): string {
  const option = tier.optionValue?.trim();
  if (option) {
    return `Lựa chọn “${option}”`;
  }

  const min = readNumber(tier.min);
  const max = readNumber(tier.max);
  if (min !== undefined && max !== undefined) {
    const start = tier.minInclusive === false ? 'Trên' : 'Từ';
    const end = tier.maxInclusive ? 'đến' : 'đến dưới';
    return `${start} ${min} ${end} ${max}`;
  }
  if (min !== undefined) {
    return tier.minInclusive === false ? `Trên ${min}` : `Từ ${min} trở lên`;
  }
  if (max !== undefined) {
    return tier.maxInclusive ? `Tối đa ${max}` : `Dưới ${max}`;
  }
  return 'Mọi giá trị';
}

function formatPoints(value: number): string {
  return `${value > 0 ? '+' : ''}${value} điểm`;
}

function ScoreValue({ value }: { value: number }) {
  const color = value < 0 ? 'text-danger' : value > 0 ? 'text-accent' : 'text-fg';
  return (
    <span className={`font-semibold whitespace-nowrap tabular-nums ${color}`}>
      {formatPoints(value)}
    </span>
  );
}

function RulesNotice({ children }: { children: string }) {
  return <p className="text-fg-muted py-2 text-sm">{children}</p>;
}

function RuleLine({ condition, children }: { condition: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 py-1.5 text-sm">
      <dt className="text-fg [overflow-wrap:anywhere]">{condition}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function TierRules({ tiers }: { tiers: TierRule[] }) {
  if (tiers.length === 0) {
    return <RulesNotice>Chưa thiết lập mốc tính điểm.</RulesNotice>;
  }

  return (
    <dl className="divide-line/60 divide-y">
      {tiers.map((tier, index) => (
        <RuleLine key={index} condition={formatTierCondition(tier)}>
          <ScoreValue value={Number(tier.score) || 0} />
        </RuleLine>
      ))}
    </dl>
  );
}

function LinearRules({ rule }: { rule?: LinearRule | null }) {
  if (!rule) {
    return <RulesNotice>Chưa thiết lập cách tính điểm theo bước.</RulesNotice>;
  }

  const threshold = readNumber(rule.threshold) ?? 0;
  const baseScore = readNumber(rule.baseScore) ?? 0;
  const unitSize = readNumber(rule.unitSize) ?? 1;
  const pointsPerUnit = readNumber(rule.pointsPerUnit) ?? 0;
  const bonusThreshold = readNumber(rule.bonusThreshold);
  const bonusScore = readNumber(rule.bonusScore);
  const cap = readNumber(rule.cap) ?? 0;
  return (
    <dl className="divide-line/60 divide-y">
      <RuleLine condition={`Từ mốc ${threshold}`}>
        <ScoreValue value={baseScore} />
      </RuleLine>
      <RuleLine condition={`Mỗi ${unitSize} vượt mốc`}>
        <ScoreValue value={pointsPerUnit} />
      </RuleLine>
      {bonusThreshold !== undefined && bonusScore !== undefined && (
        <RuleLine condition={`Thưởng từ mốc ${bonusThreshold}`}>
          <ScoreValue value={bonusScore} />
        </RuleLine>
      )}
      {cap > 0 && (
        <RuleLine condition="Điểm tối đa">
          <span className="text-fg font-medium whitespace-nowrap tabular-nums">{cap} điểm</span>
        </RuleLine>
      )}
    </dl>
  );
}

function formatMatrixRuleLabel(axis: MatrixCell['row']): string {
  const option = axis.optionValue?.trim();
  if (option) {
    return option;
  }

  const min = readNumber(axis.min);
  const max = readNumber(axis.max);
  const bounds = [];
  if (min !== undefined) {
    bounds.push(`${axis.minInclusive === false ? '>' : '≥'} ${min}`);
  }
  if (max !== undefined) {
    bounds.push(`${axis.maxInclusive === false ? '<' : '≤'} ${max}`);
  }
  return bounds.join(' và ') || 'Mọi giá trị';
}

function formatMatrixCondition(cell: MatrixCell, field: string, secondaryField: string): string {
  const row = formatMatrixRuleLabel(cell.row);
  const column = formatMatrixRuleLabel(cell.column);
  const rowIsOption = Boolean(cell.row.optionValue?.trim());
  const columnIsOption = Boolean(cell.column.optionValue?.trim());
  if (rowIsOption && !columnIsOption) {
    return `${row} · ${column}`;
  }
  if (columnIsOption && !rowIsOption) {
    return `${column} · ${row}`;
  }
  return `${field}: ${row} · ${secondaryField}: ${column}`;
}

function MatrixRules({
  cells,
  field,
  secondaryField,
}: {
  cells: MatrixCell[];
  field: string;
  secondaryField: string;
}) {
  if (cells.length === 0) {
    return <RulesNotice>Chưa có dữ liệu bảng tra hai điều kiện.</RulesNotice>;
  }

  const rows = new Map<string, Map<string, number>>();
  const columns = new Set<string>();
  let populatedCount = 0;
  for (const cell of cells) {
    const rowLabel = formatMatrixRuleLabel(cell.row);
    const columnLabel = formatMatrixRuleLabel(cell.column);
    const row = rows.get(rowLabel) ?? new Map<string, number>();
    if (!row.has(columnLabel)) {
      populatedCount += 1;
    }
    row.set(columnLabel, Number(cell.score) || 0);
    rows.set(rowLabel, row);
    columns.add(columnLabel);
  }

  if (rows.size * columns.size >= populatedCount * 2) {
    return (
      <dl className="divide-line/60 divide-y">
        {cells.map((cell, index) => (
          <RuleLine key={index} condition={formatMatrixCondition(cell, field, secondaryField)}>
            <ScoreValue value={Number(cell.score) || 0} />
          </RuleLine>
        ))}
      </dl>
    );
  }

  return (
    <div
      role="region"
      aria-label={`Bảng tra điểm theo ${field} và ${secondaryField}`}
      tabIndex={0}
      className="focus-visible:ring-accent/50 relative isolate max-h-90 max-w-full overflow-auto focus-visible:ring-2 focus-visible:ring-inset"
    >
      <table className="text-fg w-full border-separate border-spacing-0 text-left text-sm">
        <thead className="text-fg-muted text-xs">
          <tr>
            <th
              scope="col"
              className="border-line bg-surface sticky top-0 left-0 z-20 w-28 max-w-28 border-r border-b px-3 py-2.5 font-medium [overflow-wrap:anywhere]"
            >
              <span className="block">{field}</span>
              <span className="mt-0.5 block font-normal">× {secondaryField}</span>
            </th>
            {[...columns].map((column) => (
              <th
                key={column}
                scope="col"
                className="border-line bg-surface sticky top-0 z-10 min-w-24 border-b px-4 py-2.5 text-right font-medium [overflow-wrap:anywhere]"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].map(([label, row]) => (
            <tr key={label}>
              <th
                scope="row"
                className="border-line/60 bg-surface sticky left-0 w-28 max-w-28 border-r border-b px-3 py-2.5 font-medium [overflow-wrap:anywhere]"
              >
                {label}
              </th>
              {[...columns].map((column) => {
                const score = row.get(column);
                return (
                  <td key={column} className="border-line/60 border-b px-4 py-2.5 text-right">
                    {score === undefined ? (
                      <span className="text-fg-muted">—</span>
                    ) : (
                      <ScoreValue value={score} />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CriterionScoringSummary({
  inputSchema = [],
  scoring,
}: {
  inputSchema?: AchievementAttributeField[];
  scoring?: CriterionScoringConfig | null;
}) {
  const groups = scoring?.groups ?? [];
  const fieldLabel = (key: string) =>
    inputSchema.find((field) => field.key.toUpperCase() === key.toUpperCase())?.label ?? key;

  return (
    <div className="divide-line min-w-0 divide-y">
      {groups.length === 0 && (
        <RulesNotice>Chưa có quy tắc tính điểm tự động cho tiêu chí này.</RulesNotice>
      )}
      {groups.map((group, index) => {
        const field = fieldLabel(group.fieldKey);
        const secondaryField = fieldLabel(group.secondaryFieldKey ?? '');
        return (
          <section key={group.id || index} className="py-1.5">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 pb-1">
              <h4 className="text-fg min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
                {field}
              </h4>
              <span className="text-fg-muted text-xs">{METHOD_LABELS[group.method]}</span>
            </header>
            {group.method === 'TIERS' && <TierRules tiers={group.tiers ?? []} />}
            {group.method === 'LINEAR' && <LinearRules rule={group.linear} />}
            {group.method === 'MATRIX' && (
              <MatrixRules
                cells={group.matrix ?? []}
                field={field}
                secondaryField={secondaryField}
              />
            )}
            {group.disqualifyIfUnmatched && (
              <p className="border-line/60 text-danger border-t pt-1.5 text-xs font-medium">
                Không khớp điều kiện: 0 điểm (loại)
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
