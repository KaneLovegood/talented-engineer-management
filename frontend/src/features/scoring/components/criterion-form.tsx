"use client";

import { AlertCircle, LoaderCircle, Plus, Save, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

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
const labelClass = "mb-1.5 block text-[12px] font-semibold tracking-[0.05em] text-[#434651]";

const emptyRule = (): ScoringRuleInput => ({
  ruleType: "NUMERIC_RANGE",
  metricCode: "GPA",
  minValue: 0,
  minInclusive: true,
  maxValue: 4,
  maxInclusive: true,
  convertedScore: 0,
});

function initialValue(criterion: EvaluationCriterion | null): CriterionInput {
  if (!criterion) {
    return {
      code: "",
      name: "",
      description: "",
      maxScore: 10,
      weight: 1,
      fallbackScore: 0,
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

export function CriterionForm({
  criterion,
  onCancel,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  onCancel: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const [value, setValue] = useState(() => initialValue(criterion));
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const issues = useMemo(() => validateCriterion(value), [value]);
  const invalidRows = new Set(issues.flatMap((issue) => issue.ruleIndexes));

  function patchRule(index: number, patch: Partial<ScoringRuleInput>) {
    setValue((current) => ({
      ...current,
      rules: current.rules.map((rule, ruleIndex) =>
        ruleIndex === index ? { ...rule, ...patch } : rule,
      ),
    }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!value.code.trim() || !value.name.trim()) {
      setSubmitError("Vui lòng nhập mã và tên tiêu chí.");
      return;
    }
    if (issues.length) {
      setSubmitError("Hãy xử lý các cảnh báo quy tắc trước khi lưu.");
      return;
    }
    setIsSaving(true);
    setSubmitError(null);
    try {
      await onSave(value, criterion?.id);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Không thể lưu tiêu chí.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{criterion ? "Chỉnh sửa tiêu chí" : "Thêm tiêu chí đánh giá"}</h2>
          <p className="mt-1 text-[13px] text-[#434651]">Cấu hình quy tắc quy đổi hoàn toàn bằng dữ liệu, không mã hóa cứng ngưỡng điểm.</p>
        </div>
        <button type="button" aria-label="Đóng biểu mẫu" onClick={onCancel} className="grid size-9 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="MÃ TIÊU CHÍ *">
          <input value={value.code} onChange={(event) => setValue({ ...value, code: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })} placeholder="VD: GPA" className={fieldClass} />
        </Field>
        <Field label="TÊN TIÊU CHÍ *">
          <input value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} className={fieldClass} />
        </Field>
        <Field label="ĐIỂM TỐI ĐA">
          <NumberInput value={value.maxScore} onChange={(maxScore) => setValue({ ...value, maxScore })} />
        </Field>
        <Field label="TRỌNG SỐ">
          <NumberInput value={value.weight} onChange={(weight) => setValue({ ...value, weight })} />
        </Field>
        <Field label="ĐIỂM MẶC ĐỊNH">
          <NumberInput value={value.fallbackScore} onChange={(fallbackScore) => setValue({ ...value, fallbackScore })} />
        </Field>
        <label className="sm:col-span-2 lg:col-span-3">
          <span className={labelClass}>MÔ TẢ</span>
          <textarea value={value.description} onChange={(event) => setValue({ ...value, description: event.target.value })} rows={2} className={`${fieldClass} h-auto py-2`} />
        </label>
      </div>

      <div className="mt-6 border-t border-[#e0e3e6] pt-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold">Quy tắc quy đổi</h3>
            <p className="text-[13px] text-[#434651]">Giá trị ngoài các khoảng đã định nghĩa nhận điểm mặc định.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => setValue({ ...value, rules: [...value.rules, emptyRule()] })}>
            <Plus aria-hidden="true" /> Thêm quy tắc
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
              onDelete={() => setValue({ ...value, rules: value.rules.filter((_, ruleIndex) => ruleIndex !== index) })}
            />
          ))}
        </div>
        {issues.length > 0 && (
          <div role="alert" className="mt-4 rounded-lg border border-[#ffb4ab] bg-[#ffdad6] p-3 text-[13px] text-[#93000a]">
            <p className="flex items-center gap-2 font-semibold"><AlertCircle aria-hidden="true" className="size-4" /> Cần điều chỉnh quy tắc</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue, index) => <li key={`${issue.type}-${index}`}>{issue.message}</li>)}</ul>
          </div>
        )}
      </div>

      {submitError && <p role="alert" className="mt-4 text-sm text-[#ba1a1a]">{submitError}</p>}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} className="h-10 px-4">Hủy</Button>
        <Button type="submit" disabled={isSaving || issues.length > 0} className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]">
          {isSaving ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Save aria-hidden="true" />}
          {isSaving ? "Đang lưu..." : "Lưu tiêu chí"}
        </Button>
      </div>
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
    <div className={`grid gap-3 rounded-lg border p-3 lg:grid-cols-[140px_130px_minmax(260px,1fr)_110px_40px] lg:items-end ${invalid ? "border-[#ba1a1a] bg-[#fff8f7]" : "border-[#c4c6d2] bg-[#f7f9fc]"}`}>
      <Field label={`LOẠI #${index + 1}`}>
        <select
          value={rule.ruleType}
          onChange={(event) => {
            const ruleType = event.target.value as RuleType;
            onChange(ruleType === "NUMERIC_RANGE" ? { ...emptyRule(), metricCode: rule.metricCode } : { ruleType, minValue: undefined, maxValue: undefined, minInclusive: undefined, maxInclusive: undefined, categoryValue: "", convertedScore: rule.convertedScore });
          }}
          className={fieldClass}
        >
          <option value="NUMERIC_RANGE">Khoảng số</option>
          <option value="CATEGORY_MATCH">Danh mục</option>
          <option value="EXACT_VALUE">Giá trị đúng</option>
        </select>
      </Field>
      <Field label="MÃ CHỈ SỐ">
        <input value={rule.metricCode} onChange={(event) => onChange({ metricCode: event.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })} className={fieldClass} />
      </Field>
      {rule.ruleType === "NUMERIC_RANGE" ? (
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_180px]">
          <Field label="CẬN DƯỚI"><NumberInput value={rule.minValue ?? 0} onChange={(minValue) => onChange({ minValue })} /></Field>
          <Field label="CẬN TRÊN"><NumberInput value={rule.maxValue ?? 0} onChange={(maxValue) => onChange({ maxValue })} /></Field>
          <Field label="CÁCH TÍNH BIÊN">
            <select
              value={boundary}
              onChange={(event) => onChange({ minInclusive: event.target.value[0] === "1", maxInclusive: event.target.value[1] === "1" })}
              className={fieldClass}
            >
              <option value="10">Từ X đến dưới Y</option>
              <option value="11">Từ X đến hết Y</option>
              <option value="00">Trên X đến dưới Y</option>
              <option value="01">Trên X đến hết Y</option>
            </select>
          </Field>
        </div>
      ) : (
        <Field label="GIÁ TRỊ KHỚP">
          <input value={rule.categoryValue ?? ""} onChange={(event) => onChange({ categoryValue: event.target.value })} className={fieldClass} />
        </Field>
      )}
      <Field label="ĐIỂM QUY ĐỔI"><NumberInput value={rule.convertedScore} onChange={(convertedScore) => onChange({ convertedScore })} /></Field>
      <button type="button" aria-label={`Xóa quy tắc ${index + 1}`} onClick={onDelete} className="grid size-10 place-items-center rounded-lg text-[#93000a] hover:bg-[#ffdad6] focus-visible:ring-3 focus-visible:ring-[#ba1a1a]/30">
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return <label><span className={labelClass}>{label}</span>{children}</label>;
}

function NumberInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return <input type="number" step="any" value={Number.isFinite(value) ? value : ""} onChange={(event) => onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))} className={fieldClass} />;
}
