import { Eye, Trash2 } from 'lucide-react';

import type {
  CriterionInput,
  CriterionTypeDefinition,
  RuleType,
  ScoringRuleInput,
} from '@/features/scoring/types/scoring.types';

import { Field, fieldClass, NumberInput } from '../../shared/scoring-rule-fields';
import { CreditRegulationPreview } from '../academic/academic-credit-regulation';

export const emptyRule = (
  metricCode = '',
  ruleType: RuleType = 'NUMERIC_RANGE',
): ScoringRuleInput => ({
  ruleType,
  metricCode,
  minValue: undefined,
  minInclusive: true,
  maxValue: undefined,
  maxInclusive: true,
  convertedScore: 0,
});

function formatValue(value: number | undefined): string {
  return value !== undefined && Number.isFinite(value) ? String(value) : 'chưa nhập';
}

function describeRule(rule: ScoringRuleInput): string {
  const metric = rule.metricCode.trim() || 'Dữ liệu đầu vào';
  const score = Number.isFinite(rule.convertedScore)
    ? `${rule.convertedScore} điểm`
    : 'chưa nhập điểm';

  if (rule.ruleType === 'NUMERIC_RANGE') {
    if (
      rule.minValue === undefined ||
      rule.maxValue === undefined ||
      !Number.isFinite(rule.minValue) ||
      !Number.isFinite(rule.maxValue)
    ) {
      return `${metric}: chưa nhập đủ khoảng giá trị.`;
    }
    const lower = rule.minInclusive ? `từ ${rule.minValue}` : `trên ${rule.minValue}`;
    const upper = rule.maxInclusive ? `đến ${rule.maxValue}` : `đến dưới ${rule.maxValue}`;
    return `${metric}: ${lower} ${upper} nhận ${score}.`;
  }

  const matchedValue = rule.categoryValue?.trim() || 'chưa nhập giá trị';
  return rule.ruleType === 'EXACT_VALUE'
    ? `${metric}: bằng “${matchedValue}” nhận ${score}.`
    : `${metric}: thuộc danh mục “${matchedValue}” nhận ${score}.`;
}

