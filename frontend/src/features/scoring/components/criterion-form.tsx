"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ChevronRight,
  LoaderCircle,
  Plus,
  Save,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useController, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CompetitionAwardConfiguration,
  validateCompetitionAwardConfig,
} from "@/features/scoring/components/criterion-form/competition-award-configuration";
import {
  ConductScoreConfiguration,
  validateConductScoreConfig,
} from "@/features/scoring/components/criterion-form/conduct-score-configuration";
import {
  CreditRegulationConfiguration,
  emptyCreditConfig,
  validateCreditConfig,
} from "@/features/scoring/components/criterion-form/credit-regulation-configuration";
import {
  Field,
  fieldClass,
  NumberInput,
  WeightField,
} from "@/features/scoring/components/criterion-form/criterion-form-fields";
import {
  ExtracurricularActivityConfiguration,
  validateExtracurricularConfig,
} from "@/features/scoring/components/criterion-form/extracurricular-activity-configuration";
import {
  ForeignLanguageConfiguration,
  validateForeignLanguageConfig,
} from "@/features/scoring/components/criterion-form/foreign-language-configuration";
import {
  calculateGpaConfig,
  emptyGpaConfig,
  GpaConfiguration,
} from "@/features/scoring/components/criterion-form/gpa-configuration";
import {
  emptyProfessionalTrainingConfig,
  ProfessionalDevelopmentConfiguration,
  validateProfessionalTrainingConfig,
} from "@/features/scoring/components/criterion-form/professional-development-configuration";
import {
  emptyRule,
  RulePreview,
  RuleRow,
} from "@/features/scoring/components/criterion-form/rule-configuration";
import {
  ScientificPublicationConfiguration,
  validateScientificPublicationConfig,
  withScientificPublicationConfig,
} from "@/features/scoring/components/criterion-form/scientific-publication-configuration";
import { criterionCatalogQueryOptions } from "@/features/scoring/hooks/scoring.queries";

