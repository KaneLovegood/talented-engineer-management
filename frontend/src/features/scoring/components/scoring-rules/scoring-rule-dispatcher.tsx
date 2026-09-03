'use client';

import type { CriterionInput, EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import {
  CriterionConfigurationDetails,
  type InlineStandardDraft,
} from './inspectors/metric-inspectors';
import {
  calculateGpaConfig,
  ConductScoreEditor,
  CreditRegulationEditor,
  GpaEditor,
  ProfessionalTrainingEditor,
} from './metrics/academic/academic-metric';
import { CompetitionAwardConfiguration } from './metrics/achievement/competition-award-metric';
import { ExtracurricularActivityConfiguration } from './metrics/achievement/extracurricular-metric';
import { ForeignLanguageConfiguration } from './metrics/achievement/foreign-language-metric';
import { ScientificPublicationConfiguration } from './metrics/achievement/scientific-publication-metric';

export type MetricKind =
  | 'FOREIGN_LANGUAGE'
  | 'SCIENTIFIC_PUBLICATION'
  | 'COMPETITION_AWARD'
  | 'EXTRACURRICULAR'
  | 'GPA'
  | 'CONDUCT_SCORE'
  | 'CREDIT_REGULATION'
  | 'PROFESSIONAL_TRAINING'
  | 'STANDARD';

export interface MetricDraft {
  kind: MetricKind;
  value: CriterionInput;
}

export function getMetricKind(criterion: EvaluationCriterion): MetricKind {
  const type = criterion.criterionTypeCode ?? criterion.code;
  const metrics = new Set(criterion.rules.map((rule) => rule.metricCode));

  if (criterion.gpaConfig || type === 'GPA') {
    return 'GPA';
  }
  if (type === 'CONDUCT_SCORE' || metrics.has('CONDUCT_SCORE')) {
    return 'CONDUCT_SCORE';
  }
  if (criterion.creditConfig || type === 'CREDIT_REGULATION') {
    return 'CREDIT_REGULATION';
  }
  if (criterion.professionalTrainingConfig || type === 'PROFESSIONAL_TRAINING') {
    return 'PROFESSIONAL_TRAINING';
  }
  if (type === 'COMPETITION_AWARD') {
    return 'COMPETITION_AWARD';
  }
  if (type === 'EXTRACURRICULAR_ACTIVITY') {
    return 'EXTRACURRICULAR';
  }
  if (
    type === 'SCIENTIFIC_PUBLICATION' ||
    metrics.has('PUBLICATION_TYPE_STATUS') ||
    metrics.has('AUTHOR_ROLE')
  ) {
    return 'SCIENTIFIC_PUBLICATION';
  }
  if (
    type === 'FOREIGN_LANGUAGE_CERTIFICATE' ||
    metrics.has('LANGUAGE_CERTIFICATE_LEVEL') ||
    metrics.has('LANGUAGE_CERTIFICATE_SCORE') ||
    metrics.has('LANGUAGE_CERTIFICATE_BONUS')
  ) {
    return 'FOREIGN_LANGUAGE';
  }
  return 'STANDARD';
}

export function getMetricDraft(criterion: EvaluationCriterion): MetricDraft {
  return {
    kind: getMetricKind(criterion),
    value: {
      categoryCode: criterion.categoryCode ?? undefined,
      criterionTypeCode: criterion.criterionTypeCode ?? undefined,
      code: criterion.code,
      name: criterion.name,
      description: criterion.description,
      maxScore: criterion.maxScore,
      weight: criterion.weight,
      fallbackScore: criterion.fallbackScore,
      isMandatory: criterion.isMandatory,
      gpaConfig: criterion.gpaConfig ? { ...criterion.gpaConfig } : undefined,
      creditConfig: criterion.creditConfig ? { ...criterion.creditConfig } : undefined,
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
    },
  };
}

export function ScoringRuleEditor({
  criterionTypeCode,
  value,
  onChange,
}: {
  criterionTypeCode?: string;
  value: CriterionInput;
  onChange: (value: CriterionInput) => void;
}) {
  switch (criterionTypeCode) {
    case 'GPA':
      return (
        <GpaEditor
          calculation={calculateGpaConfig(value.gpaConfig)}
          value={value}
          onChange={onChange}
        />
      );
    case 'CONDUCT_SCORE':
      return <ConductScoreEditor value={value} onChange={onChange} />;
    case 'CREDIT_REGULATION':
      return <CreditRegulationEditor value={value} onChange={onChange} />;
    case 'PROFESSIONAL_TRAINING':
      return <ProfessionalTrainingEditor value={value} onChange={onChange} />;
    case 'COMPETITION_AWARD':
      return <CompetitionAwardConfiguration value={value} onChange={onChange} />;
    case 'EXTRACURRICULAR_ACTIVITY':
      return <ExtracurricularActivityConfiguration value={value} onChange={onChange} />;
    case 'SCIENTIFIC_PUBLICATION':
      return <ScientificPublicationConfiguration value={value} onChange={onChange} />;
    case 'FOREIGN_LANGUAGE_CERTIFICATE':
      return <ForeignLanguageConfiguration value={value} onChange={onChange} />;
    default:
      return null;
  }
}

export function ScoringRuleInspector({ criterion }: { criterion: EvaluationCriterion }) {
  const draft = getMetricDraft(criterion);
  const standardDraft: InlineStandardDraft | null =
    draft.kind === 'STANDARD' ? { value: draft.value } : null;

  return (
    <CriterionConfigurationDetails
      criterion={criterion}
      competitionAwardDraft={null}
      conductDraft={null}
      creditDraft={null}
      extracurricularActivityDraft={null}
      foreignLanguageDraft={null}
      gpaDraft={null}
      inlineError={null}
      professionalTrainingDraft={null}
      scientificPublicationDraft={null}
      standardDraft={standardDraft}
      onCompetitionAwardChange={() => undefined}
      onConductChange={() => undefined}
      onCreditChange={() => undefined}
      onExtracurricularActivityChange={() => undefined}
      onForeignLanguageChange={() => undefined}
      onGpaChange={() => undefined}
      onProfessionalTrainingChange={() => undefined}
      onScientificPublicationChange={() => undefined}
      onStandardChange={() => undefined}
    />
  );
}
