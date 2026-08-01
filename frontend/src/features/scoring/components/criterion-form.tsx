"use client";

import {
  AlertCircle,
  Eye,
  LoaderCircle,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useController, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";

import { validateCriterion } from "../scoring-validator";
import type {
  CriterionInput,
  EvaluationCriterion,
  RuleType,
  ScoringRuleInput,
} from "../scoring.types";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";
const labelClass =
  "mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]";
const helperClass = "mt-1.5 block text-xs leading-4 text-[#62656f]";

const emptyRule = (metricCode = ""): ScoringRuleInput => ({
  ruleType: "NUMERIC_RANGE",
  metricCode,
  minValue: undefined,
  minInclusive: true,
  maxValue: undefined,
  maxInclusive: true,
  convertedScore: 0,
});

function initialValue(criterion: EvaluationCriterion | null): CriterionInput {
  if (!criterion) {
    return {
      code: "",
      name: "",
      description: "",
      maxScore: Number.NaN,
      weight: 1,
      fallbackScore: Number.NaN,
      rules: [emptyRule()],
    };
  }
  return {
    code: criterion.code,
    name: criterion.name,
    description: criterion.description,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    fallbackScore: criterion.fallbackScore,
    rules: criterion.rules.map((rule) => ({
      ruleType: rule.ruleType,
      metricCode: rule.metricCode,
      minValue: rule.minValue ?? undefined,
      minInclusive: rule.minInclusive ?? undefined,
      maxValue: rule.maxValue ?? undefined,
      maxInclusive: rule.maxInclusive ?? undefined,
      categoryValue: rule.categoryValue ?? undefined,
      convertedScore: rule.convertedScore,
    })),
  };
}

function suggestCriterionCode(name: string): string {
  const normalized = name
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");

  if (!normalized) return "";
  const code = /^[A-Z]/.test(normalized) ? normalized : `TC_${normalized}`;
  return code.slice(0, 80).replace(/_+$/g, "");
}

function formatValue(value: number | undefined): string {
  return value !== undefined && Number.isFinite(value) ? String(value) : "chưa nhập";
}

function describeRule(rule: ScoringRuleInput): string {
  const metric = rule.metricCode.trim() || "Dữ liệu đầu vào";
  const score = Number.isFinite(rule.convertedScore)
    ? `${rule.convertedScore} điểm`
    : "chưa nhập điểm";

  if (rule.ruleType === "NUMERIC_RANGE") {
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

  const matchedValue = rule.categoryValue?.trim() || "chưa nhập giá trị";
  return rule.ruleType === "EXACT_VALUE"
    ? `${metric}: bằng “${matchedValue}” nhận ${score}.`
    : `${metric}: thuộc danh mục “${matchedValue}” nhận ${score}.`;
}

export function CriterionForm({
  criterion,
  onCancel,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  onCancel: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const {
    control,
    formState: { isSubmitting: isSaving },
    handleSubmit,
  } = useForm<{ criterion: CriterionInput }>({
    defaultValues: { criterion: initialValue(criterion) },
  });
  const {
    field: { onChange: setControlledValue, value },
  } = useController({ control, name: "criterion" });
  const [codeIsManual, setCodeIsManual] = useState(Boolean(criterion));
  const [showValidation, setShowValidation] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const issues = useMemo(() => validateCriterion(value), [value]);
  const invalidRows = showValidation
    ? new Set(issues.flatMap((issue) => issue.ruleIndexes))
    : new Set<number>();

  function setValue(
    nextValue:
      | CriterionInput
      | ((current: CriterionInput) => CriterionInput),
  ) {
    setControlledValue(
      typeof nextValue === "function" ? nextValue(value) : nextValue,
    );
  }

  function updateName(name: string) {
    setValue((current) => ({
      ...current,
      name,
      code: codeIsManual ? current.code : suggestCriterionCode(name),
    }));
  }

  function regenerateCode() {
    setCodeIsManual(false);
    setValue((current) => ({ ...current, code: suggestCriterionCode(current.name) }));
  }

  function patchRule(index: number, patch: Partial<ScoringRuleInput>) {
    setValue((current) => ({
      ...current,
      rules: current.rules.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    }));
  }

  const submit = handleSubmit(async ({ criterion: submittedValue }) => {
    if (!submittedValue.name.trim()) {
      setSubmitError("Vui lòng nhập tên tiêu chí.");
      return;
    }
    if (!submittedValue.code.trim()) {
      setSubmitError("Chưa có mã tiêu chí hợp lệ. Hãy nhập tên hoặc tạo lại mã.");
      return;
    }
    if (issues.length) {
      setShowValidation(true);
      setSubmitError("Hãy xử lý các nội dung cần điều chỉnh trước khi lưu.");
      return;
    }
    setSubmitError(null);
    try {
      await onSave(
        {
          ...submittedValue,
          code: submittedValue.code.trim(),
          name: submittedValue.name.trim(),
          description: submittedValue.description.trim(),
          rules: submittedValue.rules.map((rule) => ({
            ...rule,
            metricCode: rule.metricCode.trim(),
            categoryValue: rule.categoryValue?.trim(),
          })),
        },
        criterion?.id,
      );
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    }
  });

  return (
    <form
      onSubmit={submit}
      className="rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-4 rounded-t-xl border-b border-[#e0e3e6] bg-white px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold">
            {criterion ? "Chỉnh sửa tiêu chí" : "Thêm tiêu chí đánh giá"}
          </h2>
          <p className="mt-1 text-[13px] text-[#434651]">
            Khai báo dữ liệu đầu vào và các mức điểm. Hệ thống sẽ kiểm tra khoảng trống, chồng lấn và giá trị trùng.
          </p>
        </div>
        <button
          type="button"
          aria-label="Đóng biểu mẫu"
          onClick={onCancel}
          className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>

      <div className="space-y-6 p-5">
        <section aria-labelledby="criterion-general-title">
          <div>
            <h3 id="criterion-general-title" className="font-semibold">
              Thông tin tiêu chí
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Tên là thông tin chính; mã dùng để nhận diện ổn định khi sao chép và tính điểm.
            </p>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
            <Field
              label="TÊN TIÊU CHÍ *"
              helper="Dùng tên dễ hiểu với người cấu hình và người xem kết quả."
            >
              <input
                autoFocus={!criterion}
                value={value.name}
                onChange={(event) => updateName(event.target.value)}
                placeholder="Ví dụ: Điểm trung bình tích lũy"
                className={fieldClass}
              />
            </Field>

            <div>
              <label htmlFor="criterion-code" className={labelClass}>
                MÃ TIÊU CHÍ *
              </label>
              <div className="flex gap-2">
                <input
                  id="criterion-code"
                  value={value.code}
                  onChange={(event) => {
                    setCodeIsManual(true);
                    setValue({
                      ...value,
                      code: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""),
                    });
                  }}
                  placeholder="Tự tạo từ tên"
                  className={fieldClass}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={regenerateCode}
                  className="h-10 shrink-0 px-3"
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  Tạo lại
                </Button>
              </div>
              <span className={helperClass}>
                Hệ thống đề xuất từ tên; bạn vẫn có thể sửa trước khi lưu.
              </span>
            </div>

            <label className="lg:col-span-2">
              <span className={labelClass}>MÔ TẢ</span>
              <textarea
                value={value.description}
                onChange={(event) => setValue({ ...value, description: event.target.value })}
                rows={2}
                placeholder="Mô tả dữ liệu được xét hoặc ý nghĩa của tiêu chí"
                className={`${fieldClass} h-auto py-2`}
              />
            </label>
          </div>
        </section>

        <section
          aria-labelledby="criterion-score-title"
          className="border-t border-[#e0e3e6] pt-5"
        >
          <div>
            <h3 id="criterion-score-title" className="font-semibold">
              Giới hạn chấm điểm
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Các điểm quy đổi phải nằm trong giới hạn của tiêu chí.
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field
              label="ĐIỂM TỐI ĐA *"
              helper="Giới hạn cao nhất của một quy tắc."
            >
              <NumberInput
                value={value.maxScore}
                onChange={(maxScore) => setValue({ ...value, maxScore })}
                placeholder="Ví dụ: 10"
              />
            </Field>
            <Field label="TRỌNG SỐ *" helper="Hệ số áp dụng khi tổng hợp điểm.">
              <NumberInput
                value={value.weight}
                onChange={(weight) => setValue({ ...value, weight })}
              />
            </Field>
            <Field
              label="ĐIỂM KHI KHÔNG KHỚP *"
              helper="Áp dụng khi không có quy tắc nào bên dưới khớp."
            >
              <NumberInput
                value={value.fallbackScore}
                onChange={(fallbackScore) => setValue({ ...value, fallbackScore })}
                placeholder="Ví dụ: 0"
              />
            </Field>
          </div>
        </section>

        <section
          aria-labelledby="criterion-rules-title"
          className="border-t border-[#e0e3e6] pt-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 id="criterion-rules-title" className="font-semibold">
                Quy tắc quy đổi
              </h3>
              <p className="mt-1 text-[13px] text-[#62656f]">
                Mỗi quy tắc xác định một giá trị hoặc khoảng dữ liệu và số điểm tương ứng.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const lastMetricCode = value.rules.at(-1)?.metricCode ?? "";
                setValue({ ...value, rules: [...value.rules, emptyRule(lastMetricCode)] });
              }}
              className="shrink-0"
            >
              <Plus aria-hidden="true" /> Thêm mức điểm
            </Button>
          </div>

          <div className="mt-4 grid gap-3">
            {value.rules.map((rule, index) => (
              <RuleRow
                key={index}
                index={index}
                invalid={invalidRows.has(index)}
                rule={rule}
                onChange={(patch) => patchRule(index, patch)}
                onDelete={() =>
                  setValue({
                    ...value,
                    rules: value.rules.filter((_, ruleIndex) => ruleIndex !== index),
                  })
                }
              />
            ))}
          </div>

          {showValidation && issues.length > 0 ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#93000a]"
            >
              <p className="flex items-center gap-2 font-semibold">
                <AlertCircle aria-hidden="true" className="size-4" /> Cần điều chỉnh
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {issues.map((issue, index) => (
                  <li key={`${issue.type}-${index}`}>{issue.message}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <RulePreview value={value} />
      </div>

      <footer className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-xl border-t border-[#e0e3e6] bg-[#f7f9fc] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-5">
          {submitError ? (
            <p role="alert" className="text-sm text-[#ba1a1a]">
              {submitError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4">
            Hủy
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
            className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
          >
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {isSaving ? "Đang lưu..." : "Lưu tiêu chí"}
          </Button>
        </div>
      </footer>
    </form>
  );
}

function RuleRow({
  index,
  invalid,
  rule,
  onChange,
  onDelete,
}: {
  index: number;
  invalid: boolean;
  rule: ScoringRuleInput;
  onChange: (patch: Partial<ScoringRuleInput>) => void;
  onDelete: () => void;
}) {
  const boundary = `${rule.minInclusive ? "1" : "0"}${rule.maxInclusive ? "1" : "0"}`;
  return (
    <article
      className={`rounded-xl border p-4 ${
        invalid ? "border-[#ba1a1a] bg-[#fff8f7]" : "border-[#d5d8df] bg-[#f7f9fc]"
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
          <Field label="DỮ LIỆU ĐẦU VÀO" helper="Ví dụ: GPA, CONDUCT_SCORE">
            <input
              value={rule.metricCode}
              onChange={(event) =>
                onChange({
                  metricCode: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ""),
                })
              }
              placeholder="Nhập mã dữ liệu"
              className={fieldClass}
            />
          </Field>
        </div>

        <div className="xl:col-span-3">
          <Field label="CÁCH SO KHỚP">
            <select
              value={rule.ruleType}
              onChange={(event) => {
                const ruleType = event.target.value as RuleType;
                onChange(
                  ruleType === "NUMERIC_RANGE"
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
                        categoryValue: "",
                        convertedScore: rule.convertedScore,
                      },
                );
              }}
              className={fieldClass}
            >
              <option value="NUMERIC_RANGE">Khoảng giá trị</option>
              <option value="CATEGORY_MATCH">Khớp danh mục</option>
              <option value="EXACT_VALUE">Giá trị chính xác</option>
            </select>
          </Field>
        </div>

        {rule.ruleType === "NUMERIC_RANGE" ? (
          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2 xl:col-span-4">
            <Field label="TỪ">
              <NumberInput
                value={rule.minValue}
                onChange={(minValue) => onChange({ minValue })}
              />
            </Field>
            <Field label="ĐẾN">
              <NumberInput
                value={rule.maxValue}
                onChange={(maxValue) => onChange({ maxValue })}
              />
            </Field>
            <Field label="TÍNH BIÊN">
              <select
                value={boundary}
                onChange={(event) =>
                  onChange({
                    minInclusive: event.target.value[0] === "1",
                    maxInclusive: event.target.value[1] === "1",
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
              label={rule.ruleType === "EXACT_VALUE" ? "GIÁ TRỊ CẦN KHỚP" : "DANH MỤC CẦN KHỚP"}
            >
              <input
                value={rule.categoryValue ?? ""}
                onChange={(event) => onChange({ categoryValue: event.target.value })}
                placeholder={rule.ruleType === "EXACT_VALUE" ? "Ví dụ: 3.5" : "Ví dụ: SCOPUS_Q1"}
                className={fieldClass}
              />
            </Field>
          </div>
        )}

        <div className="xl:col-span-2">
          <Field label="ĐIỂM NHẬN ĐƯỢC">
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

function RulePreview({ value }: { value: CriterionInput }) {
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

      {value.rules.length > 0 ? (
        <ol className="mt-3 grid gap-2 text-[13px] text-[#273142] sm:grid-cols-2">
          {value.rules.map((rule, index) => (
            <li key={index} className="rounded-lg bg-white px-3 py-2">
              <span className="font-semibold text-[#002b6b]">{index + 1}.</span>{" "}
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
        Khi không có quy tắc phù hợp: {formatValue(value.fallbackScore)} điểm.
      </p>
    </aside>
  );
}

function Field({
  children,
  helper,
  label,
}: {
  children: React.ReactNode;
  helper?: string;
  label: string;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
      {helper ? <span className={helperClass}>{helper}</span> : null}
    </label>
  );
}

function NumberInput({
  onChange,
  placeholder,
  value,
}: {
  onChange: (value: number) => void;
  placeholder?: string;
  value: number | undefined;
}) {
  return (
    <input
      type="number"
      step="any"
      value={value !== undefined && Number.isFinite(value) ? value : ""}
      onChange={(event) =>
        onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))
      }
      placeholder={placeholder}
      className={fieldClass}
    />
  );
}
