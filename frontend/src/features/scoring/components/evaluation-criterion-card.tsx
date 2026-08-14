"use client";

import {
  Calculator,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type {
  CriteriaProfileDetail,
} from "@/features/programs/types/programs.types";
import {
  validateCompetitionAwardConfig,
} from "@/features/scoring/components/criterion-form/competition-award-configuration";
import {
  validateExtracurricularConfig,
} from "@/features/scoring/components/criterion-form/extracurricular-activity-configuration";
import { validateForeignLanguageConfig } from "@/features/scoring/components/criterion-form/foreign-language-configuration";
import {
  validateScientificPublicationConfig,
} from "@/features/scoring/components/criterion-form/scientific-publication-configuration";
import type {
  CreditRegulationConfig,
  CriterionInput,
  EvaluationCriterion,
  GpaIncrementConfig,
  ProfessionalTrainingConfig,
  ScoringRuleInput,
} from "@/features/scoring/types/scoring.types";
import { validateCriterion } from "@/features/scoring/utils/scoring-validator";

import { CriterionConfigurationDetails } from "./evaluation-criterion-details";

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

export interface InlineGpaDraft {
  config: GpaIncrementConfig;
  weight: number;
}

export interface InlineConductScoreDraft {
  config: {
    additionalBonus: number;
    bonusScore: number;
    bonusThreshold: number;
    minimumScore: number;
  };
  weight: number;
}

export interface InlineCreditDraft {
  config: CreditRegulationConfig;
  weight: number;
}

export interface InlineProfessionalTrainingDraft {
  config: ProfessionalTrainingConfig;
  weight: number;
}

export interface InlineCompetitionAwardDraft {
  value: CriterionInput;
}

export interface InlineExtracurricularActivityDraft {
  value: CriterionInput;
}

export interface InlineScientificPublicationDraft {
  value: CriterionInput;
}

export interface InlineForeignLanguageDraft {
  value: CriterionInput;
}

export interface InlineStandardDraft {
  value: CriterionInput;
}

interface ConductScoreDisplayConfig {
  additionalBonus: number | null;
  bonusScore: number;
  bonusThreshold: number | null;
  minimumScore: number | null;
}

function getInlineGpaDraft(
  criterion: EvaluationCriterion,
): InlineGpaDraft | null {
  if (!criterion.gpaConfig) {return null;}

  return {
    config: {
      ...criterion.gpaConfig,
      scale:
        criterion.gpaConfig.scale ??
        (criterion.gpaConfig.maximumGpa > 4 ? 10 : 4),
    },
    weight: criterion.weight,
  };
}

function getInlineConductScoreDraft(
  criterion: EvaluationCriterion,
): InlineConductScoreDraft | null {
  const config = getConductScoreDisplayConfig(criterion);
  if (!config) {return null;}

  return {
    config: {
      minimumScore: config.minimumScore ?? Number.NaN,
      bonusScore: config.bonusScore,
      bonusThreshold: config.bonusThreshold ?? Number.NaN,
      additionalBonus: config.additionalBonus ?? Number.NaN,
    },
    weight: criterion.weight,
  };
}

function getInlineCreditDraft(
  criterion: EvaluationCriterion,
): InlineCreditDraft | null {
  if (!criterion.creditConfig) {return null;}
  return { config: { ...criterion.creditConfig }, weight: criterion.weight };
}

function getInlineProfessionalTrainingDraft(
  criterion: EvaluationCriterion,
): InlineProfessionalTrainingDraft | null {
  const config = getProfessionalTrainingDisplayConfig(criterion);
  if (!config) {return null;}

  return {
    config: {
      allowOnline: config.allowOnline,
      allowOffline: config.allowOffline,
      minimumDurationHours: config.minimumDurationHours ?? Number.NaN,
      baseBonusScore: config.baseBonusScore,
      additionalBonusDurationHours:
        config.additionalBonusDurationHours ?? Number.NaN,
      additionalBonusScore: config.additionalBonusScore ?? Number.NaN,
    },
    weight: criterion.weight,
  };
}

function getInlineCompetitionAwardDraft(
  criterion: EvaluationCriterion,
): InlineCompetitionAwardDraft | null {
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";
  if (!isCompetitionAward) {return null;}

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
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
    },
  };
}

function getInlineExtracurricularActivityDraft(
  criterion: EvaluationCriterion,
): InlineExtracurricularActivityDraft | null {
  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";
  if (!isExtracurricularActivity) {return null;}

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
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
    },
  };
}