export function RuleRow({
  definition,
  index,
  invalid,
  rule,
  onChange,
  onDelete,
}: {
  definition?: CriterionTypeDefinition;
  index: number;
  invalid: boolean;
  rule: ScoringRuleInput;
  onChange: (patch: Partial<ScoringRuleInput>) => void;
  onDelete: () => void;
}) {
  const boundary = `${rule.minInclusive ? '1' : '0'}${rule.maxInclusive ? '1' : '0'}`;
  const selectedMetric = definition?.metrics.find((metric) => metric.code === rule.metricCode);
  const allowedRuleTypes = selectedMetric?.allowedRuleTypes ?? definition?.allowedRuleTypes;
  return (
    <article
      className={`rounded-xl border p-4 ${
        invalid ? 'border-[#ba1a1a] bg-[#fff8f7]' : 'border-[#d5d8df] bg-[#f7f9fc]'
      }`}
    >
      <header className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold">Mức điểm {index + 1}</h4>
          <p className="mt-0.5 text-xs text-[#62656f]">{describeRule(rule)}</p>
        </div>
        <button
          type="button"
          aria-label={`Xóa mức điểm ${index + 1}`}
          onClick={onDelete}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[#93000a] hover:bg-[#ffdad6] focus-visible:ring-3 focus-visible:ring-[#ba1a1a]/30"
        >
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      </header>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-12 xl:items-start">
        <div className="xl:col-span-3">
          <Field
            label="ĐIỀU KIỆN ÁP DỤNG (Bắt buộc)"
            explanation="Chọn dữ liệu đầu vào mà quy tắc này dùng để xác định điểm quy đổi."
            helper={
              definition
                ? 'Dữ liệu hợp lệ của loại tiêu chí đã chọn.'
                : 'Mã dữ liệu của tiêu chí cũ.'
            }
          >
            {definition ? (
              <select
                value={rule.metricCode}
                onChange={(event) => {
                  const metric = definition.metrics.find(
                    (item) => item.code === event.target.value,
                  );
                  const nextRuleType =
                    metric && !metric.allowedRuleTypes.includes(rule.ruleType)
                      ? metric.defaultRuleType
                      : rule.ruleType;
                  onChange({
                    metricCode: event.target.value,
                    ruleType: nextRuleType,
                    minValue: nextRuleType === 'NUMERIC_RANGE' ? rule.minValue : undefined,
                    minInclusive:
                      nextRuleType === 'NUMERIC_RANGE' ? (rule.minInclusive ?? true) : undefined,
                    maxValue: nextRuleType === 'NUMERIC_RANGE' ? rule.maxValue : undefined,
                    maxInclusive:
                      nextRuleType === 'NUMERIC_RANGE' ? (rule.maxInclusive ?? true) : undefined,
                    categoryValue:
                      nextRuleType === 'NUMERIC_RANGE' ? undefined : (rule.categoryValue ?? ''),
                  });
                }}
                className={fieldClass}
              >
                {definition.metrics.map((metric) => (
                  <option key={metric.code} value={metric.code}>
                    {metric.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={rule.metricCode}
                onChange={(event) =>
                  onChange({
                    metricCode: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''),
                  })
                }
                placeholder="Nhập mã dữ liệu"
                className={fieldClass}
              />
            )}
          </Field>
        </div>

        <div className="xl:col-span-3">
          <Field
            label="CÁCH SO KHỚP (Bắt buộc)"
            explanation="Xác định quy tắc so sánh dữ liệu: theo khoảng, theo danh mục hoặc theo giá trị chính xác."
          >
            <select
              value={rule.ruleType}
              onChange={(event) => {
                const ruleType = event.target.value as RuleType;
                onChange(
                  ruleType === 'NUMERIC_RANGE'
                    ? {
                        ...emptyRule(rule.metricCode),
                        convertedScore: rule.convertedScore,
                      }
                    : {
                        ruleType,
                        minValue: undefined,
                        maxValue: undefined,
                        minInclusive: undefined,
                        maxInclusive: undefined,
                        categoryValue: '',
                        convertedScore: rule.convertedScore,
                      },
                );
              }}
              className={fieldClass}
            >
              {!allowedRuleTypes || allowedRuleTypes.includes('NUMERIC_RANGE') ? (
                <option value="NUMERIC_RANGE">Khoảng giá trị</option>
              ) : null}
              {!allowedRuleTypes || allowedRuleTypes.includes('CATEGORY_MATCH') ? (
                <option value="CATEGORY_MATCH">Khớp danh mục</option>
              ) : null}
              {!allowedRuleTypes || allowedRuleTypes.includes('EXACT_VALUE') ? (
                <option value="EXACT_VALUE">Giá trị chính xác</option>
              ) : null}
            </select>
          </Field>
        </div>

        {rule.ruleType === 'NUMERIC_RANGE' ? (
          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2 xl:col-span-4">
            <Field
              label="TỪ (Bắt buộc)"
              explanation="Cận dưới của khoảng dữ liệu được áp dụng cho mức điểm này."
            >
              <NumberInput value={rule.minValue} onChange={(minValue) => onChange({ minValue })} />
            </Field>
            <Field
              label="ĐẾN (Bắt buộc)"
              explanation="Cận trên của khoảng dữ liệu được áp dụng cho mức điểm này."
            >
              <NumberInput value={rule.maxValue} onChange={(maxValue) => onChange({ maxValue })} />
            </Field>
            <Field
              label="TÍNH BIÊN (Bắt buộc)"
              explanation="Chọn có hoặc không tính các giá trị đúng bằng cận dưới và cận trên."
            >
              <select
                value={boundary}
                onChange={(event) =>
                  onChange({
                    minInclusive: event.target.value[0] === '1',
                    maxInclusive: event.target.value[1] === '1',
                  })
                }
                className={fieldClass}
              >
                <option value="10">Gồm cận dưới</option>
                <option value="11">Gồm hai cận</option>
                <option value="00">Không gồm hai cận</option>
                <option value="01">Gồm cận trên</option>
              </select>
            </Field>
          </div>
        ) : (
          <div className="md:col-span-2 xl:col-span-4">
            <Field
              label={
                rule.ruleType === 'EXACT_VALUE'
                  ? 'GIÁ TRỊ CẦN KHỚP (Bắt buộc)'
                  : 'DANH MỤC CẦN KHỚP (Bắt buộc)'
              }
              explanation={
                rule.ruleType === 'EXACT_VALUE'
                  ? 'Giá trị dữ liệu phải trùng chính xác để nhận mức điểm này.'
                  : 'Danh mục dữ liệu cần trùng khớp để nhận mức điểm này.'
              }
            >
              <input
                value={rule.categoryValue ?? ''}
                onChange={(event) => onChange({ categoryValue: event.target.value })}
                placeholder={
                  selectedMetric?.valueHint ??
                  (rule.ruleType === 'EXACT_VALUE'
                    ? 'Nhập giá trị chính xác'
                    : 'Nhập danh mục được công nhận')
                }
                className={fieldClass}
              />
            </Field>
          </div>
        )}

        <div className="xl:col-span-2">
          <Field
            label="ĐIỂM NHẬN ĐƯỢC (Bắt buộc)"
            explanation="Số điểm quy đổi được trao khi dữ liệu đáp ứng điều kiện của quy tắc này."
          >
            <NumberInput
              value={rule.convertedScore}
              onChange={(convertedScore) => onChange({ convertedScore })}
            />
          </Field>
        </div>
      </div>
    </article>
  );
}

export function RulePreview({ value }: { value: CriterionInput }) {
  return (
    <aside
      aria-labelledby="criterion-preview-title"
      aria-live="polite"
      className="rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#d9e2ff] text-[#002b6b]">
          <Eye aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 id="criterion-preview-title" className="text-sm font-semibold text-[#002b6b]">
            Xem trước cách chấm
          </h3>
          <p className="mt-1 text-xs text-[#4f5665]">
            Diễn giải này giúp kiểm tra nhanh cấu hình trước khi lưu.
          </p>
        </div>
      </div>

      {value.creditConfig ? (
        <CreditRegulationPreview config={value.creditConfig} />
      ) : value.rules.length > 0 ? (
        <ol className="mt-3 grid gap-2 text-[13px] text-[#273142] sm:grid-cols-2">
          {value.rules.map((rule, index) => (
            <li key={index} className="rounded-lg bg-white px-3 py-2">
              <span className="font-semibold text-[#002b6b]">{index + 1}.</span>{' '}
              {describeRule(rule)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 rounded-lg bg-white px-3 py-2 text-[13px] text-[#62656f]">
          Chưa có mức điểm. Mọi giá trị sẽ dùng điểm khi không khớp.
        </p>
      )}

      <p className="mt-2 text-[13px] font-medium text-[#273142]">
        {value.creditConfig
          ? 'Điểm được tính theo cấu hình tín chỉ ở trên.'
          : `Khi không có quy tắc phù hợp: ${formatValue(value.fallbackScore)} điểm.`}
      </p>
    </aside>
  );
}