import type {
  CriterionInput,
  EvaluationCriterion,
  ScoringRuleInput,
} from "@/features/scoring/types/scoring.types";
import { validateCriterion } from "@/features/scoring/utils/scoring-validator";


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
      isMandatory: false,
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
    isMandatory: criterion.isMandatory,
    gpaConfig: criterion.gpaConfig
      ? {
          ...criterion.gpaConfig,
          scale:
            criterion.gpaConfig.scale ??
            (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4),
        }
      : undefined,
    creditConfig: criterion.creditConfig
      ? { ...criterion.creditConfig }
      : undefined,
    professionalTrainingConfig: criterion.professionalTrainingConfig
      ? { ...criterion.professionalTrainingConfig }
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
  const isCreditRegulationCriterion =
    selectedType?.code === "CREDIT_REGULATION";
  const isProfessionalTrainingCriterion =
    selectedType?.code === "PROFESSIONAL_TRAINING";
  const isCompetitionAwardCriterion =
    selectedType?.code === "COMPETITION_AWARD";
  const isExtracurricularActivityCriterion =
    selectedType?.code === "EXTRACURRICULAR_ACTIVITY";
  const isScientificPublicationCriterion =
    selectedType?.code === "SCIENTIFIC_PUBLICATION";
  const isForeignLanguageCriterion =
    selectedType?.code === "FOREIGN_LANGUAGE_CERTIFICATE";
  const gpaCalculation = useMemo(
    () => calculateGpaConfig(value.gpaConfig),
    [value.gpaConfig],
  );
  const criterionForValidation = useMemo(() => {
    if (isCreditRegulationCriterion) {
      const config = value.creditConfig ?? emptyCreditConfig();
      const additionalBonus = config.additionalBonusScore ?? 0;
      const maxScore = Number.isFinite(config.baseBonusScore)
        ? config.baseBonusScore +
          (Number.isFinite(additionalBonus) ? additionalBonus : 0)
        : Number.NaN;
      return { ...value, maxScore, fallbackScore: 0, rules: [] };
    }
    if (isProfessionalTrainingCriterion) {
      const config =
        value.professionalTrainingConfig ?? emptyProfessionalTrainingConfig();
      const additionalBonus = config.additionalBonusScore ?? 0;
      const maxScore = Number.isFinite(config.baseBonusScore)
        ? config.baseBonusScore +
          (Number.isFinite(additionalBonus) ? additionalBonus : 0)
        : Number.NaN;
      return { ...value, maxScore, fallbackScore: 0, rules: [] };
    }
    if (isScientificPublicationCriterion) {
      return withScientificPublicationConfig(value);
    }
    if (!isGpaCriterion || "error" in gpaCalculation) {return value;}
    return {
      ...value,
      maxScore: gpaCalculation.maximumScore,
      fallbackScore: 0,
      rules: [],
    };
  }, [
    gpaCalculation,
    isCreditRegulationCriterion,
    isGpaCriterion,
    isProfessionalTrainingCriterion,
    isScientificPublicationCriterion,
    value,
  ]);
  const issues = useMemo(() => {
    const validationIssues = validateCriterion(criterionForValidation);
    if (isGpaCriterion && "error" in gpaCalculation) {
      validationIssues.push({
        ruleIndexes: [],
        type: "INVALID",
        message: gpaCalculation.error,
      });
    }
    if (isConductScoreCriterion) {
      validateConductScoreConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isCreditRegulationCriterion) {
      validateCreditConfig(value.creditConfig).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isProfessionalTrainingCriterion) {
      validateProfessionalTrainingConfig(
        value.professionalTrainingConfig,
      ).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isCompetitionAwardCriterion) {
      validateCompetitionAwardConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isExtracurricularActivityCriterion) {
      validateExtracurricularConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isScientificPublicationCriterion) {
      validateScientificPublicationConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    if (isForeignLanguageCriterion) {
      validateForeignLanguageConfig(value).forEach((message) => {
        validationIssues.push({ ruleIndexes: [], type: "INVALID", message });
      });
    }
    return validationIssues;
  }, [
    criterionForValidation,
    gpaCalculation,
    isConductScoreCriterion,
    isCreditRegulationCriterion,
    isGpaCriterion,
    isProfessionalTrainingCriterion,
    isCompetitionAwardCriterion,
    isExtracurricularActivityCriterion,
    isScientificPublicationCriterion,
    isForeignLanguageCriterion,
    value,
  ]);
  const usedTypeCodes = useMemo(
    () =>
      new Set(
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
    nextValue: CriterionInput | ((current: CriterionInput) => CriterionInput),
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
      creditConfig: undefined,
      professionalTrainingConfig: undefined,
    }));
  }

  function selectCriterionType(typeCode: string) {
    const definition = selectedCategory?.criterionTypes.find(
      (item) => item.code === typeCode,
    );
    if (!definition) {return;}
    const firstMetric = definition.metrics[0];
    setShowValidation(false);
    setSubmitError(null);
    setValue((current) => ({
      ...current,
      criterionTypeCode: definition.code,
      code: definition.code,
      name: definition.label,
      maxScore:
        definition.code === "GPA" ||
        definition.code === "CONDUCT_SCORE" ||
        definition.code === "CREDIT_REGULATION" ||
        definition.code === "PROFESSIONAL_TRAINING" ||
        definition.code === "EXTRACURRICULAR_ACTIVITY" ||
        definition.code === "SCIENTIFIC_PUBLICATION" ||
        definition.code === "FOREIGN_LANGUAGE_CERTIFICATE"
          ? Number.NaN
          : current.maxScore,
      fallbackScore:
        definition.code === "GPA" ||
        definition.code === "CONDUCT_SCORE" ||
        definition.code === "CREDIT_REGULATION" ||
        definition.code === "PROFESSIONAL_TRAINING" ||
        definition.code === "EXTRACURRICULAR_ACTIVITY" ||
        definition.code === "SCIENTIFIC_PUBLICATION" ||
        definition.code === "FOREIGN_LANGUAGE_CERTIFICATE"
          ? 0
          : current.fallbackScore,
      gpaConfig: definition.code === "GPA" ? emptyGpaConfig() : undefined,
      creditConfig:
        definition.code === "CREDIT_REGULATION"
          ? emptyCreditConfig()
          : undefined,
      professionalTrainingConfig:
        definition.code === "PROFESSIONAL_TRAINING"
          ? emptyProfessionalTrainingConfig()
          : undefined,
      rules:
        definition.code === "GPA"
          ? []
          : definition.code === "CONDUCT_SCORE"
            ? [emptyRule("CONDUCT_SCORE")]
            : definition.code === "CREDIT_REGULATION" ||
                definition.code === "PROFESSIONAL_TRAINING" ||
                definition.code === "COMPETITION_AWARD" ||
                definition.code === "EXTRACURRICULAR_ACTIVITY" ||
                definition.code === "SCIENTIFIC_PUBLICATION" ||
                definition.code === "FOREIGN_LANGUAGE_CERTIFICATE"
              ? []
              : [
                  emptyRule(
                    firstMetric?.code ?? "",
                    firstMetric?.defaultRuleType ?? definition.defaultRuleType,
                  ),
                ],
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
    if (
      !criterion &&
      (!submittedValue.categoryCode || !submittedValue.criterionTypeCode)
    ) {
      setSubmitError("Vui lòng chọn nhóm tiêu chí và loại tiêu chí.");
      return;
    }
    if (!submittedValue.name.trim()) {
      setSubmitError("Vui lòng nhập tên tiêu chí.");
      return;
    }
    if (!submittedValue.code.trim()) {
      setSubmitError(
        "Chưa có mã tiêu chí hợp lệ. Hãy nhập tên hoặc tạo lại mã.",
      );
      return;
    }
    if (
      submittedValue.criterionTypeCode !== "GPA" &&
      submittedValue.criterionTypeCode !== "CREDIT_REGULATION" &&
      submittedValue.criterionTypeCode !== "PROFESSIONAL_TRAINING" &&
      submittedValue.criterionTypeCode !== "EXTRACURRICULAR_ACTIVITY" &&
      submittedValue.criterionTypeCode !== "SCIENTIFIC_PUBLICATION" &&
      submittedValue.criterionTypeCode !== "FOREIGN_LANGUAGE_CERTIFICATE" &&
      submittedValue.rules.length === 0
    ) {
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
          weight: Number.isFinite(submittedValue.weight)
            ? submittedValue.weight
            : 1,
          rules: submittedValue.rules.map((rule) => ({
            ...rule,
            metricCode: rule.metricCode.trim(),
            categoryValue: rule.categoryValue?.trim(),
          })),
        },
        criterion?.id,
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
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
            Khai báo dữ liệu đầu vào và các mức điểm. Hệ thống sẽ kiểm tra
            khoảng trống, chồng lấn và giá trị trùng.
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
          criterionLabel={
            selectedType?.label ??
            (criterion?.criterionTypeCode ? criterion.name : undefined)
          }
        />

        <section aria-labelledby="criterion-general-title">
          <div>
            <h3 id="criterion-general-title" className="font-semibold">
              1. Chọn nhóm và loại tiêu chí
            </h3>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Tên và mã tiêu chí được quản lý bởi hệ thống để dữ liệu luôn nhất
              quán.
            </p>
          </div>

          {criterion && !criterion.criterionTypeCode ? (
            <div className="mt-4 rounded-lg border border-[#e7c76b] bg-[#fff9e8] p-4">
              <p className="text-sm font-semibold text-[#604600]">
                Tiêu chí dữ liệu cũ
              </p>
              <p className="mt-1 text-[13px] text-[#66572d]">
                {criterion.name} chưa được liên kết với danh mục hệ thống. Bạn
                vẫn có thể chỉnh sửa quy định hiện có.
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
                      <option key={category.code} value={category.code}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>

              <Field
                label="LOẠI TIÊU CHÍ (Bắt buộc)"
                explanation="Loại tiêu chí xác định dữ liệu đầu vào và các cách quy đổi điểm hợp lệ."
                helper={
                  selectedCategory
                    ? "Chỉ hiển thị các loại thuộc nhóm đã chọn."
                    : "Vui lòng chọn nhóm tiêu chí trước."
                }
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
                      {criterionType.label}
                      {usedTypeCodes.has(criterionType.code)
                        ? " — Đã thêm"
                        : ""}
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
            <div className="mt-4 space-y-4">
              <Field
                label="GHI CHÚ ÁP DỤNG (Tuỳ chọn)"
                explanation="Ghi rõ phạm vi, giới hạn hoặc quy định riêng khi áp dụng tiêu chí này."
              >
                <textarea
                  value={value.description}
                  onChange={(event) =>
                    setValue({ ...value, description: event.target.value })
                  }
                  rows={2}
                  placeholder="Ghi chú phạm vi, giới hạn hoặc quy định áp dụng cho bộ tiêu chí này"
                  className={`${fieldClass} h-auto py-2`}
                />
              </Field>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#c4c6d2] bg-[#f7f9fc] p-4 transition-colors focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20 hover:bg-[#f2f4f7]">
                <input
                  type="checkbox"
                  checked={value.isMandatory ?? false}
                  onChange={(event) =>
                    setValue({ ...value, isMandatory: event.target.checked })
                  }
                  className="mt-0.5 size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                />
                <span>
                  <span className="block text-sm font-semibold text-[#191c1e]">
                    Tiêu chí bắt buộc
                  </span>
                  <span className="mt-1 block text-[13px] leading-[18px] text-[#62656f]">
                    Sinh viên không đáp ứng điều kiện của tiêu chí này sẽ trượt
                    và không tiếp tục được đánh giá ở các tiêu chí sau.
                  </span>
                </span>
              </label>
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
        ) : isCreditRegulationCriterion ? (
          <CreditRegulationConfiguration value={value} onChange={setValue} />
        ) : isProfessionalTrainingCriterion ? (
          <ProfessionalDevelopmentConfiguration
            value={value}
            onChange={setValue}
          />
        ) : isCompetitionAwardCriterion ? (
          <CompetitionAwardConfiguration value={value} onChange={setValue} />
        ) : isExtracurricularActivityCriterion ? (
          <ExtracurricularActivityConfiguration
            value={value}
            onChange={setValue}
          />
        ) : isScientificPublicationCriterion ? (
          <ScientificPublicationConfiguration
            value={value}
            onChange={setValue}
          />
        ) : isForeignLanguageCriterion ? (
          <ForeignLanguageConfiguration value={value} onChange={setValue} />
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
                Thiết lập giới hạn và phương pháp tổng hợp cho loại tiêu chí đã
                chọn.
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
                  onChange={(fallbackScore) =>
                    setValue({ ...value, fallbackScore })
                  }
                  placeholder="Ví dụ: 0"
                />
              </Field>
            </div>
          </section>
        ) : null}

        {!isGpaCriterion &&
        !isConductScoreCriterion &&
        !isCreditRegulationCriterion &&
        !isProfessionalTrainingCriterion &&
        !isCompetitionAwardCriterion &&
        !isExtracurricularActivityCriterion &&
        !isScientificPublicationCriterion &&
        !isForeignLanguageCriterion &&
        (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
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
                  Mỗi quy tắc xác định một giá trị hoặc khoảng dữ liệu và số
                  điểm tương ứng.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const lastMetricCode =
                    value.rules.at(-1)?.metricCode ??
                    selectedType?.metrics[0]?.code ??
                    "";
                  const metricDefinition = selectedType?.metrics.find(
                    (metric) => metric.code === lastMetricCode,
                  );
                  setValue({
                    ...value,
                    rules: [
                      ...value.rules,
                      emptyRule(
                        lastMetricCode,
                        metricDefinition?.defaultRuleType ??
                          selectedType?.defaultRuleType,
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
                      rules: value.rules.filter(
                        (_, ruleIndex) => ruleIndex !== index,
                      ),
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
                  <AlertCircle aria-hidden="true" className="size-4" /> Cần điều
                  chỉnh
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

        {!isGpaCriterion &&
        !isConductScoreCriterion &&
        !isProfessionalTrainingCriterion &&
        !isCompetitionAwardCriterion &&
        !isExtracurricularActivityCriterion &&
        !isScientificPublicationCriterion &&
        !isForeignLanguageCriterion &&
        (selectedType || (criterion && !criterion.criterionTypeCode)) ? (
          <RulePreview value={value} />
        ) : null}

        {(isGpaCriterion ||
          isConductScoreCriterion ||
          isProfessionalTrainingCriterion ||
          isCompetitionAwardCriterion ||
          isExtracurricularActivityCriterion ||
          isScientificPublicationCriterion ||
          isForeignLanguageCriterion) &&
        showValidation &&
        issues.length > 0 ? (
          <div
            role="alert"
            className="rounded-lg border border-[#ffb4ab] bg-[#fff8f7] p-3 text-[13px] text-[#93000a]"
          >
            <p className="flex items-center gap-2 font-semibold">
              <AlertCircle aria-hidden="true" className="size-4" /> Cần điều
              chỉnh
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
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 px-4"
          >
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
    <nav
      aria-label="Trình tự cấu hình tiêu chí"
      className="overflow-x-auto rounded-lg bg-[#f2f4f7] px-3 py-2.5"
    >
      <ol className="flex min-w-max items-center gap-1 text-xs font-medium text-[#62656f]">
        {items.map((item, index) => (
          <li key={item} className="flex items-center gap-1">
            <span
              className={
                index < 2 &&
                ((index === 0 && categoryLabel) ||
                  (index === 1 && criterionLabel))
                  ? "text-[#002b6b]"
                  : ""
              }
            >
              {item}
            </span>
            {index < items.length - 1 ? (
              <ChevronRight
                aria-hidden="true"
                className="size-3.5 text-[#9a9da7]"
              />
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}