function getInlineScientificPublicationDraft(
  criterion: EvaluationCriterion,
): InlineScientificPublicationDraft | null {
  const isScientificPub =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "PUBLICATION_TYPE_STATUS" ||
        r.metricCode === "AUTHOR_ROLE",
    );
  if (!isScientificPub) {return null;}

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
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
    },
  };
}

function getInlineForeignLanguageDraft(
  criterion: EvaluationCriterion,
): InlineForeignLanguageDraft | null {
  const isForeignLanguage =
    criterion.criterionTypeCode === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.code === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "LANGUAGE_CERTIFICATE_LEVEL" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_SCORE" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_BONUS",
    );
  if (!isForeignLanguage) {return null;}

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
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
    },
  };
}

function getInlineStandardDraft(
  criterion: EvaluationCriterion,
): InlineStandardDraft | null {
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";
  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";
  const isScientificPublication =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "PUBLICATION_TYPE_STATUS" ||
        r.metricCode === "AUTHOR_ROLE",
    );
  const isForeignLanguage =
    criterion.criterionTypeCode === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.code === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "LANGUAGE_CERTIFICATE_LEVEL" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_SCORE" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_BONUS",
    );
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig =
    getProfessionalTrainingDisplayConfig(criterion);

  const isSpecial =
    Boolean(criterion.gpaConfig) ||
    Boolean(conductScoreConfig) ||
    Boolean(criterion.creditConfig) ||
    Boolean(professionalTrainingConfig) ||
    isCompetitionAward ||
    isExtracurricularActivity ||
    isScientificPublication ||
    isForeignLanguage;

  if (isSpecial) {return null;}

  return {
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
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
    },
  };
}

export function getConductScoreDisplayConfig(
  criterion: EvaluationCriterion,
): ConductScoreDisplayConfig | null {
  const conductRules = criterion.rules.filter(
    (rule) => rule.metricCode === "CONDUCT_SCORE",
  );
  if (conductRules.length === 0) {return null;}

  // A bonus configuration makes the base rule exclusive at its upper bound.
  // This identifies each role without depending on the order returned by the API.
  const baseRule =
    conductRules.find((rule) => rule.maxInclusive === false) ?? conductRules[0];
  const bonusRule = conductRules.find((rule) => rule !== baseRule);

  return {
    minimumScore: baseRule.minValue,
    bonusScore: baseRule.convertedScore,
    bonusThreshold: bonusRule?.minValue ?? null,
    additionalBonus: bonusRule
      ? bonusRule.convertedScore - baseRule.convertedScore
      : null,
  };
}

export function getProfessionalTrainingDisplayConfig(
  criterion: EvaluationCriterion,
): {
  allowOnline: boolean;
  allowOffline: boolean;
  minimumDurationHours: number | null;
  baseBonusScore: number;
  additionalBonusDurationHours: number | null;
  additionalBonusScore: number | null;
} | null {
  if (criterion.professionalTrainingConfig) {
    const config = criterion.professionalTrainingConfig;
    return {
      allowOnline: config.allowOnline ?? true,
      allowOffline: config.allowOffline ?? true,
      minimumDurationHours: Number.isFinite(config.minimumDurationHours)
        ? config.minimumDurationHours
        : null,
      baseBonusScore: Number.isFinite(config.baseBonusScore)
        ? config.baseBonusScore
        : criterion.maxScore || 0,
      additionalBonusDurationHours: Number.isFinite(
        config.additionalBonusDurationHours,
      )
        ? config.additionalBonusDurationHours!
        : null,
      additionalBonusScore: Number.isFinite(config.additionalBonusScore)
        ? config.additionalBonusScore!
        : null,
    };
  }

  const isProfessionalType =
    criterion.criterionTypeCode === "PROFESSIONAL_TRAINING" ||
    criterion.code === "PROFESSIONAL_TRAINING" ||
    criterion.name.toLowerCase().includes("bồi dưỡng");

  if (!isProfessionalType) {return null;}

  const trainingRules = criterion.rules;
  if (trainingRules.length > 0) {
    const baseRule =
      trainingRules.find((rule) => rule.maxInclusive === false) ??
      trainingRules[0];
    const bonusRule = trainingRules.find((rule) => rule !== baseRule);

    return {
      allowOnline: true,
      allowOffline: true,
      minimumDurationHours: baseRule?.minValue ?? 0,
      baseBonusScore: baseRule?.convertedScore ?? (criterion.maxScore || 0),
      additionalBonusDurationHours: bonusRule?.minValue ?? null,
      additionalBonusScore: bonusRule
        ? bonusRule.convertedScore - (baseRule?.convertedScore ?? 0)
        : null,
    };
  }

  return {
    allowOnline: true,
    allowOffline: true,
    minimumDurationHours: 0,
    baseBonusScore: criterion.maxScore || 0,
    additionalBonusDurationHours: null,
    additionalBonusScore: null,
  };
}

