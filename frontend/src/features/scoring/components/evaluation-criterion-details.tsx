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
import { getApiErrorMessage } from "@/features/auth/api/auth.api";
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
import {
  getConductScoreDisplayConfig,
  getProfessionalTrainingDisplayConfig,
  type InlineCompetitionAwardDraft,
  type InlineConductScoreDraft,
  type InlineCreditDraft,
  type InlineExtracurricularActivityDraft,
  type InlineGpaDraft,
  type InlineProfessionalTrainingDraft,
  type InlineScientificPublicationDraft,
} from "./evaluation-criterion-card";
import { ruleTypeLabel } from "./evaluation-criterion-score-example";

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
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: "",
    updatedAt: "",
  };
}

export function CriterionConfigurationDetails({
  competitionAwardDraft,
  conductDraft,
  creditDraft,
  criterion,
  extracurricularActivityDraft,
  gpaDraft,
  inlineError,
  onCompetitionAwardChange,
  onConductChange,
  onCreditChange,
  onExtracurricularActivityChange,
  onGpaChange,
  onProfessionalTrainingChange,
  onScientificPublicationChange,
  professionalTrainingDraft,
  scientificPublicationDraft,
}: {
  competitionAwardDraft: InlineCompetitionAwardDraft | null;
  conductDraft: InlineConductScoreDraft | null;
  creditDraft: InlineCreditDraft | null;
  criterion: EvaluationCriterion;
  extracurricularActivityDraft: InlineExtracurricularActivityDraft | null;
  gpaDraft: InlineGpaDraft | null;
  inlineError: string | null;
  onCompetitionAwardChange: (val: CriterionInput) => void;
  onConductChange: (patch: Partial<InlineConductScoreDraft["config"]>) => void;
  onCreditChange: (patch: Partial<CreditRegulationConfig>) => void;
  onExtracurricularActivityChange: (val: CriterionInput) => void;
  onGpaChange: (patch: Partial<GpaIncrementConfig>) => void;
  onProfessionalTrainingChange: (patch: Partial<ProfessionalTrainingConfig>) => void;
  onScientificPublicationChange: (val: CriterionInput) => void;
  professionalTrainingDraft: InlineProfessionalTrainingDraft | null;
  scientificPublicationDraft: InlineScientificPublicationDraft | null;
}) {
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig = getProfessionalTrainingDisplayConfig(criterion);

  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";

  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";

  const isScientificPublication =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some((r) => r.metricCode === "PUBLICATION_TYPE_STATUS" || r.metricCode === "AUTHOR_ROLE");

  if (isScientificPublication) {
    return (
      <ScientificPublicationDetails
        criterion={criterion}
        draftValue={scientificPublicationDraft?.value ?? null}
        onChange={onScientificPublicationChange}
        inlineError={inlineError}
      />
    );
  }

  if (isExtracurricularActivity) {
    return (
      <ExtracurricularActivityDetails
        criterion={criterion}
        draftValue={extracurricularActivityDraft?.value ?? null}
        onChange={onExtracurricularActivityChange}
        inlineError={inlineError}
      />
    );
  }

  if (isCompetitionAward) {
    return (
      <CompetitionAwardDetails
        criterion={criterion}
        draftValue={competitionAwardDraft?.value ?? null}
        onChange={onCompetitionAwardChange}
        inlineError={inlineError}
      />
    );
  }

  if (criterion.gpaConfig) {
    const config = gpaDraft?.config ?? criterion.gpaConfig;
    const { baseScore, gpaIncrement, maximumGpa, minimumGpa, pointsPerIncrement } = config;
    const scale =
      config.scale ?? (maximumGpa > 4 ? 10 : 4);

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {gpaDraft ? (
            <>
              <EditableGpaMinimumField
                minimumGpa={minimumGpa}
                scale={scale}
                onChange={onGpaChange}
              />
              <EditableConfigurationField
                label="ĐIỂM TẠI GPA TỐI THIỂU"
                value={baseScore}
                onChange={(value) => onGpaChange({ baseScore: value })}
              />
              <EditableConfigurationField
                label="ĐƠN VỊ TĂNG GPA"
                value={gpaIncrement}
                step="0.01"
                onChange={(value) => onGpaChange({ gpaIncrement: value })}
              />
              <EditableConfigurationField
                label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ"
                value={pointsPerIncrement}
                onChange={(value) => onGpaChange({ pointsPerIncrement: value })}
              />
            </>
          ) : (
            <>
              <ConfigurationField label="GPA TỐI THIỂU" value={`${minimumGpa} /${scale}`} />
              <ConfigurationField
                label="ĐIỂM TẠI GPA TỐI THIỂU"
                value={`${baseScore} điểm`}
              />
              <ConfigurationField label="ĐƠN VỊ TĂNG GPA" value={gpaIncrement} />
              <ConfigurationField
                label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ"
                value={`${pointsPerIncrement} điểm`}
              />
            </>
          )}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          Sinh viên đạt GPA {minimumGpa} nhận {baseScore} điểm quy đổi. Sau đó,
          cứ mỗi {gpaIncrement} GPA tăng thêm sẽ được cộng {pointsPerIncrement} điểm,
          áp dụng đến GPA {maximumGpa}.
        </p>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  if (conductDraft) {
    const { config } = conductDraft;
    const hasBonusMilestone =
      Number.isFinite(config.bonusThreshold) && Number.isFinite(config.additionalBonus);

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="ĐIỂM RÈN LUYỆN TỐI THIỂU"
            value={config.minimumScore}
            onChange={(minimumScore) => onConductChange({ minimumScore })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.bonusScore}
            onChange={(bonusScore) => onConductChange({ bonusScore })}
          />
          <EditableConfigurationField
            label="MỐC ĐẠT THƯỞNG THÊM"
            value={config.bonusThreshold}
            onChange={(bonusThreshold) => onConductChange({ bonusThreshold })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonus}
            onChange={(additionalBonus) => onConductChange({ additionalBonus })}
          />
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          {hasBonusMilestone ? (
            <>
              Sinh viên đạt từ {config.minimumScore} đến dưới {config.bonusThreshold} điểm rèn luyện nhận {config.bonusScore} điểm quy đổi.
              Từ {config.bonusThreshold} điểm trở lên nhận thêm {config.additionalBonus} điểm, tổng cộng {config.bonusScore + config.additionalBonus} điểm quy đổi.
            </>
          ) : (
            <>Nhập cả mốc đạt thưởng thêm và điểm thưởng thêm để áp dụng mức thưởng này.</>
          )}
        </p>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  if (conductScoreConfig) {
    const {
      additionalBonus,
      bonusScore,
      bonusThreshold,
      minimumScore,
    } = conductScoreConfig;
    const hasBonusMilestone = bonusThreshold !== null && additionalBonus !== null;
    const minimumRange = minimumScore === null ? "chưa cấu hình" : `${minimumScore} /100`;

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ConfigurationField label="ĐIỂM RÈN LUYỆN TỐI THIỂU" value={minimumRange} />
          <ConfigurationField label="ĐIỂM THƯỞNG" value={`${bonusScore} điểm`} />
          {hasBonusMilestone ? (
            <>
              <ConfigurationField
                label="MỐC ĐẠT THƯỞNG THÊM"
                value={`${bonusThreshold} /100`}
              />
              <ConfigurationField
                label="ĐIỂM THƯỞNG THÊM"
                value={`${additionalBonus} điểm`}
              />
            </>
          ) : null}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          {hasBonusMilestone ? (
            <>
              Sinh viên đạt từ {minimumScore} đến dưới {bonusThreshold} điểm rèn luyện nhận {bonusScore} điểm quy đổi.
              Từ {bonusThreshold} điểm trở lên nhận thêm {additionalBonus} điểm, tổng cộng {bonusScore + additionalBonus} điểm quy đổi.
            </>
          ) : (
            <>Sinh viên đạt từ {minimumScore} điểm rèn luyện nhận {bonusScore} điểm quy đổi.</>
          )}
        </p>
      </section>
    );
  }

  if (criterion.creditConfig) {
    return (
      <CreditRegulationDetails
        config={creditDraft?.config ?? criterion.creditConfig}
        criterion={criterion}
        inlineError={creditDraft ? inlineError : null}
        isEditing={Boolean(creditDraft)}
        onChange={onCreditChange}
      />
    );
  }

  if (professionalTrainingConfig || professionalTrainingDraft) {
    const config = professionalTrainingDraft?.config ?? professionalTrainingConfig!;
    return (
      <ProfessionalTrainingDetails
        config={config}
        criterion={criterion}
        inlineError={professionalTrainingDraft ? inlineError : null}
        isEditing={Boolean(professionalTrainingDraft)}
        onChange={onProfessionalTrainingChange}
      />
    );
  }

  if (criterion.rules.length) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e]">
            Giới hạn và cách tổng hợp điểm
          </h4>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <ConfigurationField
              label="Điểm quy đổi tối đa"
              value={`${criterion.maxScore} điểm`}
            />
            <ConfigurationField label="Hệ số trọng số" value={criterion.weight} />
            <ConfigurationField
              label="Điểm khi không khớp quy tắc"
              value={`${criterion.fallbackScore} điểm`}
            />
          </dl>
        </div>

        <div className="mt-5 border-t border-[#e0e3e6] pt-5">
          <h4 className="text-sm font-semibold text-[#191c1e]">
            Điều kiện quy đổi ({criterion.rules.length} quy tắc)
          </h4>
        </div>
        <ol className="mt-3 grid gap-3">
          {criterion.rules.map((rule, index) => (
            <li
              key={rule.id}
              className="rounded-lg border border-[#e0e3e6] bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#002b6b]">
                  Quy tắc {index + 1}
                </p>
                <span className="rounded-full bg-[#d9e2ff] px-2.5 py-1 text-[12px] font-semibold text-[#1c448c]">
                  {rule.convertedScore} điểm
                </span>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                <ConfigurationField
                  label="Loại quy tắc"
                  value={ruleTypeLabel(rule.ruleType)}
                />
                <ConfigurationField label="Dữ liệu đầu vào" value={metricLabel(rule.metricCode)} />
                {rule.ruleType === "NUMERIC_RANGE" ? (
                  <>
                    <ConfigurationField label="Cận dưới" value={rule.minValue ?? "Không giới hạn"} />
                    <ConfigurationField
                      label="Tính cận dưới"
                      value={rule.minInclusive ? "Có" : "Không"}
                    />
                    <ConfigurationField label="Cận trên" value={rule.maxValue ?? "Không giới hạn"} />
                    <ConfigurationField
                      label="Tính cận trên"
                      value={rule.maxInclusive ? "Có" : "Không"}
                    />
                  </>
                ) : (
                  <ConfigurationField
                    label="Giá trị so khớp"
                    value={rule.categoryValue || "Chưa cấu hình"}
                  />
                )}
              </dl>
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">
        Cấu hình tính điểm
      </h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <ConfigurationField
          label="Điểm quy đổi tối đa"
          value={`${criterion.maxScore} điểm`}
        />
        <ConfigurationField label="Hệ số trọng số" value={criterion.weight} />
        <ConfigurationField
          label="Điểm khi không có quy tắc phù hợp"
          value={`${criterion.fallbackScore} điểm`}
        />
      </dl>
      <p className="mt-3 rounded-lg border border-[#e7c76b] bg-[#fff9e8] px-3 py-2.5 text-[13px] leading-[18px] text-[#66572d]">
        Tiêu chí này chưa có công thức hoặc quy tắc quy đổi cụ thể. Mọi dữ liệu đầu vào
        hiện áp dụng điểm khi không có quy tắc phù hợp.
      </p>
    </section>
  );
}

function CreditRegulationDetails({
  config,
  criterion,
  inlineError,
  isEditing,
  onChange,
}: {
  config: CreditRegulationConfig;
  criterion: EvaluationCriterion;
  inlineError: string | null;
  isEditing: boolean;
  onChange: (patch: Partial<CreditRegulationConfig>) => void;
}) {
  const hasBonusMilestone =
    Number.isFinite(config.bonusCreditThreshold) &&
    Number.isFinite(config.additionalBonusScore);
  const hasFailedCreditConfig =
    config.allowFailedCredits &&
    Number.isFinite(config.allowedFailedCredits) &&
    Number.isFinite(config.penaltyPerFailedCredit);
  const additionalBonusScore = config.additionalBonusScore ?? 0;

  if (isEditing) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="TÍN CHỈ TỐI THIỂU"
            value={config.minimumPassedCredits}
            onChange={(minimumPassedCredits) => onChange({ minimumPassedCredits })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.baseBonusScore}
            onChange={(baseBonusScore) => onChange({ baseBonusScore })}
          />
          <EditableConfigurationField
            label="MỐC TÍN CHỈ THƯỞNG THÊM"
            value={config.bonusCreditThreshold ?? Number.NaN}
            onChange={(bonusCreditThreshold) => onChange({ bonusCreditThreshold })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonusScore ?? Number.NaN}
            onChange={(additionalBonusScore) => onChange({ additionalBonusScore })}
          />
        </dl>
        <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white p-3 text-[13px] text-[#273142]">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#191c1e]">
            <input
              type="checkbox"
              checked={config.allowFailedCredits}
              onChange={(event) => onChange({ allowFailedCredits: event.target.checked })}
              className="size-4 accent-[#002b6b]"
            />
            Cho phép rớt môn
          </label>
          {config.allowFailedCredits ? (
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <EditableConfigurationField
                label="SỐ TÍN CHỈ CHO PHÉP RỚT"
                value={config.allowedFailedCredits ?? Number.NaN}
                onChange={(allowedFailedCredits) => onChange({ allowedFailedCredits })}
              />
              <EditableConfigurationField
                label="ĐIỂM TRỪ MỖI TÍN CHỈ RỚT"
                value={config.penaltyPerFailedCredit ?? Number.NaN}
                onChange={(penaltyPerFailedCredit) => onChange({ penaltyPerFailedCredit })}
              />
            </dl>
          ) : null}
        </div>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ConfigurationField
          label="TÍN CHỈ TỐI THIỂU"
          value={`${config.minimumPassedCredits} tín chỉ`}
        />
        <ConfigurationField label="ĐIỂM THƯỞNG" value={`${config.baseBonusScore} điểm`} />
        {hasBonusMilestone ? (
          <>
            <ConfigurationField
              label="MỐC TÍN CHỈ THƯỞNG THÊM"
              value={`${config.bonusCreditThreshold} tín chỉ`}
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value={`${additionalBonusScore} điểm`}
            />
          </>
        ) : null}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        Sinh viên đạt từ {config.minimumPassedCredits} tín chỉ nhận {config.baseBonusScore} điểm quy đổi.
        {hasBonusMilestone ? (
          <> Từ {config.bonusCreditThreshold} tín chỉ nhận thêm {additionalBonusScore} điểm, tổng cộng {config.baseBonusScore + additionalBonusScore} điểm.</>
        ) : null}
      </p>
      <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        <p className="font-semibold text-[#191c1e]">Điều kiện rớt môn</p>
        {hasFailedCreditConfig ? (
          <p className="mt-1">
            Được rớt tối đa {config.allowedFailedCredits} tín chỉ; mỗi tín chỉ rớt trừ {config.penaltyPerFailedCredit} điểm.
            Vượt giới hạn này, hồ sơ không đủ điều kiện xét.
          </p>
        ) : (
          <p className="mt-1">Không cho phép rớt môn.</p>
        )}
      </div>
    </section>
  );
}

function ProfessionalTrainingDetails({
  config,
  criterion,
  inlineError,
  isEditing,
  onChange,
}: {
  config: ProfessionalTrainingConfig | {
    allowOnline: boolean;
    allowOffline: boolean;
    minimumDurationHours: number | null;
    baseBonusScore: number;
    additionalBonusDurationHours: number | null;
    additionalBonusScore: number | null;
  };
  criterion: EvaluationCriterion;
  inlineError: string | null;
  isEditing: boolean;
  onChange: (patch: Partial<ProfessionalTrainingConfig>) => void;
}) {
  const courseFormats = [
    config.allowOnline ? "online" : null,
    config.allowOffline ? "offline" : null,
  ].filter((format): format is string => Boolean(format));

  const hasBonusMilestone =
    Number.isFinite(config.additionalBonusDurationHours) &&
    Number.isFinite(config.additionalBonusScore) &&
    config.additionalBonusDurationHours !== null &&
    config.additionalBonusScore !== null;
  const additionalBonusScore = config.additionalBonusScore ?? 0;
  const minimumDurationHours = Number.isFinite(config.minimumDurationHours) && config.minimumDurationHours !== null
    ? config.minimumDurationHours
    : 0;
  const baseBonusScore = Number.isFinite(config.baseBonusScore) ? config.baseBonusScore : criterion.maxScore || 0;

  if (isEditing) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <EditableConfigurationField
            label="SỐ GIỜ TỐI THIỂU"
            value={config.minimumDurationHours ?? Number.NaN}
            onChange={(minimumDurationHours) => onChange({ minimumDurationHours })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG"
            value={config.baseBonusScore}
            onChange={(baseBonusScore) => onChange({ baseBonusScore })}
          />
          <EditableConfigurationField
            label="SỐ GIỜ THƯỞNG THÊM"
            value={config.additionalBonusDurationHours ?? Number.NaN}
            onChange={(additionalBonusDurationHours) => onChange({ additionalBonusDurationHours })}
          />
          <EditableConfigurationField
            label="ĐIỂM THƯỞNG THÊM"
            value={config.additionalBonusScore ?? Number.NaN}
            onChange={(additionalBonusScore) => onChange({ additionalBonusScore })}
          />
        </dl>
        <fieldset className="mt-3 rounded-lg border border-[#e0e3e6] bg-white p-3.5 text-[13px] text-[#273142]">
          <legend className="text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
            HÌNH THỨC KHÓA HỌC ĐƯỢC CHẤP NHẬN
          </legend>
          <div className="mt-2 flex flex-wrap gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#191c1e]">
              <input
                type="checkbox"
                checked={config.allowOnline}
                onChange={(event) => onChange({ allowOnline: event.target.checked })}
                className="size-4 accent-[#002b6b]"
              />
              Khóa học online
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-medium text-[#191c1e]">
              <input
                type="checkbox"
                checked={config.allowOffline}
                onChange={(event) => onChange({ allowOffline: event.target.checked })}
                className="size-4 accent-[#002b6b]"
              />
              Khóa học offline
            </label>
          </div>
        </fieldset>
        {inlineError ? (
          <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
      <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ConfigurationField
          label="SỐ GIỜ TỐI THIỂU"
          value={`${minimumDurationHours} giờ`}
        />
        <ConfigurationField
          label="ĐIỂM THƯỞNG"
          value={`${baseBonusScore} điểm`}
        />
        {hasBonusMilestone ? (
          <>
            <ConfigurationField
              label="SỐ GIỜ THƯỞNG THÊM"
              value={`${config.additionalBonusDurationHours} giờ`}
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value={`${additionalBonusScore} điểm`}
            />
          </>
        ) : (
          <>
            <ConfigurationField
              label="SỐ GIỜ THƯỞNG THÊM"
              value="chưa cấu hình"
            />
            <ConfigurationField
              label="ĐIỂM THƯỞNG THÊM"
              value="0 điểm"
            />
          </>
        )}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        {hasBonusMilestone ? (
          <>
            Sinh viên hoàn thành khóa học {courseFormats.length ? courseFormats.join(" hoặc ") : "được chấp nhận"} từ {minimumDurationHours} đến dưới {config.additionalBonusDurationHours} giờ nhận {baseBonusScore} điểm quy đổi.
            Từ {config.additionalBonusDurationHours} giờ trở lên nhận thêm {additionalBonusScore} điểm, tổng cộng {baseBonusScore + additionalBonusScore} điểm quy đổi.
          </>
        ) : (
          <>Sinh viên hoàn thành khóa học {courseFormats.length ? courseFormats.join(" hoặc ") : "được chấp nhận"} từ {minimumDurationHours} giờ nhận {baseBonusScore} điểm quy đổi.</>
        )}
      </p>
    </section>
  );
}

function ConfigurationField({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">{label}</dt>
      <dd className="mt-1 break-words text-[13px] font-semibold leading-4 text-[#191c1e]">
        {value}
      </dd>
    </div>
  );
}

function EditableGpaMinimumField({
  minimumGpa,
  scale,
  onChange,
}: {
  minimumGpa: number;
  scale: 4 | 10;
  onChange: (patch: Partial<GpaIncrementConfig>) => void;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">GPA TỐI THIỂU</dt>
      <dd className="mt-1 flex h-8 overflow-hidden rounded-md border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
        <input
          aria-label="GPA tối thiểu"
          type="number"
          step="0.01"
          min="0"
          value={Number.isFinite(minimumGpa) ? minimumGpa : ""}
          onChange={(event) =>
            onChange({
              minimumGpa:
                event.target.value === "" ? Number.NaN : Number(event.target.value),
            })
          }
          className="min-w-0 flex-1 border-0 bg-transparent px-2 text-[13px] font-semibold outline-none"
        />
        <span className="flex items-center px-1 text-[13px] font-semibold text-[#434651]">/</span>
        <select
          aria-label="Thang điểm GPA"
          value={scale}
          onChange={(event) => {
            const nextScale = Number(event.target.value) as 4 | 10;
            onChange({ scale: nextScale, maximumGpa: nextScale });
          }}
          className="w-10 border-0 border-l border-[#c4c6d2] bg-[#f2f4f7] px-1 text-center text-[13px] font-semibold text-[#434651] outline-none"
        >
          <option value={4}>4</option>
          <option value={10}>10</option>
        </select>
      </dd>
    </div>
  );
}

function EditableConfigurationField({
  label,
  onChange,
  step = "any",
  value,
}: {
  label: string;
  onChange: (value: number) => void;
  step?: string;
  value: number;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] font-medium leading-4 text-[#747782]">{label}</dt>
      <dd className="mt-1">
        <input
          aria-label={label}
          type="number"
          min="0"
          step={step}
          value={Number.isFinite(value) ? value : ""}
          onChange={(event) =>
            onChange(event.target.value === "" ? Number.NaN : Number(event.target.value))
          }
          className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-[13px] font-semibold outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
        />
      </dd>
    </div>
  );
}


function CompetitionAwardDetails({
  criterion,
  draftValue = null,
  onChange,
  inlineError,
}: {
  criterion: EvaluationCriterion;
  draftValue?: CriterionInput | null;
  onChange?: (val: CriterionInput) => void;
  inlineError?: string | null;
}) {
  const [selectedLevel, setSelectedLevel] = useState("school");

  const levels = [
    { code: "school", label: "Cấp trường" },
    { code: "provincial", label: "Cấp tỉnh/TP" },
    { code: "national", label: "Cấp quốc gia" },
    { code: "international", label: "Cấp quốc tế" },
  ];

  const currentLevel = levels.find((lvl) => lvl.code === selectedLevel) ?? levels[0];

  const currentRules: (ScoringRuleInput & { id?: string })[] = (
    draftValue ? draftValue.rules : criterion.rules
  ).map((rule, idx) => ({
    id: "id" in rule ? (rule.id as string) : `draft-${idx}`,
    ruleType: rule.ruleType,
    metricCode: rule.metricCode,
    minValue: rule.minValue ?? undefined,
    minInclusive: rule.minInclusive ?? undefined,
    maxValue: rule.maxValue ?? undefined,
    maxInclusive: rule.maxInclusive ?? undefined,
    categoryValue: rule.categoryValue ?? undefined,
    convertedScore: rule.convertedScore,
  }));
  const weight = draftValue ? (Number.isFinite(draftValue.weight) ? draftValue.weight : 1) : (Number.isFinite(criterion.weight) ? criterion.weight : 1);

  const isEditing = Boolean(draftValue);

  const scores = getCompetitionAwardScores(currentRules);

  const handleScoreChange = (levelCode: string, rankId: string, score: number) => {
    if (!onChange || !draftValue) return;
    const nextScores = {
      ...scores,
      [levelCode]: {
        ...scores[levelCode],
        [rankId]: score,
      },
    };
    onChange(withCompetitionAwardConfig(draftValue, nextScores));
  };

  const filteredRules = currentRules.filter((rule) => {
    if (!rule.categoryValue) return false;
    const prefix = `${currentLevel.label} -`;
    const suffix = `(${currentLevel.label})`;
    const val = rule.categoryValue.trim().toLowerCase();
    return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
  });

  const prizeRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) => r.group === "PRIZE" && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) return rankDiff;
      return b.convertedScore - a.convertedScore;
    });

  const medalRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) => r.group === "MEDAL" && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) return rankDiff;
      return b.convertedScore - a.convertedScore;
    });

  const prizeRanks = AWARD_RANKS.filter((r) => r.group === "PRIZE");
  const medalRanks = AWARD_RANKS.filter((r) => r.group === "MEDAL");

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#cbd5e1]/40 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2">
            <Trophy className="size-4 text-amber-500" />
            Quy định điểm giải thưởng — {currentLevel.label}
          </h4>
          <p className="text-xs text-[#747782] mt-0.5">Chọn cấp cuộc thi bên phải để xem hoặc chỉnh sửa chi tiết điểm quy đổi.</p>
        </div>
        <div className="w-full sm:w-60">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs font-semibold text-[#344054] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
          >
            {levels.map((lvl) => {
              const count = currentRules.filter((rule) => {
                if (!rule.categoryValue) return false;
                const prefix = `${lvl.label} -`;
                const suffix = `(${lvl.label})`;
                const val = rule.categoryValue.trim().toLowerCase();
                return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
              }).length;
              return (
                <option key={lvl.code} value={lvl.code}>
                  {lvl.label} ({count} giải đã cấu hình)
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-4 shadow-sm">
        {/* Cột Giải thưởng */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-[#2563eb] uppercase tracking-wide border-b border-[#e2e8f0] pb-1.5 flex items-center gap-1.5">
            <Award className="size-4" />
            Giải thưởng {isEditing ? "" : `(${prizeRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {prizeRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div key={rank.id} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm min-h-12">
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="text-[10px] font-normal text-[#64748b] shrink-0">
                          (×{weight} = {scoreVal * weight}đ)
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : prizeRules.length > 0 ? (
            <div className="grid gap-2">
              {prizeRules.map((rule, idx) => (
                <div key={rule.id ?? idx} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm">
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(" - ") ? rule.categoryValue.split(" - ")[1] : rule.categoryValue}
                  </span>
                  <span className="font-bold text-[#002b6b] shrink-0 ml-2">
                    {rule.convertedScore}đ <span className="text-[10px] font-normal text-[#64748b]">(×{weight} = {rule.convertedScore * weight}đ)</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có giải thưởng nào được cấu hình cho cấp này.</p>
          )}
        </div>

        {/* Cột Huy chương */}
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-[#d97706] uppercase tracking-wide border-b border-[#e2e8f0] pb-1.5 flex items-center gap-1.5">
            <Medal className="size-4" />
            Huy chương {isEditing ? "" : `(${medalRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {medalRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div key={rank.id} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm min-h-12">
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="text-[10px] font-normal text-[#64748b] shrink-0">
                          (×{weight} = {scoreVal * weight}đ)
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : medalRules.length > 0 ? (
            <div className="grid gap-2">
              {medalRules.map((rule, idx) => (
                <div key={rule.id ?? idx} className="flex justify-between items-center rounded-lg bg-white px-3 py-2 border border-[#cbd5e1] text-xs shadow-sm">
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(" - ") ? rule.categoryValue.split(" - ")[1] : rule.categoryValue}
                  </span>
                  <span className="font-bold text-[#002b6b] shrink-0 ml-2">
                    {rule.convertedScore}đ <span className="text-[10px] font-normal text-[#64748b]">(×{weight} = {rule.convertedScore * weight}đ)</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có huy chương nào được cấu hình cho cấp này.</p>
          )}
        </div>
      </div>
      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}

function ExtracurricularActivityDetails({
  criterion,
  draftValue,
  onChange,
  inlineError,
}: {
  criterion: EvaluationCriterion;
  draftValue: CriterionInput | null;
  onChange: (value: CriterionInput) => void;
  inlineError: string | null;
}) {
  const isEditing = !!draftValue;
  const currentRules = draftValue ? draftValue.rules : criterion.rules;
  const weight = draftValue ? draftValue.weight : criterion.weight;

  const scores = getExtracurricularScores(currentRules as any[]);

  const handleToggleActivity = (activityId: string, checked: boolean) => {
    if (!onChange || !draftValue) return;
    const nextScores = { ...scores };
    if (checked) {
      nextScores[activityId] = scores[activityId] ?? 5;
    } else {
      delete nextScores[activityId];
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) newSum += val;
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleScoreChange = (activityId: string, score: number) => {
    if (!onChange || !draftValue) return;
    const nextScores = {
      ...scores,
      [activityId]: score,
    };
    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleMaxScoreChange = (val: number) => {
    if (!onChange || !draftValue) return;
    onChange(withExtracurricularConfig(draftValue, scores, val));
  };

  let currentSum = 0;
  Object.values(scores).forEach((val) => {
    if (Number.isFinite(val)) currentSum += val;
  });

  const isAllSelected = EXTRACURRICULAR_ACTIVITIES.every(
    (activity) => scores[activity.id] !== undefined
  );

  const handleSelectAll = () => {
    if (!onChange || !draftValue) return;
    const nextScores: Record<string, number> = {};
    if (!isAllSelected) {
      EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
        nextScores[activity.id] = scores[activity.id] ?? 5;
      });
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) newSum += val;
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  return (
    <section aria-label="Chi tiết cấu hình ngoại khóa" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#cbd5e1]/40 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2">
            <Activity className="size-4 text-emerald-500" />
            Quy định hoạt động ngoại khóa
          </h4>
          <p className="text-xs text-[#747782] mt-0.5">
            {isEditing
              ? "Tick chọn các hoạt động ngoại khóa được chấp nhận và nhập điểm."
              : "Danh sách hoạt động ngoại khóa được tính điểm quy đổi."}
          </p>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleSelectAll}
            className="text-[11px] font-semibold text-[#395ca5] hover:text-[#002b6b] px-2.5 py-1.5 rounded-lg bg-[#f0f4fc] hover:bg-[#e1ecfa] transition-colors shrink-0 self-start sm:self-center"
          >
            {isAllSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
          </button>
        )}
      </div>

      <div className="grid gap-3">
        {EXTRACURRICULAR_ACTIVITIES.map((activity) => {
          const isChecked = scores[activity.id] !== undefined;
          const scoreVal = scores[activity.id] ?? Number.NaN;
          const Icon = activity.icon;

          if (!isEditing && !isChecked) return null;

          return (
            <div
              key={activity.id}
              className={`flex justify-between items-center rounded-lg bg-white px-3 py-2.5 border text-xs shadow-xs min-h-12 ${
                isChecked ? "border-[#cbd5e1]" : "border-[#e2e8f0] opacity-60"
              }`}
            >
              <div
                className={`flex items-center gap-2.5 ${isEditing ? "cursor-pointer select-none" : ""}`}
                onClick={() => isEditing && handleToggleActivity(activity.id, !isChecked)}
              >
                {isEditing && (
                  <div className="shrink-0">
                    {isChecked ? (
                      <CheckSquare className="size-4 text-[#395ca5]" />
                    ) : (
                      <Square className="size-4 text-[#94a3b8]" />
                    )}
                  </div>
                )}
                <div className={`p-1.5 rounded-md ${isChecked ? "bg-[#f4f7ff] text-[#395ca5]" : "bg-[#f8fafc] text-[#64748b]"}`}>
                  <Icon className="size-4" />
                </div>
                <div>
                  <span className="font-semibold text-[#334155] block">{activity.label}</span>
                  <span className="text-[10px] text-[#64748b]">{activity.description}</span>
                </div>
              </div>

              {isChecked && (
                <div className="flex items-center gap-2 shrink-0 ml-4">
                  {isEditing ? (
                    <>
                      <input
                        aria-label={activity.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                          handleScoreChange(activity.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                    </>
                  ) : (
                    <span className="font-bold text-[#002b6b] shrink-0">
                      {scoreVal}đ
                    </span>
                  )}
                  {Number.isFinite(scoreVal) && (
                    <span className="text-[10px] font-normal text-[#64748b]">
                      (×{weight} = {scoreVal * weight}đ)
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {!isEditing && currentSum === 0 && (
          <p className="text-xs text-[#94a3b8] italic pl-1">Chưa có hoạt động ngoại khóa nào được cấu hình.</p>
        )}
      </div>

      <div className="bg-[#f8fafc] border border-[#cbd5e1] rounded-xl p-4 mt-2">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Điểm tối đa quy đổi</span>
            {isEditing ? (
              <div className="mt-1 flex items-center gap-2">
                <input
                  aria-label="Điểm tối đa"
                  type="number"
                  min="0"
                  value={Number.isFinite(draftValue.maxScore) ? draftValue.maxScore : ""}
                  onChange={(e) => {
                    const val = e.target.value === "" ? Number.NaN : Number(e.target.value);
                    handleMaxScoreChange(val);
                  }}
                  className="h-8 w-24 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                  placeholder="Điểm tối đa"
                />
                <span className="text-xs font-semibold text-[#002b6b]">đ</span>
              </div>
            ) : (
              <span className="block text-sm font-semibold text-[#002b6b] mt-1">{criterion.maxScore}đ</span>
            )}
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Hệ số trọng số</span>
            <span className="block text-sm font-semibold text-[#334155] mt-1">{weight}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-[#64748b] uppercase tracking-wide">Tổng điểm tối đa sau trọng số</span>
            <span className="block text-sm font-bold text-[#002b6b] mt-1">
              {(isEditing ? draftValue.maxScore : criterion.maxScore) * weight}đ
            </span>
          </div>
        </div>
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}

function ScientificPublicationDetails({
  criterion,
  draftValue,
  inlineError,
  onChange,
}: {
  criterion: EvaluationCriterion;
  draftValue: CriterionInput | null;
  inlineError: string | null;
  onChange: (value: CriterionInput) => void;
}) {
  const isEditing = Boolean(draftValue);
  const rules = draftValue ? draftValue.rules : criterion.rules;
  const weight = draftValue ? draftValue.weight : criterion.weight;

  const baseRows = getPublicationBaseRows(rules as any[]);
  const authorRoleRows = getPublicationAuthorRoleRows(rules as any[]);

  const maxBase = Math.max(0, ...baseRows.map((r) => (Number.isFinite(r.score) ? r.score : 0)));
  const maxRole = Math.max(0, ...authorRoleRows.map((r) => (Number.isFinite(r.score) ? r.score : 0)));
  const calculatedMax = maxBase + maxRole;

  if (isEditing && draftValue) {
    return (
      <ScientificPublicationConfiguration
        value={draftValue}
        onChange={onChange}
      />
    );
  }

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-[#191c1e] flex items-center gap-2 mb-2">
          <BookOpenCheck className="size-4 text-[#002b6b]" />
          Giới hạn và cách tổng hợp điểm bài báo
        </h4>
        <dl className="grid gap-3 sm:grid-cols-3">
          <ConfigurationField
            label="Điểm quy đổi tối đa"
            value={`${criterion.maxScore || calculatedMax} điểm`}
          />
          <ConfigurationField
            label="Hệ số trọng số"
            value={weight || 1}
          />
          <ConfigurationField
            label="Điểm khi không khớp quy tắc"
            value={`${criterion.fallbackScore || 0} điểm`}
          />
        </dl>
      </div>

      {/* A. Điểm cơ bản theo loại & trạng thái công bố */}
      <div className="rounded-xl border border-[#cbd5e1] bg-white p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
          <h5 className="text-xs font-bold text-[#002b6b] uppercase tracking-wide flex items-center gap-1.5">
            <BookOpen className="size-4 text-[#002b6b]" />
            A. Điểm cơ bản theo loại & trạng thái công bố ({baseRows.length} quy tắc)
          </h5>
        </div>

        {baseRows.length === 0 ? (
          <p className="text-xs text-[#94a3b8] italic">Chưa có quy tắc điểm cơ bản nào được cấu hình.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#475467] font-semibold border-b border-[#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-3">Loại công bố</th>
                  <th className="py-2.5 px-3">Trạng thái công bố</th>
                  <th className="py-2.5 px-3 text-right">Điểm cơ bản</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {baseRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="py-2.5 px-3 font-medium text-[#1e293b]">
                      {row.publicationType || <span className="italic text-gray-400">(Trống)</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center rounded-md bg-[#eef2ff] px-2.5 py-0.5 text-[11px] font-medium text-[#3538cd] border border-[#c7d2fe]">
                        {row.publicationStatus || <span className="italic text-gray-400">(Trống)</span>}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#002b6b]">
                      {row.score ?? 0}đ
                      {Number.isFinite(weight) && weight !== 1 ? (
                        <span className="text-[10px] font-normal text-[#64748b] ml-1">
                          (×{weight} = {(row.score ?? 0) * weight}đ)
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* B. Điểm cộng theo vai trò tác giả */}
      <div className="rounded-xl border border-[#cbd5e1] bg-white p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
          <h5 className="text-xs font-bold text-[#002b6b] uppercase tracking-wide flex items-center gap-1.5">
            <Users className="size-4 text-[#002b6b]" />
            B. Điểm cộng theo vai trò tác giả ({authorRoleRows.length} quy tắc)
          </h5>
        </div>

        {authorRoleRows.length === 0 ? (
          <p className="text-xs text-[#94a3b8] italic">Chưa có quy tắc điểm cộng vai trò tác giả nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#475467] font-semibold border-b border-[#e2e8f0]">
                <tr>
                  <th className="py-2.5 px-3">Vai trò tác giả</th>
                  <th className="py-2.5 px-3 text-right">Điểm cộng thêm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {authorRoleRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#f8fafc] transition-colors">
                    <td className="py-2.5 px-3 font-medium text-[#1e293b]">
                      {row.authorRole || <span className="italic text-gray-400">(Trống)</span>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#002b6b]">
                      +{row.score ?? 0}đ
                      {Number.isFinite(weight) && weight !== 1 ? (
                        <span className="text-[10px] font-normal text-[#64748b] ml-1">
                          (×{weight} = +{(row.score ?? 0) * weight}đ)
                        </span>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] p-3 text-xs text-[#173a75] leading-relaxed">
        <strong>Tổng hợp điểm bài báo: </strong>
        Điểm = [Điểm cơ bản theo loại công bố & trạng thái] + [Điểm cộng vai trò tác giả].
        {weight && weight !== 1 ? ` Điểm cuối cùng = Tổng điểm x Trọng số (${weight}).` : ""}
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">{inlineError}</p>
      ) : null}
    </section>
  );
}
