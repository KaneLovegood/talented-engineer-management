"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Copy,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  AlertTriangle,
  BookOpenCheck,
  CircleCheck,
  Eye,
  FileQuestion,
  RefreshCw,
  Award,
  Medal,
  Trophy,
  CheckSquare,
  Square,
  HeartHandshake,
  Users,
  BookOpen,
  Dumbbell,
  Activity,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  CardGridSkeleton,
  DetailSkeleton,
  Skeleton,
  TableSkeleton,
} from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAuthSession } from "@/features/auth/components/auth-session-provider";
import {
  getCriteriaProfile,
  getCriteriaProfiles,
} from "@/features/programs/api/programs.api";
import { CriteriaProfileDetailDialog } from "@/features/programs/components/criteria-profile-detail-dialog";
import { criteriaProfilesQueryOptions } from "@/features/programs/hooks/programs.queries";
import type {
  CriteriaProfileDetail,
  CriteriaProfileOption,
} from "@/features/programs/types/programs.types";
import {
  cloneVersion,
  copyCriteria,
  createRuleSet,
  deleteCriterion,
  listCriteria,
  listRuleSets,
  listVersions,
  publishVersion,
  saveCriterion,
  scoringErrorMessage,
} from "@/features/scoring/api/scoring.api";
import { CriterionErrorBoundary } from "@/features/scoring/components/criterion-error-boundary";
import { CriterionForm } from "@/features/scoring/components/criterion-form";
import {
  AWARD_LEVELS,
  AWARD_RANKS,
  getAwardRankIndex,
  validateCompetitionAwardConfig,
  getCompetitionAwardScores,
  withCompetitionAwardConfig,
} from "@/features/scoring/components/criterion-form/competition-award-configuration";
import {
  validateExtracurricularConfig,
  getExtracurricularScores,
  withExtracurricularConfig,
  EXTRACURRICULAR_ACTIVITIES,
} from "@/features/scoring/components/criterion-form/extracurricular-activity-configuration";
import { formatLanguageRuleCondition } from "@/features/scoring/components/criterion-form/foreign-language-configuration";
import {
  ScientificPublicationConfiguration,
  getPublicationAuthorRoleRows,
  getPublicationBaseRows,
  validateScientificPublicationConfig,
} from "@/features/scoring/components/criterion-form/scientific-publication-configuration";
import {
  criterionCatalogQueryOptions,
  criteriaQueryOptions,
  ruleSetsQueryOptions,
  scoringQueryKeys,
  versionsQueryOptions,
} from "@/features/scoring/hooks/scoring.queries";
import type {
  CriterionInput,
  CreditRegulationConfig,
  EvaluationCriterion,
  GpaIncrementConfig,
  ProfessionalTrainingConfig,
  RuleSetVersion,
  ScoringRuleInput,
  ScoringRuleSet,
} from "@/features/scoring/types/scoring.types";
import { useViewportActivation } from "@/hooks/use-viewport-activation";

const fieldClass =
  "h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20";

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: "Điểm rèn luyện",
  GPA: "Điểm trung bình",
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

function toSystemTemplateCriterion(
  item: CriteriaProfileDetail["items"][number],
): EvaluationCriterion {
  return {
    id: item.code,
    versionId: "SYSTEM",
    code: item.code,
    categoryCode: null,
    criterionTypeCode: null,
    name: item.name,
    description: `Điều kiện: ${item.condition}. Điểm: ${item.pointsDescription}.`,
    maxScore: 0,
    weight: 1,
    fallbackScore: 0,
    isMandatory: false,
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: "",
    updatedAt: "",
  };
}

export function CriterionScoreExampleDialog({
  criterion,
  onClose,
}: {
  criterion: EvaluationCriterion;
  onClose: () => void;
}) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="criterion-example-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.25)]"
      >
        <header className="sticky top-0 flex items-start justify-between gap-4 border-b border-[#e0e3e6] bg-white p-5">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.06em] text-[#395ca5] uppercase">
              {criterion.name}
            </p>
            <h2 id="criterion-example-title" className="mt-1 text-xl font-bold">
              Ví dụ tính điểm: {criterion.name}
            </h2>
            <p className="mt-1 text-sm text-[#434651]">
              Nhập một giá trị thực tế để kiểm tra điểm quy đổi của cấu hình hiện tại.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng ví dụ tính điểm"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-[#eceef1] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <CriterionScoreExample criterion={criterion} />
      </section>
    </div>
  );
}

