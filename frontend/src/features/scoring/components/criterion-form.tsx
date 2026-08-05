"use client";

import {
  AlertCircle,
  ChevronRight,
  Info,
  Eye,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useController, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { criterionCatalogQueryOptions } from "@/features/scoring/hooks/scoring.queries";
import type {
  CriterionInput,
  CriterionTypeDefinition,
  EvaluationCriterion,
  GpaIncrementConfig,
  RuleType,
  ScoringRuleInput,
} from "@/features/scoring/types/scoring.types";
import { validateCriterion } from "@/features/scoring/utils/scoring-validator";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";
const labelClass =
  "text-[12px] font-semibold leading-4 tracking-[0.04em] text-[#434651]";
const labelRowClass = "mb-1.5 flex min-h-4 items-center gap-1.5";
const helperClass = "mt-1.5 block text-xs leading-4 text-[#62656f]";
const CONDUCT_SCORE_MAXIMUM = 100;

const emptyRule = (
  metricCode = "",
  ruleType: RuleType = "NUMERIC_RANGE",
): ScoringRuleInput => ({
  ruleType,
  metricCode,
  minValue: undefined,
  minInclusive: true,
  maxValue: undefined,
  maxInclusive: true,
  convertedScore: 0,
});

function emptyGpaConfig(): GpaIncrementConfig {
  return {
    scale: undefined,
    minimumGpa: Number.NaN,
    maximumGpa: Number.NaN,
    gpaIncrement: Number.NaN,
    baseScore: Number.NaN,
    pointsPerIncrement: Number.NaN,
  };
}

function calculateGpaConfig(config: GpaIncrementConfig | undefined):
  | { error: string }
  | {
      steps: number;
      maximumScore: number;
      nextGpa: number;
      nextScore: number;
    } {
  if (!config || Object.values(config).some((value) => !Number.isFinite(value))) {
    return { error: "Vui lòng nhập đủ cấu hình GPA." };
  }
  if (config.minimumGpa >= config.maximumGpa) {
    return { error: "GPA tối thiểu phải nhỏ hơn GPA tối đa." };
  }
  if (config.gpaIncrement <= 0) {
    return { error: "Đơn vị tăng GPA phải lớn hơn 0." };
  }
  if (config.baseScore < 0 || config.pointsPerIncrement < 0) {
    return { error: "Điểm tại GPA tối thiểu và điểm quy đổi mỗi đơn vị phải là số không âm." };
  }
  const exactSteps = (config.maximumGpa - config.minimumGpa) / config.gpaIncrement;
  const steps = Math.round(exactSteps);
  if (Math.abs(exactSteps - steps) > 0.0000001) {
    return { error: "Khoảng GPA phải chia hết cho đơn vị tăng GPA." };
  }
  return {
    steps,
    maximumScore: Number((config.baseScore + steps * config.pointsPerIncrement).toFixed(4)),
    nextGpa: Number((config.minimumGpa + config.gpaIncrement).toFixed(4)),
    nextScore: Number((config.baseScore + config.pointsPerIncrement).toFixed(4)),
  };
}

interface ConductScoreConfig {
  minimumScore: number;
  bonusScore: number;
  bonusThreshold: number;
  additionalBonus: number;
}

function getConductScoreConfig(value: CriterionInput): ConductScoreConfig {
  const rules = value.rules
    .filter((rule) => rule.metricCode === "CONDUCT_SCORE");
  // The base rule is exclusive at its upper bound when a bonus milestone exists.
  // Do not derive its role from the entered values: an incomplete bonus threshold
  // can temporarily be lower than the minimum score while the user is typing.
  const baseRule = rules.find((rule) => rule.maxInclusive === false) ?? rules[0];
  const bonusRule = rules.find((rule) => rule !== baseRule);

  return {
    minimumScore: baseRule?.minValue ?? Number.NaN,
    bonusScore: baseRule?.convertedScore ?? Number.NaN,
    bonusThreshold: bonusRule?.minValue ?? Number.NaN,
    additionalBonus:
      bonusRule && Number.isFinite(baseRule?.convertedScore)
        ? bonusRule.convertedScore - baseRule.convertedScore
        : Number.NaN,
  };
}

function withConductScoreConfig(
  value: CriterionInput,
  patch: Partial<ConductScoreConfig>,
): CriterionInput {
  const config = { ...getConductScoreConfig(value), ...patch };
  const hasBonusMilestone =
    Number.isFinite(config.bonusThreshold) || Number.isFinite(config.additionalBonus);
  const maximumScore = hasBonusMilestone
    ? config.bonusScore + config.additionalBonus
    : config.bonusScore;
  const baseRule: ScoringRuleInput = {
    ruleType: "NUMERIC_RANGE",
    metricCode: "CONDUCT_SCORE",
    minValue: config.minimumScore,
    minInclusive: true,
    maxValue: hasBonusMilestone ? config.bonusThreshold : CONDUCT_SCORE_MAXIMUM,
    maxInclusive: !hasBonusMilestone,
    convertedScore: config.bonusScore,
  };

  return {
    ...value,
    maxScore: maximumScore,
    fallbackScore: 0,
    gpaConfig: undefined,
    rules: hasBonusMilestone
      ? [
          baseRule,
          {
            ruleType: "NUMERIC_RANGE",
            metricCode: "CONDUCT_SCORE",
            minValue: config.bonusThreshold,
            minInclusive: true,
            maxValue: CONDUCT_SCORE_MAXIMUM,
            maxInclusive: true,
            convertedScore: maximumScore,
          },
        ]
      : [baseRule],
  };
}

function validateConductScoreConfig(value: CriterionInput): string[] {
  const config = getConductScoreConfig(value);
  const issues: string[] = [];
  const hasBonusThreshold = Number.isFinite(config.bonusThreshold);
  const hasAdditionalBonus = Number.isFinite(config.additionalBonus);

  if (Number.isFinite(config.minimumScore) && (
    config.minimumScore < 0 || config.minimumScore >= CONDUCT_SCORE_MAXIMUM
  )) {
    issues.push("Điểm rèn luyện tối thiểu phải từ 0 đến dưới 100.");
  }
  if (hasBonusThreshold !== hasAdditionalBonus) {
    issues.push("Mốc đạt thưởng thêm và điểm rèn luyện thưởng thêm phải được nhập cùng nhau.");
  }
  if (hasBonusThreshold && Number.isFinite(config.minimumScore) && (
    config.bonusThreshold <= config.minimumScore || config.bonusThreshold >= CONDUCT_SCORE_MAXIMUM
  )) {
    issues.push("Mốc đạt thưởng thêm phải lớn hơn điểm tối thiểu và nhỏ hơn 100.");
  }
  if (hasAdditionalBonus && config.additionalBonus < 0) {
    issues.push("Điểm rèn luyện thưởng thêm không được là số âm.");
  }
  return issues;
}

function initialValue(criterion: EvaluationCriterion | null): CriterionInput {
  if (!criterion) {
    return {
      categoryCode: undefined,
      criterionTypeCode: undefined,
      code: "",
      name: "",
      description: "",
      maxScore: Number.NaN,
      weight: Number.NaN,
      fallbackScore: Number.NaN,
      gpaConfig: undefined,
      rules: [],
    };
  }
  return {
    categoryCode: criterion.categoryCode ?? undefined,
    criterionTypeCode: criterion.criterionTypeCode ?? undefined,
    code: criterion.code,
    name: criterion.name,
    description: criterion.description,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    fallbackScore: criterion.fallbackScore,
    gpaConfig: criterion.gpaConfig
      ? {
          ...criterion.gpaConfig,
          scale: criterion.gpaConfig.scale ?? (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4),
        }
      : undefined,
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
  embedded = false,
  existingCriteria,
  onCancel,
  onSave,
}: {
  criterion: EvaluationCriterion | null;
  embedded?: boolean;
  existingCriteria: EvaluationCriterion[];
  onCancel: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const catalogQuery = useQuery(criterionCatalogQueryOptions());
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
  const [showValidation, setShowValidation] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const catalog = catalogQuery.data ?? [];
  const selectedCategory = catalog.find(
    (category) => category.code === value.categoryCode,
  );
  const selectedType = selectedCategory?.criterionTypes.find(
    (criterionType) => criterionType.code === value.criterionTypeCode,
  );
  const isGpaCriterion = selectedType?.code === "GPA";
  const isConductScoreCriterion = selectedType?.code === "CONDUCT_SCORE";
  const gpaCalculation = useMemo(
    () => calculateGpaConfig(value.gpaConfig),
    [value.gpaConfig],
  );
  const criterionForValidation = useMemo(() => {
    if (!isGpaCriterion || "error" in gpaCalculation) return value;
    return {
      ...value,
      maxScore: gpaCalculation.maximumScore,
      fallbackScore: 0,
      rules: [],
    };
  }, [gpaCalculation, isGpaCriterion, value]);
  const issues = useMemo(() => {
    const validationIssues = validateCriterion(criterionForValidation);
    if (isGpaCriterion && "error" in gpaCalculation) {
      validationIssues.push({ ruleIndexes: [], type: "INVALID", message: gpaCalculation.error });
    }
    if (isConductScoreCriterion) {
      validateConductScoreConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    return validationIssues;
  }, [criterionForValidation, gpaCalculation, isConductScoreCriterion, isGpaCriterion, value]);
  const usedTypeCodes = useMemo(
    () => new Set(
      existingCriteria
        .filter((item) => item.id !== criterion?.id)
        .map((item) => item.criterionTypeCode ?? item.code)
        .filter((code): code is string => Boolean(code)),
    ),
    [criterion?.id, existingCriteria],
  );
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

  function selectCategory(categoryCode: string) {
    setShowValidation(false);
    setSubmitError(null);
    setValue((current) => ({
      ...current,
      categoryCode: categoryCode || undefined,
      criterionTypeCode: undefined,
      code: "",
      name: "",
      rules: [],
      gpaConfig: undefined,
    }));
  }

  function selectCriterionType(typeCode: string) {
    const definition = selectedCategory?.criterionTypes.find(
      (item) => item.code === typeCode,
    );
    if (!definition) return;
    const firstMetric = definition.metrics[0];
    setShowValidation(false);
    setSubmitError(null);
    setValue((current) => ({
      ...current,
      criterionTypeCode: definition.code,
      code: definition.code,
      name: definition.label,
      maxScore: definition.code === "GPA" || definition.code === "CONDUCT_SCORE"
        ? Number.NaN
        : current.maxScore,
      fallbackScore: definition.code === "GPA" || definition.code === "CONDUCT_SCORE"
        ? 0
        : current.fallbackScore,
      gpaConfig: definition.code === "GPA" ? emptyGpaConfig() : undefined,
      rules: definition.code === "GPA"
        ? []
        : definition.code === "CONDUCT_SCORE"
          ? [emptyRule("CONDUCT_SCORE")]
        : [emptyRule(firstMetric?.code ?? "", firstMetric?.defaultRuleType ?? definition.defaultRuleType)],
    }));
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
    if (!criterion && (!submittedValue.categoryCode || !submittedValue.criterionTypeCode)) {
      setSubmitError("Vui lòng chọn nhóm tiêu chí và loại tiêu chí.");
      return;
    }
    if (!submittedValue.name.trim()) {
      setSubmitError("Vui lòng nhập tên tiêu chí.");
      return;
    }
    if (!submittedValue.code.trim()) {
      setSubmitError("Chưa có mã tiêu chí hợp lệ. Hãy nhập tên hoặc tạo lại mã.");
      return;
    }
    if (submittedValue.criterionTypeCode !== "GPA" && submittedValue.criterionTypeCode && submittedValue.rules.length === 0) {
      setSubmitError("Vui lòng thêm ít nhất một mức điểm quy đổi.");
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
          ...criterionForValidation,
          code: submittedValue.code.trim(),
          name: submittedValue.name.trim(),
          description: submittedValue.description.trim(),
          weight: Number.isFinite(submittedValue.weight) ? submittedValue.weight : 1,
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
      className={
        embedded
          ? "rounded-xl border border-[#c4c6d2] bg-white"
          : "rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
      }
    >
      <header
        className={`flex items-start justify-between gap-4 rounded-t-xl border-b border-[#e0e3e6] bg-white px-5 py-4 ${embedded ? "" : "sticky top-0 z-10"}`}
      >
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
        <HierarchyTrail
          categoryLabel={selectedCategory?.label}
          criterionLabel={selectedType?.label ?? (criterion?.criterionTypeCode ? criterion.name : undefined)}
        />

        <section aria-labelledby="criterion-general-title">
          <div>
            <h3 id="criterion-general-title" className="font-semibold">
              1. Chọn nhóm và loại tiêu chí
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Tên và mã tiêu chí được quản lý bởi hệ thống để dữ liệu luôn nhất quán.
            </p>
          </div>

          {criterion && !criterion.criterionTypeCode ? (
            <div className="mt-4 rounded-lg border border-[#e7c76b] bg-[#fff9e8] p-4">
              <p className="text-sm font-semibold text-[#604600]">Tiêu chí dữ liệu cũ</p>
              <p className="mt-1 text-[13px] text-[#66572d]">
                {criterion.name} ({criterion.code}) chưa được liên kết với danh mục hệ thống. Bạn vẫn có thể chỉnh sửa quy định hiện có.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Field
                label="NHÓM TIÊU CHÍ (Bắt buộc)"
                explanation="Nhóm tiêu chí xác định tập các loại tiêu chí có thể cấu hình."
                helper="Chọn nhóm trước để lọc đúng loại tiêu chí."
              >
                {catalogQuery.isPending ? (
                  <div role="status">
                    <span className="sr-only">Đang tải danh mục tiêu chí</span>
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : (
                  <select
                    autoFocus={!criterion}
                    value={value.categoryCode ?? ""}
                    onChange={(event) => selectCategory(event.target.value)}
                    disabled={Boolean(criterion)}
                    className={fieldClass}
                  >
                    <option value="">Chọn nhóm tiêu chí</option>
                    {catalog.map((category) => (
                      <option key={category.code} value={category.code}>{category.label}</option>
                    ))}
                  </select>
                )}
              </Field>

              <Field
                label="LOẠI TIÊU CHÍ (Bắt buộc)"
                explanation="Loại tiêu chí xác định dữ liệu đầu vào và các cách quy đổi điểm hợp lệ."
                helper={selectedCategory ? "Chỉ hiển thị các loại thuộc nhóm đã chọn." : "Vui lòng chọn nhóm tiêu chí trước."}
              >
                <select
                  value={value.criterionTypeCode ?? ""}
                  onChange={(event) => selectCriterionType(event.target.value)}
                  disabled={Boolean(criterion) || !selectedCategory}
                  className={fieldClass}
                >
                  <option value="">Chọn loại tiêu chí</option>
                  {selectedCategory?.criterionTypes.map((criterionType) => (
                    <option
                      key={criterionType.code}
                      value={criterionType.code}
                      disabled={usedTypeCodes.has(criterionType.code)}
                    >
                      {criterionType.label}{usedTypeCodes.has(criterionType.code) ? " — Đã thêm" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}

          {catalogQuery.isError ? (
            <p role="alert" className="mt-3 text-sm text-[#ba1a1a]">
              Không thể tải danh mục tiêu chí hệ thống. Vui lòng thử lại.
            </p>
          ) : null}

          {selectedType || (criterion && !criterion.criterionTypeCode) ? (
            <div className="mt-4">
              <Field
                label="GHI CHÚ ÁP DỤNG (Tuỳ chọn)"
                explanation="Ghi rõ phạm vi, giới hạn hoặc quy định riêng khi áp dụng tiêu chí này."
              >
              <textarea
                value={value.description}
                onChange={(event) => setValue({ ...value, description: event.target.value })}
                rows={2}
                placeholder="Ghi chú phạm vi, giới hạn hoặc quy định áp dụng cho bộ tiêu chí này"
                className={`${fieldClass} h-auto py-2`}
              />
              </Field>
            </div>
          ) : null}
        </section>

        {isGpaCriterion ? (
          <GpaConfiguration
            calculation={gpaCalculation}
            value={value}
            onChange={setValue}
          />
        ) : isConductScoreCriterion ? (
          <ConductScoreConfiguration value={value} onChange={setValue} />
        ) : selectedType || (criterion && !criterion.criterionTypeCode) ? (
        <section
          aria-labelledby="criterion-score-title"
          className="border-t border-[#e0e3e6] pt-5"
        >
          <div>
            <h3 id="criterion-score-title" className="font-semibold">
              2. Quy định chi tiết
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Thiết lập giới hạn và phương pháp tổng hợp cho loại tiêu chí đã chọn.
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field
              label="ĐIỂM TỐI ĐA (Bắt buộc)"
              explanation="Giới hạn tổng điểm quy đổi cao nhất mà tiêu chí này có thể nhận."
              helper="Giới hạn cao nhất của một quy tắc."
            >
              <NumberInput
                value={value.maxScore}
                onChange={(maxScore) => setValue({ ...value, maxScore })}
                placeholder="Ví dụ: 10"
              />
            </Field>
            <WeightField
              value={value.weight}
              onChange={(weight) => setValue({ ...value, weight })}
            />
            <Field
              label="ĐIỂM KHI KHÔNG KHỚP (Bắt buộc)"
              explanation="Điểm được dùng khi dữ liệu đầu vào không phù hợp với bất kỳ quy tắc quy đổi nào."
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
        ) : null}

        {!isGpaCriterion && !isConductScoreCriterion && (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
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
                const lastMetricCode = value.rules.at(-1)?.metricCode
                  ?? selectedType?.metrics[0]?.code
                  ?? "";
                const metricDefinition = selectedType?.metrics.find(
                  (metric) => metric.code === lastMetricCode,
                );
                setValue({
                  ...value,
                  rules: [
                    ...value.rules,
                    emptyRule(
                      lastMetricCode,
                      metricDefinition?.defaultRuleType ?? selectedType?.defaultRuleType,
                    ),
                  ],
                });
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
                definition={selectedType}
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
        ) : null}

        {!isGpaCriterion && !isConductScoreCriterion && (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
          <RulePreview value={value} />
        ) : null}

        {(isGpaCriterion || isConductScoreCriterion) && showValidation && issues.length > 0 ? (
          <div
            role="alert"
            className="rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#93000a]"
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

function HierarchyTrail({
  categoryLabel,
  criterionLabel,
}: {
  categoryLabel?: string;
  criterionLabel?: string;
}) {
  const items = [
    categoryLabel ?? "Nhóm tiêu chí",
    criterionLabel ?? "Loại tiêu chí",
    "Quy định chi tiết",
    "Điểm quy đổi",
  ];
  return (
    <nav aria-label="Trình tự cấu hình tiêu chí" className="overflow-x-auto rounded-lg bg-[#f2f4f7] px-3 py-2.5">
      <ol className="flex min-w-max items-center gap-1 text-xs font-medium text-[#62656f]">
        {items.map((item, index) => (
          <li key={item} className="flex items-center gap-1">
            <span className={index < 2 && ((index === 0 && categoryLabel) || (index === 1 && criterionLabel)) ? "text-[#002b6b]" : ""}>
              {item}
            </span>
            {index < items.length - 1 ? <ChevronRight aria-hidden="true" className="size-3.5 text-[#9a9da7]" /> : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function WeightField({
  onChange,
  value,
}: {
  onChange: (weight: number) => void;
  value: number;
}) {
  return (
    <Field
      label={<>TRỌNG SỐ <span className="font-normal normal-case tracking-normal">(Tuỳ chọn)</span></>}
      explanation="Là đơn vị thể hiện độ quan trọng của tiêu chí và sẽ nhân với điểm quy đổi. Để trống, hệ thống dùng trọng số 1."
      helper="Tổng điểm quy đổi x trọng số = ĐIỂM CUỐI CÙNG CỦA TIÊU CHÍ NÀY."
    >
      <NumberInput
        id="criterion-weight"
        value={value}
        onChange={onChange}
        placeholder="Để trống: 1"
        step="0.1"
      />
    </Field>
  );
}

function ConductScoreConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const config = getConductScoreConfig(value);
  const hasBonusMilestone =
    Number.isFinite(config.bonusThreshold) || Number.isFinite(config.additionalBonus);
  const hasCompleteBonusMilestone =
    Number.isFinite(config.bonusThreshold) && Number.isFinite(config.additionalBonus);
  const weight = Number.isFinite(value.weight) ? value.weight : 1;
  const updateConfig = (patch: Partial<ConductScoreConfig>) => {
    onChange(withConductScoreConfig(value, patch));
  };

  return (
    <section aria-labelledby="conduct-score-configuration-title" className="border-t border-[#e0e3e6] pt-5">
      <div>
        <h3 id="conduct-score-configuration-title" className="font-semibold">2. Cấu hình điểm rèn luyện</h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Xác định mốc điểm rèn luyện để nhận điểm thưởng; có thể thưởng thêm khi sinh viên đạt một mốc cao hơn.
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label="ĐIỂM RÈN LUYỆN TỐI THIỂU (Bắt buộc)"
          explanation="Điểm rèn luyện thấp nhất mà sinh viên cần đạt để được nhận điểm thưởng."
          helper="Điểm rèn luyện dùng thang 100."
        >
          <NumberInput
            value={config.minimumScore}
            onChange={(minimumScore) => updateConfig({ minimumScore })}
            placeholder="Ví dụ: 80"
          />
        </Field>
        <Field
          label="ĐIỂM THƯỞNG (Bắt buộc)"
          explanation="Điểm quy đổi được cộng khi sinh viên đạt điểm rèn luyện tối thiểu."
          helper="Không áp dụng khi chưa đạt mốc tối thiểu."
        >
          <NumberInput
            value={config.bonusScore}
            onChange={(bonusScore) => updateConfig({ bonusScore })}
            placeholder="Ví dụ: 20"
          />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label={<>ĐIỂM RÈN LUYỆN THƯỞNG THÊM <span className="font-normal normal-case tracking-normal">(Tùy chọn)</span></>}
          explanation="Mốc điểm rèn luyện cao hơn để sinh viên được nhận thêm điểm thưởng."
          helper="Nhập cùng điểm thưởng thêm, hoặc để trống cả hai trường."
        >
          <NumberInput
            value={config.bonusThreshold}
            onChange={(bonusThreshold) => updateConfig({ bonusThreshold })}
            placeholder="Ví dụ: 90"
          />
        </Field>
        <Field
          label={<>ĐIỂM THƯỞNG THÊM <span className="font-normal normal-case tracking-normal">(Tùy chọn)</span></>}
          explanation="Điểm quy đổi được cộng thêm khi sinh viên đạt mốc thưởng thêm."
          helper="Được cộng vào điểm thưởng ở mốc tối thiểu."
        >
          <NumberInput
            value={config.additionalBonus}
            onChange={(additionalBonus) => updateConfig({ additionalBonus })}
            placeholder="Ví dụ: 5"
          />
        </Field>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <WeightField
          value={value.weight}
          onChange={(weightValue) => onChange({ ...value, weight: weightValue })}
        />
      </div>

      <aside aria-live="polite" className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <h4 className="text-sm font-semibold text-[#002b6b]">Minh họa theo cấu hình hiện tại</h4>
        {Number.isFinite(config.minimumScore) && Number.isFinite(config.bonusScore) ? (
          <div className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[#273142]">
            <p>Từ {config.minimumScore} điểm rèn luyện: nhận {config.bonusScore} điểm thưởng.</p>
            
            {hasCompleteBonusMilestone ? (
              <p>
                Từ {config.bonusThreshold} điểm rèn luyện: thưởng thêm {config.additionalBonus} điểm,
                tổng cộng {config.bonusScore + config.additionalBonus} điểm.
              </p>
            ) : hasBonusMilestone ? (
              <p>Hãy nhập đủ mốc đạt thưởng thêm và điểm thưởng thêm để áp dụng mức thưởng này.</p>
            ) : null}
            
            <p>
              Điểm cuối cùng = điểm thưởng {"×"} trọng số. 
            </p>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-[#4f5665]">
            Nhập điểm rèn luyện tối thiểu và điểm thưởng để xem cách quy đổi.
          </p>
        )}
      </aside>
    </section>
  );
}

function GpaConfiguration({
  calculation,
  onChange,
  value,
}: {
  calculation: ReturnType<typeof calculateGpaConfig>;
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const config = value.gpaConfig ?? emptyGpaConfig();
  const weight = Number.isFinite(value.weight) ? value.weight : 1;
  const updateConfig = (patch: Partial<GpaIncrementConfig>) => {
    onChange({ ...value, gpaConfig: { ...config, ...patch } });
  };
  const isReady = !("error" in calculation);

  return (
    <section aria-labelledby="gpa-configuration-title" className="border-t border-[#e0e3e6] pt-5">
      <div>
        <h3 id="gpa-configuration-title" className="font-semibold">2. Cấu hình cách tính GPA</h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Điểm được tính từ GPA tối thiểu, sau đó cộng thêm điểm theo từng đơn vị tăng GPA.
        </p>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field
          label="THANG ĐIỂM GPA (Bắt buộc)"
          explanation="Chọn thang GPA mà chương trình sử dụng. Điểm GPA tối đa sẽ tự động bằng thang điểm đã chọn."
          helper="Áp dụng thang 4 hoặc thang 10."
        >
          <select
            value={config.scale ?? ""}
            onChange={(event) => {
              const scale = Number(event.target.value) as GpaIncrementConfig["scale"];
              updateConfig({ scale, maximumGpa: scale });
            }}
            className={fieldClass}
          >
            <option value="" disabled>Chọn thang điểm GPA</option>
            <option value={4}>Thang điểm 4</option>
            <option value={10}>Thang điểm 10</option>
          </select>
        </Field>
      </div>

      {config.scale ? (
        <>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field
              label="GPA TỐI THIỂU (Bắt buộc)"
              explanation="Là mốc GPA thấp nhất mà sinh viên cần phải đạt."
              helper={`Mốc bắt đầu xét điểm trên thang ${config.scale}.`}
            >
              <div className="flex h-10 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
                <input
                  type="number"
                  step="0.01"
                  value={Number.isFinite(config.minimumGpa) ? config.minimumGpa : ""}
                  onChange={(event) =>
                    updateConfig({
                      minimumGpa: event.target.value === "" ? Number.NaN : Number(event.target.value),
                    })
                  }
                  placeholder={config.scale === 10 ? "Ví dụ: 8.0" : "Ví dụ: 3.2"}
                  className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm outline-none placeholder:text-[#9a9da7]"
                />
                <span className="flex w-12 shrink-0 items-center justify-center border-l border-[#c4c6d2] bg-[#f2f4f7] text-sm font-semibold text-[#434651]">
                  /{config.scale}
                </span>
              </div>
            </Field>
            <Field label="ĐIỂM TẠI GPA TỐI THIỂU (Bắt buộc)" explanation="Là số điểm quy đổi được nhận đúng tại mốc GPA tối thiểu." helper="Điểm gốc tại mốc GPA tối thiểu.">
              <NumberInput value={config.baseScore} onChange={(baseScore) => updateConfig({ baseScore })} placeholder="Ví dụ: 50" />
            </Field>
            <Field label="ĐƠN VỊ TĂNG GPA (Bắt buộc)" explanation="Là khoảng GPA dùng cho mỗi lần tăng điểm quy đổi sau mốc GPA tối thiểu." helper="Ví dụ: 0.01 hoặc 0.1.">
              <NumberInput value={config.gpaIncrement} onChange={(gpaIncrement) => updateConfig({ gpaIncrement })} placeholder="Ví dụ: 0.01" step="0.01" />
            </Field>
            <Field label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ (Bắt buộc)" explanation="Là số điểm được cộng thêm cho mỗi đơn vị tăng GPA đã khai báo." helper="Số điểm cộng cho mỗi đơn vị tăng.">
              <NumberInput value={config.pointsPerIncrement} onChange={(pointsPerIncrement) => updateConfig({ pointsPerIncrement })} placeholder="Ví dụ: 1" />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <WeightField value={value.weight} onChange={(weightValue) => onChange({ ...value, weight: weightValue })} />
          </div>

          <aside aria-live="polite" className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
            <h4 className="text-sm font-semibold text-[#002b6b]">Minh họa theo cấu hình hiện tại</h4>
            {isReady ? (
              <div className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[#273142]">
                <p>GPA {config.minimumGpa} nhận {config.baseScore} điểm quy đổi.</p>
                <p>Mỗi tăng {config.gpaIncrement} GPA cộng thêm {config.pointsPerIncrement} điểm.</p>
                <p>Với trọng số {weight},<strong>Điểm cuối cùng</strong> = <strong>(Điểm quy đổi) × {weight}</strong>.</p>
                <p>Ví dụ GPA {calculation.nextGpa} nhận {calculation.nextScore} × {weight} = <strong>{calculation.nextScore * weight} điểm</strong>.</p>
                <p>GPA {config.maximumGpa} nhận {calculation.maximumScore} × {weight} = <strong>{calculation.maximumScore * weight} điểm</strong>.</p>
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-[#4f5665]">{calculation.error}</p>
            )}
          </aside>
        </>
      ) : (
        <p className="mt-3 text-[13px] text-[#62656f]">Chọn thang điểm GPA để tiếp tục cấu hình quy đổi.</p>
      )}
    </section>
  );
}

function RuleRow({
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
  const boundary = `${rule.minInclusive ? "1" : "0"}${rule.maxInclusive ? "1" : "0"}`;
  const selectedMetric = definition?.metrics.find(
    (metric) => metric.code === rule.metricCode,
  );
  const allowedRuleTypes = selectedMetric?.allowedRuleTypes ?? definition?.allowedRuleTypes;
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
          <Field
            label="ĐIỀU KIỆN ÁP DỤNG (Bắt buộc)"
            explanation="Chọn dữ liệu đầu vào mà quy tắc này dùng để xác định điểm quy đổi."
            helper={definition ? "Dữ liệu hợp lệ của loại tiêu chí đã chọn." : "Mã dữ liệu của tiêu chí cũ."}
          >
            {definition ? (
              <select
                value={rule.metricCode}
                onChange={(event) => {
                  const metric = definition.metrics.find(
                    (item) => item.code === event.target.value,
                  );
                  const nextRuleType = metric && !metric.allowedRuleTypes.includes(rule.ruleType)
                    ? metric.defaultRuleType
                    : rule.ruleType;
                  onChange({
                    metricCode: event.target.value,
                    ruleType: nextRuleType,
                    minValue: nextRuleType === "NUMERIC_RANGE" ? rule.minValue : undefined,
                    minInclusive: nextRuleType === "NUMERIC_RANGE" ? (rule.minInclusive ?? true) : undefined,
                    maxValue: nextRuleType === "NUMERIC_RANGE" ? rule.maxValue : undefined,
                    maxInclusive: nextRuleType === "NUMERIC_RANGE" ? (rule.maxInclusive ?? true) : undefined,
                    categoryValue: nextRuleType === "NUMERIC_RANGE" ? undefined : (rule.categoryValue ?? ""),
                  });
                }}
                className={fieldClass}
              >
                {definition.metrics.map((metric) => (
                  <option key={metric.code} value={metric.code}>{metric.label}</option>
                ))}
              </select>
            ) : (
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
              {(!allowedRuleTypes || allowedRuleTypes.includes("NUMERIC_RANGE")) ? (
                <option value="NUMERIC_RANGE">Khoảng giá trị</option>
              ) : null}
              {(!allowedRuleTypes || allowedRuleTypes.includes("CATEGORY_MATCH")) ? (
                <option value="CATEGORY_MATCH">Khớp danh mục</option>
              ) : null}
              {(!allowedRuleTypes || allowedRuleTypes.includes("EXACT_VALUE")) ? (
                <option value="EXACT_VALUE">Giá trị chính xác</option>
              ) : null}
            </select>
          </Field>
        </div>

        {rule.ruleType === "NUMERIC_RANGE" ? (
          <div className="grid gap-3 sm:grid-cols-3 md:col-span-2 xl:col-span-4">
            <Field label="TỪ (Bắt buộc)" explanation="Cận dưới của khoảng dữ liệu được áp dụng cho mức điểm này.">
              <NumberInput
                value={rule.minValue}
                onChange={(minValue) => onChange({ minValue })}
              />
            </Field>
            <Field label="ĐẾN (Bắt buộc)" explanation="Cận trên của khoảng dữ liệu được áp dụng cho mức điểm này.">
              <NumberInput
                value={rule.maxValue}
                onChange={(maxValue) => onChange({ maxValue })}
              />
            </Field>
            <Field label="TÍNH BIÊN (Bắt buộc)" explanation="Chọn có hoặc không tính các giá trị đúng bằng cận dưới và cận trên.">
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
              label={rule.ruleType === "EXACT_VALUE" ? "GIÁ TRỊ CẦN KHỚP (Bắt buộc)" : "DANH MỤC CẦN KHỚP (Bắt buộc)"}
              explanation={rule.ruleType === "EXACT_VALUE" ? "Giá trị dữ liệu phải trùng chính xác để nhận mức điểm này." : "Danh mục dữ liệu cần trùng khớp để nhận mức điểm này."}
            >
              <input
                value={rule.categoryValue ?? ""}
                onChange={(event) => onChange({ categoryValue: event.target.value })}
                placeholder={selectedMetric?.valueHint ?? (rule.ruleType === "EXACT_VALUE" ? "Nhập giá trị chính xác" : "Nhập danh mục được công nhận")}
                className={fieldClass}
              />
            </Field>
          </div>
        )}

        <div className="xl:col-span-2">
          <Field label="ĐIỂM NHẬN ĐƯỢC (Bắt buộc)" explanation="Số điểm quy đổi được trao khi dữ liệu đáp ứng điều kiện của quy tắc này.">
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
  explanation,
  helper,
  label,
}: {
  children: React.ReactNode;
  explanation: string;
  helper?: string;
  label: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className={labelRowClass}>
        <span className={labelClass}>{label}</span>
        <InfoTooltip description={explanation} />
      </span>
      {children}
      {helper ? <span className={helperClass}>{helper}</span> : null}
    </label>
  );
}

function InfoTooltip({ description }: { description: string }) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ left: 8, top: 8 });

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const tooltipWidth = 288;
    const tooltipHeight = 112;
    const gutter = 8;
    const left = Math.min(
      Math.max(gutter, rect.left),
      window.innerWidth - tooltipWidth - gutter,
    );
    const top = rect.bottom + gutter + tooltipHeight > window.innerHeight
      ? Math.max(gutter, rect.top - tooltipHeight - gutter)
      : rect.bottom + gutter;

    setPosition({ left, top });
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  return (
    <>
      <span
        ref={triggerRef}
      tabIndex={0}
      role="img"
      aria-label={`Giải thích: ${description}`}
        aria-describedby={isOpen ? tooltipId : undefined}
        onBlur={() => setIsOpen(false)}
        onFocus={() => {
          updatePosition();
          setIsOpen(true);
        }}
        onPointerEnter={() => {
          updatePosition();
          setIsOpen(true);
        }}
        onPointerLeave={() => setIsOpen(false)}
        className="inline-flex shrink-0 items-center rounded-full text-[#4f5665] outline-none hover:text-[#002b6b] focus-visible:ring-2 focus-visible:ring-[#395ca5]/35"
      >
        <Info aria-hidden="true" className="block size-4" />
      </span>
      {isOpen && typeof document !== "undefined"
        ? createPortal(
            <span
              id={tooltipId}
              role="tooltip"
              style={{ left: position.left, top: position.top }}
              className="pointer-events-none fixed z-[100] w-72 rounded-lg bg-[#1f2937] px-3 py-2 text-left text-xs font-normal leading-5 normal-case tracking-normal text-white shadow-lg"
            >
              {description}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}

function NumberInput({
  id,
  onChange,
  placeholder,
  step,
  value,
}: {
  id?: string;
  onChange: (value: number) => void;
  placeholder?: string;
  step?: string;
  value: number | undefined;
}) {
  return (
    <input
      id={id}
      type="number"
      step={step ?? "any"}
      value={value !== undefined && Number.isFinite(value) ? value : ""}
      onChange={(event) =>
        onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))
      }
      placeholder={placeholder}
      className={fieldClass}
    />
  );
}