export function CriterionConfigurationCard({
  categoryLabel,
  criterion,
  criterionTypeLabel,
  existingCriteria,
  isBusy,
  isDraft,
  isEditing,
  onCancelEdit,
  onEdit,
  onPreview,
  onRemove,
  onSave,
}: {
  categoryLabel?: string;
  criterion: EvaluationCriterion;
  criterionTypeLabel?: string;
  existingCriteria: EvaluationCriterion[];
  isBusy: boolean;
  isDraft: boolean;
  isEditing: boolean;
  onCancelEdit: () => void;
  onEdit: () => void;
  onPreview: () => void;
  onRemove: () => void;
  onSave: (input: CriterionInput, id?: string) => Promise<void>;
}) {
  const [gpaDraft, setGpaDraft] = useState<InlineGpaDraft | null>(() =>
    getInlineGpaDraft(criterion),
  );
  const [conductDraft, setConductDraft] =
    useState<InlineConductScoreDraft | null>(() =>
      getInlineConductScoreDraft(criterion),
    );
  const [creditDraft, setCreditDraft] = useState<InlineCreditDraft | null>(() =>
    getInlineCreditDraft(criterion),
  );
  const [professionalTrainingDraft, setProfessionalTrainingDraft] =
    useState<InlineProfessionalTrainingDraft | null>(() =>
      getInlineProfessionalTrainingDraft(criterion),
    );
  const [competitionAwardDraft, setCompetitionAwardDraft] =
    useState<InlineCompetitionAwardDraft | null>(() =>
      getInlineCompetitionAwardDraft(criterion),
    );
  const [extracurricularActivityDraft, setExtracurricularActivityDraft] =
    useState<InlineExtracurricularActivityDraft | null>(() =>
      getInlineExtracurricularActivityDraft(criterion),
    );
  const [scientificPublicationDraft, setScientificPublicationDraft] =
    useState<InlineScientificPublicationDraft | null>(() =>
      getInlineScientificPublicationDraft(criterion),
    );
  const [foreignLanguageDraft, setForeignLanguageDraft] =
    useState<InlineForeignLanguageDraft | null>(() =>
      getInlineForeignLanguageDraft(criterion),
    );
  const [standardDraft, setStandardDraft] =
    useState<InlineStandardDraft | null>(() =>
      getInlineStandardDraft(criterion),
    );
  const [isMandatoryDraft, setIsMandatoryDraft] = useState(
    criterion.isMandatory,
  );
  const [inlineError, setInlineError] = useState<string | null>(null);
  const normalizedName = criterion.name.trim().toLocaleLowerCase();
  const normalizedTypeLabel = criterionTypeLabel?.trim().toLocaleLowerCase();
  const description = criterion.description?.trim();
  const showTypeLabel = Boolean(
    normalizedTypeLabel && normalizedTypeLabel !== normalizedName,
  );
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig =
    getProfessionalTrainingDisplayConfig(criterion);
  const isCompetitionAward =
    criterion.criterionTypeCode === "COMPETITION_AWARD" ||
    criterion.code === "COMPETITION_AWARD";
  const isExtracurricularActivity =
    criterion.criterionTypeCode === "EXTRACURRICULAR_ACTIVITY" ||
    criterion.code === "EXTRACURRICULAR_ACTIVITY";
  const isScientificPublication =
    criterion.criterionTypeCode === "SCIENTIFIC_PUBLICATION" ||
    criterion.code === "SCIENTIFIC_PUBLICATION" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "PUBLICATION_TYPE_STATUS" ||
        r.metricCode === "AUTHOR_ROLE",
    );
  const isForeignLanguage =
    criterion.criterionTypeCode === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.code === "FOREIGN_LANGUAGE_CERTIFICATE" ||
    criterion.rules.some(
      (r) =>
        r.metricCode === "LANGUAGE_CERTIFICATE_LEVEL" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_SCORE" ||
        r.metricCode === "LANGUAGE_CERTIFICATE_BONUS",
    );
  const isInlineGpaEditing = isEditing && Boolean(criterion.gpaConfig);
  const isInlineConductEditing = isEditing && Boolean(conductScoreConfig);
  const isInlineCreditEditing = isEditing && Boolean(criterion.creditConfig);
  const isInlineProfessionalTrainingEditing =
    isEditing && Boolean(professionalTrainingConfig);
  const isInlineCompetitionAwardEditing = isEditing && isCompetitionAward;
  const isInlineExtracurricularActivityEditing =
    isEditing && isExtracurricularActivity;
  const isInlineScientificPublicationEditing =
    isEditing && isScientificPublication;
  const isInlineForeignLanguageEditing = isEditing && isForeignLanguage;
  const isSpecial =
    Boolean(criterion.gpaConfig) ||
    Boolean(conductScoreConfig) ||
    Boolean(criterion.creditConfig) ||
    Boolean(professionalTrainingConfig) ||
    isCompetitionAward ||
    isExtracurricularActivity ||
    isScientificPublication ||
    isForeignLanguage;
  const isInlineStandardEditing = isEditing && !isSpecial;
  const isInlineEditing =
    isInlineGpaEditing ||
    isInlineConductEditing ||
    isInlineCreditEditing ||
    isInlineProfessionalTrainingEditing ||
    isInlineCompetitionAwardEditing ||
    isInlineExtracurricularActivityEditing ||
    isInlineScientificPublicationEditing ||
    isInlineForeignLanguageEditing ||
    isInlineStandardEditing;

  useEffect(() => {
    if (isInlineEditing) {
      if (isInlineGpaEditing) {setGpaDraft(getInlineGpaDraft(criterion));}
      if (isInlineConductEditing)
        {setConductDraft(getInlineConductScoreDraft(criterion));}
      if (isInlineCreditEditing)
        {setCreditDraft(getInlineCreditDraft(criterion));}
      if (isInlineProfessionalTrainingEditing)
        {setProfessionalTrainingDraft(
          getInlineProfessionalTrainingDraft(criterion),
        );}
      if (isInlineCompetitionAwardEditing)
        {setCompetitionAwardDraft(getInlineCompetitionAwardDraft(criterion));}
      if (isInlineExtracurricularActivityEditing)
        {setExtracurricularActivityDraft(
          getInlineExtracurricularActivityDraft(criterion),
        );}
      if (isInlineScientificPublicationEditing)
        {setScientificPublicationDraft(
          getInlineScientificPublicationDraft(criterion),
        );}
      if (isInlineForeignLanguageEditing)
        {setForeignLanguageDraft(getInlineForeignLanguageDraft(criterion));}
      if (isInlineStandardEditing)
        {setStandardDraft(getInlineStandardDraft(criterion));}
      setIsMandatoryDraft(criterion.isMandatory);
      setInlineError(null);
    }
  }, [
    criterion,
    isInlineConductEditing,
    isInlineCreditEditing,
    isInlineEditing,
    isInlineGpaEditing,
    isInlineProfessionalTrainingEditing,
    isInlineCompetitionAwardEditing,
    isInlineExtracurricularActivityEditing,
    isInlineScientificPublicationEditing,
    isInlineForeignLanguageEditing,
    isInlineStandardEditing,
  ]);

  function updateGpaDraft(patch: Partial<InlineGpaDraft["config"]>) {
    setGpaDraft((current) =>
      current
        ? { ...current, config: { ...current.config, ...patch } }
        : current,
    );
  }

  function updateConductDraft(
    patch: Partial<InlineConductScoreDraft["config"]>,
  ) {
    setConductDraft((current) =>
      current
        ? { ...current, config: { ...current.config, ...patch } }
        : current,
    );
  }

  function updateCreditDraft(patch: Partial<CreditRegulationConfig>) {
    setCreditDraft((current) =>
      current
        ? { ...current, config: { ...current.config, ...patch } }
        : current,
    );
  }

  function updateProfessionalTrainingDraft(
    patch: Partial<ProfessionalTrainingConfig>,
  ) {
    setProfessionalTrainingDraft((current) =>
      current
        ? { ...current, config: { ...current.config, ...patch } }
        : current,
    );
  }

  async function saveInlineGpa() {
    if (!gpaDraft) {return;}
    const { config } = gpaDraft;
    const scale = config.scale;

    if (
      !scale ||
      !Number.isFinite(config.minimumGpa) ||
      !Number.isFinite(config.baseScore) ||
      !Number.isFinite(config.gpaIncrement) ||
      !Number.isFinite(config.pointsPerIncrement)
    ) {
      setInlineError("Vui lòng nhập đủ cấu hình GPA.");
      return;
    }
    if (config.minimumGpa >= scale) {
      setInlineError("GPA tối thiểu phải nhỏ hơn thang điểm đã chọn.");
      return;
    }
    if (config.gpaIncrement <= 0) {
      setInlineError("Đơn vị tăng GPA phải lớn hơn 0.");
      return;
    }
    if (config.baseScore < 0 || config.pointsPerIncrement < 0) {
      setInlineError("Điểm quy đổi phải là số không âm.");
      return;
    }

    const exactSteps = (scale - config.minimumGpa) / config.gpaIncrement;
    const steps = Math.round(exactSteps);
    if (Math.abs(exactSteps - steps) > 0.0000001) {
      setInlineError("Khoảng GPA phải chia hết cho đơn vị tăng GPA.");
      return;
    }

    const normalizedConfig = { ...config, scale, maximumGpa: scale };
    const maxScore = Number(
      (config.baseScore + steps * config.pointsPerIncrement).toFixed(4),
    );
    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore,
          weight: Number.isFinite(gpaDraft.weight) ? gpaDraft.weight : 1,
          fallbackScore: 0,
          isMandatory: isMandatoryDraft,
          gpaConfig: normalizedConfig,
          rules: [],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineConduct() {
    if (!conductDraft) {return;}
    const { config } = conductDraft;
    const hasBonusThreshold = Number.isFinite(config.bonusThreshold);
    const hasAdditionalBonus = Number.isFinite(config.additionalBonus);

    if (
      !Number.isFinite(config.minimumScore) ||
      !Number.isFinite(config.bonusScore)
    ) {
      setInlineError("Vui lòng nhập điểm rèn luyện tối thiểu và điểm thưởng.");
      return;
    }
    if (config.minimumScore < 0 || config.minimumScore >= 100) {
      setInlineError("Điểm rèn luyện tối thiểu phải từ 0 đến dưới 100.");
      return;
    }
    if (config.bonusScore < 0) {
      setInlineError("Điểm thưởng không được là số âm.");
      return;
    }
    if (hasBonusThreshold !== hasAdditionalBonus) {
      setInlineError(
        "Mốc đạt thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.",
      );
      return;
    }
    if (
      hasBonusThreshold &&
      (config.bonusThreshold <= config.minimumScore ||
        config.bonusThreshold >= 100)
    ) {
      setInlineError(
        "Mốc đạt thưởng thêm phải lớn hơn điểm tối thiểu và nhỏ hơn 100.",
      );
      return;
    }
    if (hasAdditionalBonus && config.additionalBonus < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }

    const hasBonusMilestone = hasBonusThreshold && hasAdditionalBonus;
    const maximumScore = hasBonusMilestone
      ? config.bonusScore + config.additionalBonus
      : config.bonusScore;
    const baseRule: ScoringRuleInput = {
      ruleType: "NUMERIC_RANGE",
      metricCode: "CONDUCT_SCORE",
      minValue: config.minimumScore,
      minInclusive: true,
      maxValue: hasBonusMilestone ? config.bonusThreshold : 100,
      maxInclusive: !hasBonusMilestone,
      convertedScore: config.bonusScore,
    };

    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore: maximumScore,
          weight: Number.isFinite(conductDraft.weight)
            ? conductDraft.weight
            : 1,
          fallbackScore: 0,
          isMandatory: isMandatoryDraft,
          gpaConfig: undefined,
          rules: hasBonusMilestone
            ? [
                baseRule,
                {
                  ruleType: "NUMERIC_RANGE",
                  metricCode: "CONDUCT_SCORE",
                  minValue: config.bonusThreshold,
                  minInclusive: true,
                  maxValue: 100,
                  maxInclusive: true,
                  convertedScore: maximumScore,
                },
              ]
            : [baseRule],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineCredit() {
    if (!creditDraft) {return;}
    const { config } = creditDraft;
    const hasBonusThreshold = Number.isFinite(config.bonusCreditThreshold);
    const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);

    if (
      !Number.isFinite(config.minimumPassedCredits) ||
      config.minimumPassedCredits < 0 ||
      !Number.isFinite(config.baseBonusScore) ||
      config.baseBonusScore < 0
    ) {
      setInlineError(
        "Vui lòng nhập số tín chỉ tối thiểu và điểm thưởng hợp lệ.",
      );
      return;
    }
    if (hasBonusThreshold !== hasAdditionalBonus) {
      setInlineError(
        "Tín chỉ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.",
      );
      return;
    }
    if (
      hasBonusThreshold &&
      config.bonusCreditThreshold! <= config.minimumPassedCredits
    ) {
      setInlineError(
        "Mốc tín chỉ thưởng thêm phải lớn hơn số tín chỉ tối thiểu.",
      );
      return;
    }
    if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }
    if (
      config.allowFailedCredits &&
      (!Number.isFinite(config.allowedFailedCredits) ||
        config.allowedFailedCredits! < 0 ||
        !Number.isFinite(config.penaltyPerFailedCredit) ||
        config.penaltyPerFailedCredit! < 0)
    ) {
      setInlineError(
        "Vui lòng nhập giới hạn tín chỉ rớt và điểm trừ theo mỗi tín chỉ.",
      );
      return;
    }

    const maximumScore =
      config.baseBonusScore +
      (hasAdditionalBonus ? config.additionalBonusScore! : 0);
    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore: maximumScore,
          weight: Number.isFinite(creditDraft.weight) ? creditDraft.weight : 1,
          fallbackScore: 0,
          isMandatory: isMandatoryDraft,
          creditConfig: config,
          rules: [],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineProfessionalTraining() {
    if (!professionalTrainingDraft) {return;}
    const { config } = professionalTrainingDraft;
    const hasAdditionalHours = Number.isFinite(
      config.additionalBonusDurationHours,
    );
    const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);
    if (!config.allowOnline && !config.allowOffline) {
      setInlineError("Chọn ít nhất một hình thức khóa học được chấp nhận.");
      return;
    }
    if (
      !Number.isFinite(config.minimumDurationHours) ||
      config.minimumDurationHours < 0 ||
      !Number.isFinite(config.baseBonusScore) ||
      config.baseBonusScore < 0
    ) {
      setInlineError("Vui lòng nhập số giờ tối thiểu và điểm thưởng hợp lệ.");
      return;
    }
    if (hasAdditionalHours !== hasAdditionalBonus) {
      setInlineError(
        "Số giờ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.",
      );
      return;
    }
    if (
      hasAdditionalHours &&
      config.additionalBonusDurationHours! <= config.minimumDurationHours
    ) {
      setInlineError("Số giờ thưởng thêm phải lớn hơn số giờ tối thiểu.");
      return;
    }
    if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
      setInlineError("Điểm thưởng thêm không được là số âm.");
      return;
    }
    const maxScore =
      config.baseBonusScore +
      (hasAdditionalBonus ? config.additionalBonusScore! : 0);
    setInlineError(null);
    try {
      await onSave(
        {
          categoryCode: criterion.categoryCode ?? undefined,
          criterionTypeCode: criterion.criterionTypeCode ?? undefined,
          code: criterion.code,
          name: criterion.name,
          description: criterion.description,
          maxScore,
          weight: Number.isFinite(professionalTrainingDraft.weight)
            ? professionalTrainingDraft.weight
            : 1,
          fallbackScore: 0,
          isMandatory: isMandatoryDraft,
          professionalTrainingConfig: config,
          rules: [],
        },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineCompetitionAward() {
    if (!competitionAwardDraft) {return;}
    const { value: draftValue } = competitionAwardDraft;

    const validationIssues = validateCompetitionAwardConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        { ...draftValue, isMandatory: isMandatoryDraft },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineExtracurricularActivity() {
    if (!extracurricularActivityDraft) {return;}
    const { value: draftValue } = extracurricularActivityDraft;

    const validationIssues = validateExtracurricularConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        { ...draftValue, isMandatory: isMandatoryDraft },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineScientificPublication() {
    if (!scientificPublicationDraft) {return;}
    const { value: draftValue } = scientificPublicationDraft;

    const validationIssues = validateScientificPublicationConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        { ...draftValue, isMandatory: isMandatoryDraft },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineForeignLanguage() {
    if (!foreignLanguageDraft) {return;}
    const { value: draftValue } = foreignLanguageDraft;

    const validationIssues = validateForeignLanguageConfig(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0]);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        { ...draftValue, isMandatory: isMandatoryDraft },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  async function saveInlineStandard() {
    if (!standardDraft) {return;}
    const { value: draftValue } = standardDraft;

    const validationIssues = validateCriterion(draftValue);
    if (validationIssues.length > 0) {
      setInlineError(validationIssues[0].message);
      return;
    }

    setInlineError(null);
    try {
      await onSave(
        { ...draftValue, isMandatory: isMandatoryDraft },
        criterion.id,
      );
    } catch (error) {
      setInlineError(
        error instanceof Error ? error.message : "Không thể lưu tiêu chí.",
      );
    }
  }

  const inlineWeight = isInlineGpaEditing
    ? gpaDraft?.weight
    : isInlineConductEditing
      ? conductDraft?.weight
      : isInlineCreditEditing
        ? creditDraft?.weight
        : isInlineProfessionalTrainingEditing
          ? professionalTrainingDraft?.weight
          : isInlineCompetitionAwardEditing
            ? competitionAwardDraft?.value.weight
            : isInlineExtracurricularActivityEditing
              ? extracurricularActivityDraft?.value.weight
              : isInlineScientificPublicationEditing
                ? scientificPublicationDraft?.value.weight
                : isInlineForeignLanguageEditing
                  ? foreignLanguageDraft?.value.weight
                  : isInlineStandardEditing
                    ? standardDraft?.value.weight
                    : undefined;

  return (
    <article
      className={`overflow-hidden rounded-xl bg-white transition-all duration-200 ${
        criterion.isMandatory
          ? "border-l-4 border-l-[#ba1a1a] border-t border-r border-b border-[#ffcdd2] shadow-[0_4px_20px_rgba(186,26,26,0.06)]"
          : "border border-[#c4c6d2] shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
      }`}
    >
      <header className="flex flex-col gap-4 border-b border-[#e0e3e6] px-5 py-4 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {categoryLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Nhóm {categoryLabel}
              </span>
            ) : null}
            {showTypeLabel ? (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Loại {criterionTypeLabel}
              </span>
            ) : null}
            {isInlineEditing ? (
              <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-[#ffdad6] px-2.5 text-[11px] font-semibold text-[#93000a] focus-within:ring-2 focus-within:ring-[#ba1a1a]/35">
                <input
                  type="checkbox"
                  checked={isMandatoryDraft}
                  onChange={(event) =>
                    setIsMandatoryDraft(event.target.checked)
                  }
                  className="size-3.5 rounded border-[#ba1a1a] text-[#ba1a1a] focus:ring-[#ba1a1a]"
                />
                Bắt buộc
              </label>
            ) : criterion.isMandatory ? (
              <span className="rounded-full border border-[#ffb4ab] bg-[#ffdad6] px-2.5 py-1 text-[11px] font-semibold text-[#93000a]">
                Bắt buộc · Dừng đánh giá nếu không đạt
              </span>
            ) : null}
            {isInlineEditing && inlineWeight !== undefined ? (
              <label className="flex h-7 items-center gap-1 rounded-full bg-[#f2f4f7] px-2.5 text-[11px] font-medium text-[#434651]">
                <span>Trọng số</span>
                <input
                  aria-label="Trọng số"
                  type="number"
                  step="0.1"
                  min="0"
                  value={Number.isFinite(inlineWeight) ? inlineWeight : ""}
                  onChange={(event) => {
                    const weight =
                      event.target.value === ""
                        ? Number.NaN
                        : Number(event.target.value);
                    if (isInlineGpaEditing) {
                      setGpaDraft((current) =>
                        current ? { ...current, weight } : current,
                      );
                    } else if (isInlineConductEditing) {
                      setConductDraft((current) =>
                        current ? { ...current, weight } : current,
                      );
                    } else if (isInlineCreditEditing) {
                      setCreditDraft((current) =>
                        current ? { ...current, weight } : current,
                      );
                    } else if (isInlineProfessionalTrainingEditing) {
                      setProfessionalTrainingDraft((current) =>
                        current ? { ...current, weight } : current,
                      );
                    } else if (isInlineCompetitionAwardEditing) {
                      setCompetitionAwardDraft((current) =>
                        current
                          ? { ...current, value: { ...current.value, weight } }
                          : current,
                      );
                    } else if (isInlineExtracurricularActivityEditing) {
                      setExtracurricularActivityDraft((current) =>
                        current
                          ? { ...current, value: { ...current.value, weight } }
                          : current,
                      );
                    } else if (isInlineScientificPublicationEditing) {
                      setScientificPublicationDraft((current) =>
                        current
                          ? { ...current, value: { ...current.value, weight } }
                          : current,
                      );
                    } else if (isInlineForeignLanguageEditing) {
                      setForeignLanguageDraft((current) =>
                        current
                          ? { ...current, value: { ...current.value, weight } }
                          : current,
                      );
                    } else if (isInlineStandardEditing) {
                      setStandardDraft((current) =>
                        current
                          ? { ...current, value: { ...current.value, weight } }
                          : current,
                      );
                    }
                  }}
                  className="h-5 w-10 border-0 bg-transparent p-0 text-center text-[11px] font-semibold outline-none focus:ring-0"
                />
              </label>
            ) : (
              <span className="rounded-full bg-[#f2f4f7] px-2.5 py-1 text-[11px] font-medium text-[#434651]">
                Trọng số {criterion.weight}
              </span>
            )}
            <span className="rounded-full border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1 text-[11px] font-semibold text-[#1d4ed8]">
              Điểm quy đổi tối đa: {criterion.maxScore} điểm
            </span>
          </div>
          <h3 className="mt-3 font-[family-name:var(--font-hanken)] text-xl leading-6 font-semibold text-[#191c1e]">
            {criterion.name}
          </h3>
          {description ? (
            <p className="mt-1 max-w-4xl text-[13px] leading-[18px] text-[#62656f]">
              {description}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onPreview}
            className="h-9 border-[#395ca5] bg-white px-3 text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Calculator aria-hidden="true" className="size-4" />
            Thử tính điểm
          </Button>
          {isDraft ? (
            isInlineEditing ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy}
                  onClick={onCancelEdit}
                  className="h-9 bg-white px-3"
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    void (isInlineGpaEditing
                      ? saveInlineGpa()
                      : isInlineConductEditing
                        ? saveInlineConduct()
                        : isInlineCreditEditing
                          ? saveInlineCredit()
                          : isInlineProfessionalTrainingEditing
                            ? saveInlineProfessionalTraining()
                            : isInlineCompetitionAwardEditing
                              ? saveInlineCompetitionAward()
                              : isInlineExtracurricularActivityEditing
                                ? saveInlineExtracurricularActivity()
                                : isInlineScientificPublicationEditing
                                  ? saveInlineScientificPublication()
                                  : isInlineForeignLanguageEditing
                                    ? saveInlineForeignLanguage()
                                    : saveInlineStandard())
                  }
                  className="h-9 bg-[#002b6b] px-3 text-white hover:bg-[#1a428a]"
                >
                  {isBusy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Save aria-hidden="true" className="size-4" />
                  )}
                  {isBusy ? "Đang lưu..." : "Lưu"}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onEdit}
                  className="h-9 bg-white px-3"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                  Chỉnh sửa
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={isBusy}
                  onClick={onRemove}
                  className="h-9 px-3"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                  Xóa
                </Button>
              </>
            )
          ) : (
            <span className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#f2f4f7] px-3 text-[12px] font-semibold text-[#62656f]">
              <LockKeyhole aria-hidden="true" className="size-4" />
              Phiên bản đã khóa
            </span>
          )}
        </div>
      </header>

      <div className="p-5 sm:p-6">
        <CriterionConfigurationDetails
          criterion={criterion}
          conductDraft={isInlineConductEditing ? conductDraft : null}
          creditDraft={isInlineCreditEditing ? creditDraft : null}
          gpaDraft={isInlineGpaEditing ? gpaDraft : null}
          professionalTrainingDraft={
            isInlineProfessionalTrainingEditing
              ? professionalTrainingDraft
              : null
          }
          competitionAwardDraft={
            isInlineCompetitionAwardEditing ? competitionAwardDraft : null
          }
          extracurricularActivityDraft={
            isInlineExtracurricularActivityEditing
              ? extracurricularActivityDraft
              : null
          }
          scientificPublicationDraft={
            isInlineScientificPublicationEditing
              ? scientificPublicationDraft
              : null
          }
          foreignLanguageDraft={
            isInlineForeignLanguageEditing ? foreignLanguageDraft : null
          }
          standardDraft={isInlineStandardEditing ? standardDraft : null}
          inlineError={inlineError}
          onConductChange={updateConductDraft}
          onCreditChange={updateCreditDraft}
          onGpaChange={updateGpaDraft}
          onProfessionalTrainingChange={updateProfessionalTrainingDraft}
          onCompetitionAwardChange={(val) =>
            setCompetitionAwardDraft({ value: val })
          }
          onExtracurricularActivityChange={(val) =>
            setExtracurricularActivityDraft({ value: val })
          }
          onScientificPublicationChange={(val) =>
            setScientificPublicationDraft({ value: val })
          }
          onForeignLanguageChange={(val) =>
            setForeignLanguageDraft({ value: val })
          }
          onStandardChange={(val) => setStandardDraft({ value: val })}
        />
      </div>
    </article>
  );
}