function CriterionScoreExample({
  criterion,
}: {
  criterion: EvaluationCriterion;
}) {
  const isGpa = Boolean(criterion.gpaConfig);
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";

  const metricCodes = [...new Set(criterion.rules.map((rule) => rule.metricCode))];
  const [metricCode, setMetricCode] = useState(metricCodes[0] ?? "");
  const [value, setValue] = useState(() => initialExampleValue(criterion));

  const [awardLevelCode, setAwardLevelCode] = useState(() => {
    const firstRule = criterion.rules[0];
    if (firstRule?.categoryValue) {
      const foundLevel = AWARD_LEVELS.find((l) =>
        firstRule.categoryValue?.toLowerCase().includes(l.label.toLowerCase()),
      );
      if (foundLevel) return foundLevel.code;
    }
    return AWARD_LEVELS[0].code;
  });

  const [awardRankId, setAwardRankId] = useState(() => {
    const firstRule = criterion.rules[0];
    if (firstRule?.categoryValue) {
      const foundRank = AWARD_RANKS.find((r) =>
        firstRule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      if (foundRank) return foundRank.id;
    }
    return AWARD_RANKS[0].id;
  });

  const activeLevel = AWARD_LEVELS.find((l) => l.code === awardLevelCode) ?? AWARD_LEVELS[0];
  const activeRank = AWARD_RANKS.find((r) => r.id === awardRankId) ?? AWARD_RANKS[0];
  const competitionAwardValue = `${activeLevel.label} - ${activeRank.label}`;

  const valueToCalculate = isCompetitionAward ? competitionAwardValue : value;

  const result = isGpa
    ? calculateGpaExample(criterion, valueToCalculate)
    : calculateRuleExample(criterion, metricCode, valueToCalculate);

  const categoryOptions = useMemo(() => {
    const options: Array<{ label: string; value: string }> = [];
    criterion.rules.forEach((rule) => {
      if (rule.categoryValue && rule.categoryValue.trim() !== "") {
        const trimmed = rule.categoryValue.trim();
        if (!options.some((option) => option.value === trimmed)) {
          options.push({
            label: formatLanguageRuleCondition(trimmed),
            value: trimmed,
          });
        }
      }
    });
    return options;
  }, [criterion.rules]);

  const isNumericInput = isGpa || criterion.rules.some((rule) => rule.ruleType === "NUMERIC_RANGE");

  return (
    <div className="p-5">
      <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
        {isCompetitionAward ? (
          <>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                CẤP CUỘC THI
              </span>
              <select
                value={awardLevelCode}
                onChange={(event) => setAwardLevelCode(event.target.value)}
                className={fieldClass}
              >
                {AWARD_LEVELS.map((level) => (
                  <option key={level.code} value={level.code}>
                    {level.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                HẠNG GIẢI / HUY CHƯƠNG
              </span>
              <select
                value={awardRankId}
                onChange={(event) => setAwardRankId(event.target.value)}
                className={fieldClass}
              >
                <optgroup label="Hạng giải">
                  {AWARD_RANKS.filter((r) => r.group === "PRIZE").map((rank) => (
                    <option key={rank.id} value={rank.id}>
                      {rank.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Huy chương">
                  {AWARD_RANKS.filter((r) => r.group === "MEDAL").map((rank) => (
                    <option key={rank.id} value={rank.id}>
                      {rank.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
          </>
        ) : (
          <>
            {metricCodes.length > 1 ? (
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                  DỮ LIỆU ĐẦU VÀO
                </span>
                <select
                  value={metricCode}
                  onChange={(event) => setMetricCode(event.target.value)}
                  className={fieldClass}
                >
                  {metricCodes.map((code) => (
                    <option key={code} value={code}>{metricLabel(code)}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className={`block ${metricCodes.length > 1 ? "" : "sm:col-span-2"}`}>
              <span className="mb-1.5 block text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
                {isGpa ? "GPA THỰC TẾ" : "GIÁ TRỊ CẦN KIỂM TRA"}
              </span>
              {isNumericInput ? (
                <input
                  type="number"
                  step={isGpa ? "0.01" : "any"}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                />
              ) : categoryOptions.length > 0 ? (
                <select
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                >
                  {categoryOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  className={fieldClass}
                />
              )}
            </label>
          </>
        )}
      </div>

      <aside aria-live="polite" className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4">
        <h3 className="text-sm font-semibold text-[#002b6b]">
          {isGpa ? "Minh họa theo cấu hình hiện tại" : "Kết quả minh họa"}
        </h3>
        {isGpa && criterion.gpaConfig ? (
          <GpaScoreExplanation
            config={criterion.gpaConfig}
            gpa={Number(value)}
            result={result}
            weight={criterion.weight}
          />
        ) : (
          <>
            <p className="mt-2 text-sm leading-5 text-[#273142]">{result.explanation}</p>
            <p className="mt-3 text-lg font-semibold text-[#002b6b]">
              Điểm cuối: {result.finalScore} điểm
            </p>
          </>
        )}
      </aside>

      <p className="mt-4 text-[12px] leading-4 text-[#62656f]">
        Đây là minh họa phía giao diện dựa trên cấu hình đang lưu; khi công bố, server vẫn kiểm tra lại toàn bộ quy tắc.
      </p>
    </div>
  );
}

function GpaScoreExplanation({
  config,
  gpa,
  result,
  weight,
}: {
  config: GpaIncrementConfig;
  gpa: number;
  result: ReturnType<typeof calculateGpaExample>;
  weight: number;
}) {
  const canShowExample = Number.isFinite(gpa) && result.convertedScore !== undefined;

  return (
    <div className="mt-2 grid gap-1 text-sm leading-5 text-[#273142]">
      <p>GPA {config.minimumGpa} nhận {config.baseScore} điểm quy đổi.</p>
      <p>Mỗi tăng {config.gpaIncrement} GPA cộng thêm {config.pointsPerIncrement} điểm.</p>
      <p>
        Trọng số: (Điểm quy đổi) × (Trọng số) = <strong>Điểm cuối cùng</strong>.
      </p>
      {canShowExample ? (
        <p>
          Ví dụ GPA {gpa}: <strong>{result.convertedScore} × {weight} = {result.finalScore} điểm.</strong>
        </p>
      ) : (
        <p>{result.explanation}</p>
      )}
    </div>
  );
}

function initialExampleValue(criterion: EvaluationCriterion): string {
  if (criterion.gpaConfig) return String(criterion.gpaConfig.minimumGpa);
  const firstRule = criterion.rules[0];
  if (!firstRule) return "";
  return firstRule.ruleType === "NUMERIC_RANGE"
    ? String(firstRule.minValue ?? "")
    : (firstRule.categoryValue ?? "");
}

function calculateGpaExample(criterion: EvaluationCriterion, value: string) {
  const config = criterion.gpaConfig;
  const gpa = Number(value);
  if (!config || !Number.isFinite(gpa)) {
    return {
      explanation: "Nhập GPA hợp lệ để xem kết quả.",
      finalScore: 0,
      convertedScore: undefined,
    };
  }
  if (gpa < config.minimumGpa || gpa > config.maximumGpa) {
    const finalScore = Number((criterion.fallbackScore * criterion.weight).toFixed(4));
    return {
      explanation: `GPA phải nằm trong khoảng ${config.minimumGpa} đến ${config.maximumGpa}. Điểm cuối = ${criterion.fallbackScore} × ${criterion.weight} = ${finalScore} điểm.`,
      finalScore,
      convertedScore: undefined,
    };
  }
  const increments = Math.floor((gpa - config.minimumGpa) / config.gpaIncrement + 1e-9);
  const convertedScore = Number((config.baseScore + increments * config.pointsPerIncrement).toFixed(4));
  const finalScore = Number((convertedScore * criterion.weight).toFixed(4));
  return {
    explanation: `Điểm cuối = [${config.baseScore} + ⌊(${gpa} − ${config.minimumGpa}) / ${config.gpaIncrement}⌋ × ${config.pointsPerIncrement}] × ${criterion.weight} = [${config.baseScore} + ${increments} × ${config.pointsPerIncrement}] × ${criterion.weight} = ${finalScore} điểm.`,
    finalScore,
    convertedScore,
  };
}

function calculateRuleExample(
  criterion: EvaluationCriterion,
  metricCode: string,
  value: string,
) {
  const matchedRule = criterion.rules.find((rule) => {
    if (rule.metricCode !== metricCode) return false;
    if (rule.ruleType === "NUMERIC_RANGE") {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue) || rule.minValue === null || rule.maxValue === null) return false;
      const meetsLower = rule.minInclusive ? numericValue >= rule.minValue : numericValue > rule.minValue;
      const meetsUpper = rule.maxInclusive ? numericValue <= rule.maxValue : numericValue < rule.maxValue;
      return meetsLower && meetsUpper;
    }
    return value.trim() === (rule.categoryValue ?? "").trim();
  });
  const convertedScore = matchedRule?.convertedScore ?? criterion.fallbackScore;
  const finalScore = Number((convertedScore * criterion.weight).toFixed(4));
  const displayValue = formatLanguageRuleCondition(value);
  return {
    explanation: matchedRule
      ? `Giá trị “${displayValue}” khớp quy tắc ${ruleCondition(matchedRule)} và nhận ${convertedScore} điểm quy đổi; nhân trọng số ${criterion.weight}.`
      : `Không có quy tắc phù hợp cho giá trị “${displayValue}”; áp dụng điểm mặc định ${criterion.fallbackScore}, rồi nhân trọng số ${criterion.weight}.`,
    finalScore,
    convertedScore: undefined,
  };
}

export function ruleTypeLabel(
  ruleType: EvaluationCriterion["rules"][number]["ruleType"],
): string {
  if (ruleType === "NUMERIC_RANGE") return "Khoảng số";
  if (ruleType === "CATEGORY_MATCH") return "Khớp danh mục";
  return "Giá trị chính xác";
}

function ruleCondition(rule: EvaluationCriterion["rules"][number]): string {
  if (rule.ruleType !== "NUMERIC_RANGE") {
    return formatLanguageRuleCondition(rule.categoryValue ?? undefined);
  }
  const lowerOperator = rule.minInclusive ? "≤" : "<";
  const upperOperator = rule.maxInclusive ? "≤" : "<";
  return `${rule.minValue ?? "−∞"} ${lowerOperator} ${metricLabel(rule.metricCode)} ${upperOperator} ${rule.maxValue ?? "+∞"}`;
}
