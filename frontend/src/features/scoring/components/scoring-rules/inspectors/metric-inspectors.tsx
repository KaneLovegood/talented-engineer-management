'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BookOpen,
  CheckSquare,
  Medal,
  Plus,
  Square,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { CriteriaProfileDetail } from '@/features/programs/types/programs.types';
import {
  AWARD_RANKS,
  getAwardRankIndex,
  getCompetitionAwardScores,
  withCompetitionAwardConfig,
} from '@/features/scoring/components/scoring-rules/metrics/achievement/competition-award-metric';
import {
  EXTRACURRICULAR_ACTIVITIES,
  getExtracurricularScores,
  withExtracurricularConfig,
} from '@/features/scoring/components/scoring-rules/metrics/achievement/extracurricular-metric';
import {
  CERTIFICATE_OPTIONS,
  formatLanguageRuleCondition,
  type LanguageBonusRowState,
  LanguageMinimumScoreField,
  type LanguageRuleRowState,
  parseRulesToLanguageBonusRows,
  parseRulesToLanguageRows,
  withForeignLanguageConfig,
} from '@/features/scoring/components/scoring-rules/metrics/achievement/foreign-language-metric';
import {
  AUTHOR_ROLE_SUGGESTIONS,
  type AuthorRoleRow,
  type BaseScoreRow,
  getPublicationAuthorRoleRows,
  getPublicationBaseRows,
  PUBLICATION_STATUS_SUGGESTIONS,
  PUBLICATION_TYPE_SUGGESTIONS,
  withScientificPublicationConfig,
} from '@/features/scoring/components/scoring-rules/metrics/achievement/scientific-publication-metric';
import {
  emptyRule,
  RuleRow,
} from '@/features/scoring/components/scoring-rules/metrics/standard/standard-rule-metric';
import { criterionCatalogQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type {
  CreditRegulationConfig,
  CriterionInput,
  EvaluationCriterion,
  GpaIncrementConfig,
  ProfessionalTrainingConfig,
  ScoringRuleInput,
} from '@/features/scoring/types/scoring.types';

import { ruleTypeLabel } from '../../scoring-criteria/criterion/scoring-criterion-score-example';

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

export function getConductScoreDisplayConfig(criterion: EvaluationCriterion) {
  const rules = criterion.rules.filter((rule) => rule.metricCode === 'CONDUCT_SCORE');
  if (rules.length === 0) {
    return null;
  }
  const base = rules.find((rule) => rule.maxInclusive === false) ?? rules[0];
  const bonus = rules.find((rule) => rule !== base);
  return {
    minimumScore: base.minValue,
    bonusScore: base.convertedScore,
    bonusThreshold: bonus?.minValue ?? null,
    additionalBonus: bonus ? bonus.convertedScore - base.convertedScore : null,
  };
}

export function getProfessionalTrainingDisplayConfig(criterion: EvaluationCriterion) {
  if (criterion.professionalTrainingConfig) {
    return {
      ...criterion.professionalTrainingConfig,
      allowOnline: criterion.professionalTrainingConfig.allowOnline ?? true,
      allowOffline: criterion.professionalTrainingConfig.allowOffline ?? true,
    };
  }
  if (
    criterion.criterionTypeCode !== 'PROFESSIONAL_TRAINING' &&
    criterion.code !== 'PROFESSIONAL_TRAINING'
  ) {
    return null;
  }
  const base = criterion.rules.find((rule) => rule.maxInclusive === false) ?? criterion.rules[0];
  const bonus = criterion.rules.find((rule) => rule !== base);
  return {
    allowOnline: true,
    allowOffline: true,
    minimumDurationHours: base?.minValue ?? 0,
    baseBonusScore: base?.convertedScore ?? criterion.maxScore,
    additionalBonusDurationHours: bonus?.minValue ?? null,
    additionalBonusScore: bonus ? bonus.convertedScore - (base?.convertedScore ?? 0) : null,
  };
}

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const metricLabels: Record<string, string> = {
  CONDUCT_SCORE: 'Điểm rèn luyện',
  GPA: 'Điểm trung bình',
};

function metricLabel(metricCode: string): string {
  return metricLabels[metricCode] ?? metricCode;
}

function toSystemTemplateCriterion(
  item: CriteriaProfileDetail['items'][number],
): EvaluationCriterion {
  return {
    id: item.code,
    versionId: 'SYSTEM',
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
    createdAt: '',
    updatedAt: '',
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
  foreignLanguageDraft,
  onForeignLanguageChange,
  standardDraft,
  onStandardChange,
}: {
  competitionAwardDraft: InlineCompetitionAwardDraft | null;
  conductDraft: InlineConductScoreDraft | null;
  creditDraft: InlineCreditDraft | null;
  criterion: EvaluationCriterion;
  extracurricularActivityDraft: InlineExtracurricularActivityDraft | null;
  gpaDraft: InlineGpaDraft | null;
  inlineError: string | null;
  onCompetitionAwardChange: (val: CriterionInput) => void;
  onConductChange: (patch: Partial<InlineConductScoreDraft['config']>) => void;
  onCreditChange: (patch: Partial<CreditRegulationConfig>) => void;
  onExtracurricularActivityChange: (val: CriterionInput) => void;
  onGpaChange: (patch: Partial<GpaIncrementConfig>) => void;
  onProfessionalTrainingChange: (patch: Partial<ProfessionalTrainingConfig>) => void;
  onScientificPublicationChange: (val: CriterionInput) => void;
  professionalTrainingDraft: InlineProfessionalTrainingDraft | null;
  scientificPublicationDraft: InlineScientificPublicationDraft | null;
  foreignLanguageDraft: InlineForeignLanguageDraft | null;
  onForeignLanguageChange: (val: CriterionInput) => void;
  standardDraft: InlineStandardDraft | null;
  onStandardChange: (val: CriterionInput) => void;
}) {
  const conductScoreConfig = getConductScoreDisplayConfig(criterion);
  const professionalTrainingConfig = getProfessionalTrainingDisplayConfig(criterion);

  const isCompetitionAward =
    criterion.criterionTypeCode === 'COMPETITION_AWARD' || criterion.code === 'COMPETITION_AWARD';

  const isExtracurricularActivity =
    criterion.criterionTypeCode === 'EXTRACURRICULAR_ACTIVITY' ||
    criterion.code === 'EXTRACURRICULAR_ACTIVITY';

  const isForeignLanguage =
    criterion.criterionTypeCode === 'FOREIGN_LANGUAGE_CERTIFICATE' ||
    criterion.code === 'FOREIGN_LANGUAGE_CERTIFICATE' ||
    criterion.rules.some(
      (r) =>
        r.metricCode === 'LANGUAGE_CERTIFICATE_LEVEL' ||
        r.metricCode === 'LANGUAGE_CERTIFICATE_SCORE' ||
        r.metricCode === 'LANGUAGE_CERTIFICATE_BONUS',
    );

  if (isForeignLanguage) {
    return (
      <ForeignLanguageDetails
        criterion={criterion}
        draftValue={foreignLanguageDraft?.value ?? null}
        onChange={onForeignLanguageChange}
        inlineError={inlineError}
      />
    );
  }

  const isScientificPublication =
    criterion.criterionTypeCode === 'SCIENTIFIC_PUBLICATION' ||
    criterion.code === 'SCIENTIFIC_PUBLICATION' ||
    criterion.rules.some(
      (r) => r.metricCode === 'PUBLICATION_TYPE_STATUS' || r.metricCode === 'AUTHOR_ROLE',
    );

  const isSpecial =
    Boolean(criterion.gpaConfig) ||
    Boolean(conductScoreConfig) ||
    Boolean(criterion.creditConfig) ||
    Boolean(professionalTrainingConfig) ||
    isCompetitionAward ||
    isExtracurricularActivity ||
    isScientificPublication ||
    isForeignLanguage;

  if (!isSpecial && standardDraft) {
    return (
      <StandardDetails
        criterion={criterion}
        draftValue={standardDraft.value}
        onChange={onStandardChange}
        inlineError={inlineError}
      />
    );
  }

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
    const scale = config.scale ?? (maximumGpa > 4 ? 10 : 4);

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
              <ConfigurationField label="ĐIỂM TẠI GPA TỐI THIỂU" value={`${baseScore} điểm`} />
              <ConfigurationField label="ĐƠN VỊ TĂNG GPA" value={gpaIncrement} />
              <ConfigurationField
                label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ"
                value={`${pointsPerIncrement} điểm`}
              />
            </>
          )}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          Sinh viên đạt GPA {minimumGpa} nhận {baseScore} điểm quy đổi. Sau đó, cứ mỗi{' '}
          {gpaIncrement} GPA tăng thêm sẽ được cộng {pointsPerIncrement} điểm, áp dụng đến GPA{' '}
          {maximumGpa}.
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
              Sinh viên đạt từ {config.minimumScore} đến dưới {config.bonusThreshold} điểm rèn luyện
              nhận {config.bonusScore} điểm quy đổi. Từ {config.bonusThreshold} điểm trở lên nhận
              thêm {config.additionalBonus} điểm, tổng cộng{' '}
              {config.bonusScore + config.additionalBonus} điểm quy đổi.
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
    const { additionalBonus, bonusScore, bonusThreshold, minimumScore } = conductScoreConfig;
    const hasBonusMilestone = bonusThreshold !== null && additionalBonus !== null;
    const minimumRange = minimumScore === null ? 'chưa cấu hình' : `${minimumScore} /100`;

    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`}>
        <h4 className="text-sm font-semibold text-[#191c1e]">Cách quy đổi điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <ConfigurationField label="ĐIỂM RÈN LUYỆN TỐI THIỂU" value={minimumRange} />
          <ConfigurationField label="ĐIỂM THƯỞNG" value={`${bonusScore} điểm`} />
          {hasBonusMilestone ? (
            <>
              <ConfigurationField label="MỐC ĐẠT THƯỞNG THÊM" value={`${bonusThreshold} /100`} />
              <ConfigurationField label="ĐIỂM THƯỞNG THÊM" value={`${additionalBonus} điểm`} />
            </>
          ) : null}
        </dl>
        <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
          {hasBonusMilestone ? (
            <>
              Sinh viên đạt từ {minimumScore} đến dưới {bonusThreshold} điểm rèn luyện nhận{' '}
              {bonusScore} điểm quy đổi. Từ {bonusThreshold} điểm trở lên nhận thêm{' '}
              {additionalBonus} điểm, tổng cộng {bonusScore + additionalBonus} điểm quy đổi.
            </>
          ) : (
            <>
              Sinh viên đạt từ {minimumScore} điểm rèn luyện nhận {bonusScore} điểm quy đổi.
            </>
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
          <h4 className="text-sm font-semibold text-[#191c1e]">Giới hạn và cách tổng hợp điểm</h4>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            <ConfigurationField label="Điểm quy đổi tối đa" value={`${criterion.maxScore} điểm`} />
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
            <li key={rule.id} className="rounded-lg border border-[#e0e3e6] bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[#002b6b]">Quy tắc {index + 1}</p>
                <span className="rounded-full bg-[#d9e2ff] px-2.5 py-1 text-[12px] font-semibold text-[#1c448c]">
                  {rule.convertedScore} điểm
                </span>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                <ConfigurationField label="Loại quy tắc" value={ruleTypeLabel(rule.ruleType)} />
                <ConfigurationField label="Dữ liệu đầu vào" value={metricLabel(rule.metricCode)} />
                {rule.ruleType === 'NUMERIC_RANGE' ? (
                  <>
                    <ConfigurationField
                      label="Cận dưới"
                      value={rule.minValue ?? 'Không giới hạn'}
                    />
                    <ConfigurationField
                      label="Tính cận dưới"
                      value={rule.minInclusive ? 'Có' : 'Không'}
                    />
                    <ConfigurationField
                      label="Cận trên"
                      value={rule.maxValue ?? 'Không giới hạn'}
                    />
                    <ConfigurationField
                      label="Tính cận trên"
                      value={rule.maxInclusive ? 'Có' : 'Không'}
                    />
                  </>
                ) : (
                  <ConfigurationField
                    label="Giá trị so khớp"
                    value={formatLanguageRuleCondition(rule.categoryValue ?? undefined)}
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
      <h4 className="text-sm font-semibold text-[#191c1e]">Cấu hình tính điểm</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-3">
        <ConfigurationField label="Điểm quy đổi tối đa" value={`${criterion.maxScore} điểm`} />
        <ConfigurationField label="Hệ số trọng số" value={criterion.weight} />
        <ConfigurationField
          label="Điểm khi không có quy tắc phù hợp"
          value={`${criterion.fallbackScore} điểm`}
        />
      </dl>
      <p className="mt-3 rounded-lg border border-[#e7c76b] bg-[#fff9e8] px-3 py-2.5 text-[13px] leading-[18px] text-[#66572d]">
        Tiêu chí này chưa có công thức hoặc quy tắc quy đổi cụ thể. Mọi dữ liệu đầu vào hiện áp dụng
        điểm khi không có quy tắc phù hợp.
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
    Number.isFinite(config.bonusCreditThreshold) && Number.isFinite(config.additionalBonusScore);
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
            <ConfigurationField label="ĐIỂM THƯỞNG THÊM" value={`${additionalBonusScore} điểm`} />
          </>
        ) : null}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        Sinh viên đạt từ {config.minimumPassedCredits} tín chỉ nhận {config.baseBonusScore} điểm quy
        đổi.
        {hasBonusMilestone ? (
          <>
            {' '}
            Từ {config.bonusCreditThreshold} tín chỉ nhận thêm {additionalBonusScore} điểm, tổng
            cộng {config.baseBonusScore + additionalBonusScore} điểm.
          </>
        ) : null}
      </p>
      <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        <p className="font-semibold text-[#191c1e]">Điều kiện rớt môn</p>
        {hasFailedCreditConfig ? (
          <p className="mt-1">
            Được rớt tối đa {config.allowedFailedCredits} tín chỉ; mỗi tín chỉ rớt trừ{' '}
            {config.penaltyPerFailedCredit} điểm. Vượt giới hạn này, hồ sơ không đủ điều kiện xét.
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
  config:
    | ProfessionalTrainingConfig
    | {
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
    config.allowOnline ? 'online' : null,
    config.allowOffline ? 'offline' : null,
  ].filter((format): format is string => Boolean(format));

  const hasBonusMilestone =
    Number.isFinite(config.additionalBonusDurationHours) &&
    Number.isFinite(config.additionalBonusScore) &&
    config.additionalBonusDurationHours !== null &&
    config.additionalBonusScore !== null;
  const additionalBonusScore = config.additionalBonusScore ?? 0;
  const minimumDurationHours =
    Number.isFinite(config.minimumDurationHours) && config.minimumDurationHours !== null
      ? config.minimumDurationHours
      : 0;
  const baseBonusScore = Number.isFinite(config.baseBonusScore)
    ? config.baseBonusScore
    : criterion.maxScore || 0;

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
        <ConfigurationField label="SỐ GIỜ TỐI THIỂU" value={`${minimumDurationHours} giờ`} />
        <ConfigurationField label="ĐIỂM THƯỞNG" value={`${baseBonusScore} điểm`} />
        {hasBonusMilestone ? (
          <>
            <ConfigurationField
              label="SỐ GIỜ THƯỞNG THÊM"
              value={`${config.additionalBonusDurationHours} giờ`}
            />
            <ConfigurationField label="ĐIỂM THƯỞNG THÊM" value={`${additionalBonusScore} điểm`} />
          </>
        ) : (
          <>
            <ConfigurationField label="SỐ GIỜ THƯỞNG THÊM" value="chưa cấu hình" />
            <ConfigurationField label="ĐIỂM THƯỞNG THÊM" value="0 điểm" />
          </>
        )}
      </dl>
      <p className="mt-3 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2.5 text-[13px] leading-[18px] text-[#273142]">
        {hasBonusMilestone ? (
          <>
            Sinh viên hoàn thành khóa học{' '}
            {courseFormats.length ? courseFormats.join(' hoặc ') : 'được chấp nhận'} từ{' '}
            {minimumDurationHours} đến dưới {config.additionalBonusDurationHours} giờ nhận{' '}
            {baseBonusScore} điểm quy đổi. Từ {config.additionalBonusDurationHours} giờ trở lên nhận
            thêm {additionalBonusScore} điểm, tổng cộng {baseBonusScore + additionalBonusScore} điểm
            quy đổi.
          </>
        ) : (
          <>
            Sinh viên hoàn thành khóa học{' '}
            {courseFormats.length ? courseFormats.join(' hoặc ') : 'được chấp nhận'} từ{' '}
            {minimumDurationHours} giờ nhận {baseBonusScore} điểm quy đổi.
          </>
        )}
      </p>
    </section>
  );
}

function ConfigurationField({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] leading-4 font-medium text-[#747782]">{label}</dt>
      <dd className="mt-1 text-[13px] leading-4 font-semibold break-words text-[#191c1e]">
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
      <dt className="text-[11px] leading-4 font-medium text-[#747782]">GPA TỐI THIỂU</dt>
      <dd className="mt-1 flex h-8 overflow-hidden rounded-md border border-[#c4c6d2] bg-white focus-within:border-[#002b6b] focus-within:ring-3 focus-within:ring-[#395ca5]/20">
        <input
          aria-label="GPA tối thiểu"
          type="number"
          step="0.01"
          min="0"
          value={Number.isFinite(minimumGpa) ? minimumGpa : ''}
          onChange={(event) =>
            onChange({
              minimumGpa: event.target.value === '' ? Number.NaN : Number(event.target.value),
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
  step = 'any',
  value,
}: {
  label: string;
  onChange: (value: number) => void;
  step?: string;
  value: number;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-[#e0e3e6] bg-white px-3 py-2.5">
      <dt className="text-[11px] leading-4 font-medium text-[#747782]">{label}</dt>
      <dd className="mt-1">
        <input
          aria-label={label}
          type="number"
          min="0"
          step={step}
          value={Number.isFinite(value) ? value : ''}
          onChange={(event) =>
            onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))
          }
          className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-[13px] font-semibold outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
        />
      </dd>
    </div>
  );
}

function StandardDetails({
  criterion,
  draftValue,
  onChange,
  inlineError,
}: {
  criterion: EvaluationCriterion;
  draftValue: CriterionInput;
  onChange: (val: CriterionInput) => void;
  inlineError: string | null;
}) {
  const catalogQuery = useQuery(criterionCatalogQueryOptions());
  const catalog = catalogQuery.data ?? [];
  const selectedCategory = catalog.find(
    (category) => category.code === (draftValue.categoryCode ?? criterion.categoryCode),
  );
  const selectedType = selectedCategory?.criterionTypes.find(
    (criterionType) =>
      criterionType.code === (draftValue.criterionTypeCode ?? criterion.criterionTypeCode),
  );

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-6">
      <div>
        <h4 className="text-sm font-semibold text-[#191c1e]">Giới hạn và cách tổng hợp điểm</h4>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <EditableConfigurationField
            label="ĐIỂM QUY ĐỔI TỐI ĐA"
            value={draftValue.maxScore}
            onChange={(maxScore) => onChange({ ...draftValue, maxScore })}
          />
          <EditableConfigurationField
            label="ĐIỂM KHI KHÔNG KHỚP QUY TẮC"
            value={draftValue.fallbackScore}
            onChange={(fallbackScore) => onChange({ ...draftValue, fallbackScore })}
          />
        </dl>
      </div>

      <div className="mt-5 border-t border-[#e0e3e6] pt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h4 className="text-sm font-semibold text-[#191c1e]">
              Điều kiện quy đổi ({draftValue.rules.length} quy tắc)
            </h4>
            <p className="mt-1 text-[13px] text-[#62656f]">
              Mỗi quy tắc xác định một giá trị hoặc khoảng dữ liệu và số điểm tương ứng.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const lastMetricCode =
                draftValue.rules.at(-1)?.metricCode ?? selectedType?.metrics[0]?.code ?? '';
              const metricDefinition = selectedType?.metrics.find(
                (metric) => metric.code === lastMetricCode,
              );
              onChange({
                ...draftValue,
                rules: [
                  ...draftValue.rules,
                  emptyRule(
                    lastMetricCode,
                    metricDefinition?.defaultRuleType ?? selectedType?.defaultRuleType,
                  ),
                ],
              });
            }}
            className="h-9 shrink-0"
          >
            <Plus aria-hidden="true" className="mr-2 size-4" /> Thêm mức điểm
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-3">
        {draftValue.rules.map((rule, index) => (
          <RuleRow
            key={index}
            index={index}
            invalid={false}
            rule={rule}
            definition={selectedType}
            onChange={(patch) => {
              const nextRules = draftValue.rules.map((r, i) =>
                i === index ? { ...r, ...patch } : r,
              );
              onChange({ ...draftValue, rules: nextRules });
            }}
            onDelete={() => {
              const nextRules = draftValue.rules.filter((_, i) => i !== index);
              onChange({ ...draftValue, rules: nextRules });
            }}
          />
        ))}
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
          {inlineError}
        </p>
      ) : null}
    </section>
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
  const [selectedLevel, setSelectedLevel] = useState('school');

  const levels = [
    { code: 'school', label: 'Cấp trường' },
    { code: 'provincial', label: 'Cấp tỉnh/TP' },
    { code: 'national', label: 'Cấp quốc gia' },
    { code: 'international', label: 'Cấp quốc tế' },
  ];

  const currentLevel = levels.find((lvl) => lvl.code === selectedLevel) ?? levels[0];

  const currentRules: Array<ScoringRuleInput & { id?: string }> = (
    draftValue ? draftValue.rules : criterion.rules
  ).map((rule, idx) => ({
    id: 'id' in rule ? (rule.id as string) : `draft-${idx}`,
    ruleType: rule.ruleType,
    metricCode: rule.metricCode,
    minValue: rule.minValue ?? undefined,
    minInclusive: rule.minInclusive ?? undefined,
    maxValue: rule.maxValue ?? undefined,
    maxInclusive: rule.maxInclusive ?? undefined,
    categoryValue: rule.categoryValue ?? undefined,
    convertedScore: rule.convertedScore,
  }));
  const weight = draftValue
    ? Number.isFinite(draftValue.weight)
      ? draftValue.weight
      : 1
    : Number.isFinite(criterion.weight)
      ? criterion.weight
      : 1;

  const isEditing = Boolean(draftValue);

  const scores = getCompetitionAwardScores(currentRules);

  const handleScoreChange = (levelCode: string, rankId: string, score: number) => {
    if (!onChange || !draftValue) {
      return;
    }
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
    if (!rule.categoryValue) {
      return false;
    }
    const prefix = `${currentLevel.label} -`;
    const suffix = `(${currentLevel.label})`;
    const val = rule.categoryValue.trim().toLowerCase();
    return val.startsWith(prefix.toLowerCase()) || val.endsWith(suffix.toLowerCase());
  });

  const prizeRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) =>
          r.group === 'PRIZE' && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return b.convertedScore - a.convertedScore;
    });

  const medalRules = filteredRules
    .filter((rule) => {
      const matchingRank = AWARD_RANKS.find(
        (r) =>
          r.group === 'MEDAL' && rule.categoryValue?.toLowerCase().includes(r.label.toLowerCase()),
      );
      return !!matchingRank;
    })
    .sort((a, b) => {
      const rankDiff = getAwardRankIndex(a.categoryValue) - getAwardRankIndex(b.categoryValue);
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return b.convertedScore - a.convertedScore;
    });

  const prizeRanks = AWARD_RANKS.filter((r) => r.group === 'PRIZE');
  const medalRanks = AWARD_RANKS.filter((r) => r.group === 'MEDAL');

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
      <div className="flex flex-col gap-4 border-b border-[#cbd5e1]/40 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#191c1e]">
            <Trophy className="size-4 text-amber-500" />
            Quy định điểm giải thưởng — {currentLevel.label}
          </h4>
          <p className="mt-0.5 text-xs text-[#747782]">
            Chọn cấp cuộc thi bên phải để xem hoặc chỉnh sửa chi tiết điểm quy đổi.
          </p>
        </div>
        <div className="w-full sm:w-60">
          <select
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs font-semibold text-[#344054] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
          >
            {levels.map((lvl) => {
              const count = currentRules.filter((rule) => {
                if (!rule.categoryValue) {
                  return false;
                }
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

      <div className="grid gap-4 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-4 shadow-sm md:grid-cols-2">
        {/* Cột Giải thưởng */}
        <div className="space-y-3">
          <h5 className="flex items-center gap-1.5 border-b border-[#e2e8f0] pb-1.5 text-xs font-bold tracking-wide text-[#2563eb] uppercase">
            <Award className="size-4" />
            Giải thưởng {isEditing ? '' : `(${prizeRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {prizeRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div
                    key={rank.id}
                    className="flex min-h-12 items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs shadow-sm"
                  >
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="shrink-0 text-[10px] font-normal text-[#64748b]">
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
                <div
                  key={rule.id ?? idx}
                  className="flex items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs shadow-sm"
                >
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(' - ')
                      ? rule.categoryValue.split(' - ')[1]
                      : rule.categoryValue}
                  </span>
                  <span className="ml-2 shrink-0 font-bold text-[#002b6b]">
                    {rule.convertedScore}đ{' '}
                    <span className="text-[10px] font-normal text-[#64748b]">
                      (×{weight} = {rule.convertedScore * weight}đ)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="pl-1 text-xs text-[#94a3b8] italic">
              Chưa có giải thưởng nào được cấu hình cho cấp này.
            </p>
          )}
        </div>

        {/* Cột Huy chương */}
        <div className="space-y-3">
          <h5 className="flex items-center gap-1.5 border-b border-[#e2e8f0] pb-1.5 text-xs font-bold tracking-wide text-[#d97706] uppercase">
            <Medal className="size-4" />
            Huy chương {isEditing ? '' : `(${medalRules.length})`}
          </h5>
          {isEditing ? (
            <div className="grid gap-2">
              {medalRanks.map((rank) => {
                const scoreVal = scores[currentLevel.code]?.[rank.id] ?? Number.NaN;
                return (
                  <div
                    key={rank.id}
                    className="flex min-h-12 items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs shadow-sm"
                  >
                    <span className="font-medium text-[#334155]">{rank.label}</span>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={rank.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? Number.NaN : Number(e.target.value);
                          handleScoreChange(currentLevel.code, rank.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                      {Number.isFinite(scoreVal) && Number.isFinite(weight) ? (
                        <span className="shrink-0 text-[10px] font-normal text-[#64748b]">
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
                <div
                  key={rule.id ?? idx}
                  className="flex items-center justify-between rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-xs shadow-sm"
                >
                  <span className="font-medium text-[#334155]">
                    {rule.categoryValue?.includes(' - ')
                      ? rule.categoryValue.split(' - ')[1]
                      : rule.categoryValue}
                  </span>
                  <span className="ml-2 shrink-0 font-bold text-[#002b6b]">
                    {rule.convertedScore}đ{' '}
                    <span className="text-[10px] font-normal text-[#64748b]">
                      (×{weight} = {rule.convertedScore * weight}đ)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="pl-1 text-xs text-[#94a3b8] italic">
              Chưa có huy chương nào được cấu hình cho cấp này.
            </p>
          )}
        </div>
      </div>
      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
          {inlineError}
        </p>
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
    if (!onChange || !draftValue) {
      return;
    }
    const nextScores = { ...scores };
    if (checked) {
      nextScores[activityId] = scores[activityId] ?? 5;
    } else {
      delete nextScores[activityId];
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) {
        newSum += val;
      }
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleScoreChange = (activityId: string, score: number) => {
    if (!onChange || !draftValue) {
      return;
    }
    const nextScores = {
      ...scores,
      [activityId]: score,
    };
    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  const handleMaxScoreChange = (val: number) => {
    if (!onChange || !draftValue) {
      return;
    }
    onChange(withExtracurricularConfig(draftValue, scores, val));
  };

  let currentSum = 0;
  Object.values(scores).forEach((val) => {
    if (Number.isFinite(val)) {
      currentSum += val;
    }
  });

  const isAllSelected = EXTRACURRICULAR_ACTIVITIES.every(
    (activity) => scores[activity.id] !== undefined,
  );

  const handleSelectAll = () => {
    if (!onChange || !draftValue) {
      return;
    }
    const nextScores: Record<string, number> = {};
    if (!isAllSelected) {
      EXTRACURRICULAR_ACTIVITIES.forEach((activity) => {
        nextScores[activity.id] = scores[activity.id] ?? 5;
      });
    }

    let newSum = 0;
    Object.values(nextScores).forEach((val) => {
      if (Number.isFinite(val)) {
        newSum += val;
      }
    });

    onChange(withExtracurricularConfig(draftValue, nextScores, draftValue.maxScore));
  };

  return (
    <section aria-label="Chi tiết cấu hình ngoại khóa" className="space-y-4">
      <div className="flex flex-col gap-4 border-b border-[#cbd5e1]/40 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-semibold text-[#191c1e]">
            <Activity className="size-4 text-emerald-500" />
            Quy định hoạt động ngoại khóa
          </h4>
          <p className="mt-0.5 text-xs text-[#747782]">
            {isEditing
              ? 'Tick chọn các hoạt động ngoại khóa được chấp nhận và nhập điểm.'
              : 'Danh sách hoạt động ngoại khóa được tính điểm quy đổi.'}
          </p>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleSelectAll}
            className="shrink-0 self-start rounded-lg bg-[#f0f4fc] px-2.5 py-1.5 text-[11px] font-semibold text-[#395ca5] transition-colors hover:bg-[#e1ecfa] hover:text-[#002b6b] sm:self-center"
          >
            {isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </button>
        )}
      </div>

      <div className="grid gap-3">
        {EXTRACURRICULAR_ACTIVITIES.map((activity) => {
          const isChecked = scores[activity.id] !== undefined;
          const scoreVal = scores[activity.id] ?? Number.NaN;
          const Icon = activity.icon;

          if (!isEditing && !isChecked) {
            return null;
          }

          return (
            <div
              key={activity.id}
              className={`flex min-h-12 items-center justify-between rounded-lg border bg-white px-3 py-2.5 text-xs shadow-xs ${
                isChecked ? 'border-[#cbd5e1]' : 'border-[#e2e8f0] opacity-60'
              }`}
            >
              <div
                className={`flex items-center gap-2.5 ${isEditing ? 'cursor-pointer select-none' : ''}`}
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
                <div
                  className={`rounded-md p-1.5 ${isChecked ? 'bg-[#f4f7ff] text-[#395ca5]' : 'bg-[#f8fafc] text-[#64748b]'}`}
                >
                  <Icon className="size-4" />
                </div>
                <div>
                  <span className="block font-semibold text-[#334155]">{activity.label}</span>
                  <span className="text-[10px] text-[#64748b]">{activity.description}</span>
                </div>
              </div>

              {isChecked && (
                <div className="ml-4 flex shrink-0 items-center gap-2">
                  {isEditing ? (
                    <>
                      <input
                        aria-label={activity.label}
                        type="number"
                        min="0"
                        value={Number.isFinite(scoreVal) ? scoreVal : ''}
                        onChange={(e) => {
                          const val = e.target.value === '' ? Number.NaN : Number(e.target.value);
                          handleScoreChange(activity.id, val);
                        }}
                        className="h-8 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                        placeholder="Trống"
                      />
                      <span className="font-semibold text-[#002b6b]">đ</span>
                    </>
                  ) : (
                    <span className="shrink-0 font-bold text-[#002b6b]">{scoreVal}đ</span>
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
          <p className="pl-1 text-xs text-[#94a3b8] italic">
            Chưa có hoạt động ngoại khóa nào được cấu hình.
          </p>
        )}
      </div>

      <div className="mt-2 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <span className="text-[10px] font-bold tracking-wide text-[#64748b] uppercase">
              Điểm tối đa quy đổi
            </span>
            {isEditing ? (
              <div className="mt-1 flex items-center gap-2">
                <input
                  aria-label="Điểm tối đa"
                  type="number"
                  min="0"
                  value={Number.isFinite(draftValue.maxScore) ? draftValue.maxScore : ''}
                  onChange={(e) => {
                    const val = e.target.value === '' ? Number.NaN : Number(e.target.value);
                    handleMaxScoreChange(val);
                  }}
                  className="h-8 w-24 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                  placeholder="Điểm tối đa"
                />
                <span className="text-xs font-semibold text-[#002b6b]">đ</span>
              </div>
            ) : (
              <span className="mt-1 block text-sm font-semibold text-[#002b6b]">
                {criterion.maxScore}đ
              </span>
            )}
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-wide text-[#64748b] uppercase">
              Hệ số trọng số
            </span>
            <span className="mt-1 block text-sm font-semibold text-[#334155]">{weight}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-wide text-[#64748b] uppercase">
              Tổng điểm tối đa sau trọng số
            </span>
            <span className="mt-1 block text-sm font-bold text-[#002b6b]">
              {(isEditing ? draftValue.maxScore : criterion.maxScore) * weight}đ
            </span>
          </div>
        </div>
      </div>

      {inlineError ? (
        <p role="alert" className="mt-3 text-[13px] text-[#ba1a1a]">
          {inlineError}
        </p>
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
  const maxRole = Math.max(
    0,
    ...authorRoleRows.map((r) => (Number.isFinite(r.score) ? r.score : 0)),
  );
  const calculatedMax = maxBase + maxRole;
  const publicationTypeListId = useId();
  const publicationStatusListId = useId();
  const authorRoleListId = useId();

  const updateBaseRows = (nextRows: BaseScoreRow[]) => {
    if (!draftValue) {
      return;
    }
    onChange(withScientificPublicationConfig(draftValue, nextRows, authorRoleRows));
  };

  const updateAuthorRoleRows = (nextRows: AuthorRoleRow[]) => {
    if (!draftValue) {
      return;
    }
    onChange(withScientificPublicationConfig(draftValue, baseRows, nextRows));
  };

  const [selectedPubType, setSelectedPubType] = useState<string>(() => {
    return baseRows[0]?.publicationType ?? 'ALL';
  });

  if (isEditing && draftValue) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
        <datalist id={publicationTypeListId}>
          {PUBLICATION_TYPE_SUGGESTIONS.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <datalist id={publicationStatusListId}>
          {PUBLICATION_STATUS_SUGGESTIONS.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
        <datalist id={authorRoleListId}>
          {AUTHOR_ROLE_SUGGESTIONS.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2 text-xs text-[#475569]">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm quy đổi tối đa:</span>
            <strong className="text-[#0f172a]">{calculatedMax} điểm</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Hệ số trọng số:</span>
            <strong className="text-[#0f172a]">{weight || 1}</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm khi không khớp:</span>
            <strong className="text-[#0f172a]">0 điểm</strong>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#cbd5e1] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
            <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#002b6b] uppercase">
              <BookOpen className="size-4 text-[#002b6b]" />
              A. Điểm cơ bản theo loại & trạng thái công bố ({baseRows.length} quy tắc)
            </h5>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                updateBaseRows([
                  ...baseRows,
                  {
                    publicationType: '',
                    publicationStatus: '',
                    score: Number.NaN,
                  },
                ])
              }
            >
              <Plus aria-hidden="true" className="size-4" />
              Thêm mức điểm
            </Button>
          </div>

          {baseRows.length === 0 ? (
            <p className="py-3 text-center text-xs text-[#94a3b8] italic">
              Chưa có quy tắc điểm cơ bản nào.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#475467]">
                  <tr>
                    <th className="px-3 py-2.5">Loại công bố</th>
                    <th className="px-3 py-2.5">Trạng thái công bố</th>
                    <th className="px-3 py-2.5 text-right">Điểm cơ bản</th>
                    <th className="w-12 px-2 py-2.5">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {baseRows.map((row, index) => (
                    <tr key={index} className="align-top transition-colors hover:bg-[#f8fafc]/50">
                      <td className="px-3 py-2.5">
                        <input
                          aria-label={`Loại công bố quy tắc ${index + 1}`}
                          list={publicationTypeListId}
                          value={row.publicationType}
                          onChange={(event) =>
                            updateBaseRows(
                              baseRows.map((item, rowIndex) =>
                                rowIndex === index
                                  ? {
                                      ...item,
                                      publicationType: event.target.value,
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Nhập hoặc chọn loại công bố"
                          className="h-9 w-full min-w-56 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#1e293b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label={`Trạng thái công bố quy tắc ${index + 1}`}
                          list={publicationStatusListId}
                          value={row.publicationStatus}
                          onChange={(event) =>
                            updateBaseRows(
                              baseRows.map((item, rowIndex) =>
                                rowIndex === index
                                  ? {
                                      ...item,
                                      publicationStatus: event.target.value,
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Nhập hoặc chọn trạng thái"
                          className="h-9 w-full min-w-48 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#3538cd] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          aria-label={`Điểm cơ bản quy tắc ${index + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={Number.isFinite(row.score) ? row.score : ''}
                          onChange={(event) =>
                            updateBaseRows(
                              baseRows.map((item, rowIndex) => ({
                                ...item,
                                ...(rowIndex === index
                                  ? {
                                      score:
                                        event.target.value === ''
                                          ? Number.NaN
                                          : Number(event.target.value),
                                    }
                                  : {}),
                              })),
                            )
                          }
                          placeholder="0"
                          className="h-9 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-bold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          aria-label={`Xóa mức công bố ${index + 1}`}
                          onClick={() =>
                            updateBaseRows(baseRows.filter((_, rowIndex) => rowIndex !== index))
                          }
                          className="rounded-md p-1.5 text-[#dc2626] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-[#cbd5e1] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
            <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#002b6b] uppercase">
              <Users className="size-4 text-[#002b6b]" />
              B. Điểm cộng theo vai trò tác giả ({authorRoleRows.length} quy tắc)
            </h5>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                updateAuthorRoleRows([...authorRoleRows, { authorRole: '', score: Number.NaN }])
              }
            >
              <Plus aria-hidden="true" className="size-4" />
              Thêm mức điểm
            </Button>
          </div>

          {authorRoleRows.length === 0 ? (
            <p className="py-3 text-center text-xs text-[#94a3b8] italic">
              Chưa có quy tắc điểm cộng vai trò tác giả nào.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#475467]">
                  <tr>
                    <th className="px-3 py-2.5">Vai trò tác giả</th>
                    <th className="px-3 py-2.5 text-right">Điểm cộng thêm</th>
                    <th className="w-12 px-2 py-2.5">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {authorRoleRows.map((row, index) => (
                    <tr key={index} className="align-top transition-colors hover:bg-[#f8fafc]/50">
                      <td className="px-3 py-2.5">
                        <input
                          aria-label={`Vai trò tác giả quy tắc ${index + 1}`}
                          list={authorRoleListId}
                          value={row.authorRole}
                          onChange={(event) =>
                            updateAuthorRoleRows(
                              authorRoleRows.map((item, rowIndex) =>
                                rowIndex === index
                                  ? { ...item, authorRole: event.target.value }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Nhập hoặc chọn vai trò tác giả"
                          className="h-9 w-full min-w-72 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#1e293b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <input
                          aria-label={`Điểm cộng vai trò tác giả ${index + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={Number.isFinite(row.score) ? row.score : ''}
                          onChange={(event) =>
                            updateAuthorRoleRows(
                              authorRoleRows.map((item, rowIndex) => ({
                                ...item,
                                ...(rowIndex === index
                                  ? {
                                      score:
                                        event.target.value === ''
                                          ? Number.NaN
                                          : Number(event.target.value),
                                    }
                                  : {}),
                              })),
                            )
                          }
                          placeholder="0"
                          className="h-9 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-bold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          aria-label={`Xóa vai trò tác giả ${index + 1}`}
                          onClick={() =>
                            updateAuthorRoleRows(
                              authorRoleRows.filter((_, rowIndex) => rowIndex !== index),
                            )
                          }
                          className="rounded-md p-1.5 text-[#dc2626] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-[#64748b]">
          Chỉnh sửa trực tiếp các ô trong bảng, sau đó bấm “Lưu” để áp dụng thay đổi.
        </p>

        {inlineError ? (
          <p role="alert" className="text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  const selectedRow = baseRows.find((r) => r.publicationType === selectedPubType) ?? baseRows[0];

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-3.5">
      <div className="grid gap-3.5 lg:grid-cols-12">
        {/* A. Điểm cơ bản theo loại & trạng thái công bố (Chiếm 7/12 cột trên màn lớn) */}
        <div className="flex flex-col rounded-xl border border-[#cbd5e1] bg-white p-3.5 shadow-xs lg:col-span-7">
          <div className="flex flex-col gap-2 border-b border-[#e2e8f0] pb-2 sm:flex-row sm:items-center sm:justify-between">
            <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#002b6b] uppercase">
              <BookOpen className="size-4 text-[#002b6b]" />
              A. Điểm cơ bản ({baseRows.length} quy tắc)
            </h5>
            {baseRows.length > 0 && (
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor={`pub-type-select-${criterion.id}`}
                  className="shrink-0 text-[11px] font-semibold text-[#475569]"
                >
                  Loại công bố:
                </label>
                <select
                  id={`pub-type-select-${criterion.id}`}
                  value={selectedPubType}
                  onChange={(e) => setSelectedPubType(e.target.value)}
                  className="h-8 max-w-[230px] truncate rounded-lg border border-[#c4c6d2] bg-white px-2 text-xs font-semibold text-[#002b6b] shadow-xs transition-colors outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]"
                >
                  {baseRows.map((r, i) => (
                    <option key={i} value={r.publicationType}>
                      {r.publicationType} ({r.score}đ)
                    </option>
                  ))}
                  <option value="ALL">-- Xem tất cả ({baseRows.length}) --</option>
                </select>
              </div>
            )}
          </div>

          {baseRows.length === 0 ? (
            <p className="py-3 text-center text-xs text-[#94a3b8] italic">
              Chưa có quy tắc điểm cơ bản nào được cấu hình.
            </p>
          ) : selectedPubType !== 'ALL' && selectedRow ? (
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                <span className="shrink-0 font-medium text-[#64748b]">Loại công bố:</span>
                <span className="text-right font-bold text-[#1e293b]">
                  {selectedRow.publicationType}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
                <span className="shrink-0 font-medium text-[#64748b]">Trạng thái chấp nhận:</span>
                <span className="inline-flex items-center rounded-md border border-[#c7d2fe]/70 bg-[#eef2ff] px-2 py-0.5 text-[11px] font-semibold text-[#3538cd]">
                  {selectedRow.publicationStatus || 'Đã xuất bản (Published)'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[#d9e2ff] bg-[#f4f7ff] px-3 py-2">
                <span className="font-semibold text-[#002b6b]">Điểm cơ bản:</span>
                <span className="text-sm font-bold text-[#002b6b]">
                  {selectedRow.score ?? 0}đ
                  {Number.isFinite(weight) && weight !== 1 ? (
                    <span className="ml-1 text-[11px] font-normal text-[#64748b]">
                      (×{weight} = {(selectedRow.score ?? 0) * weight}đ)
                    </span>
                  ) : null}
                </span>
              </div>
            </div>
          ) : (
            <div className="mt-1.5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#475467]">
                  <tr>
                    <th className="px-2.5 py-1.5">Loại công bố</th>
                    <th className="px-2 py-1.5">Trạng thái</th>
                    <th className="px-2.5 py-1.5 text-right">Điểm cơ bản</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {baseRows.map((row, idx) => (
                    <tr key={idx} className="transition-colors hover:bg-[#f8fafc]/60">
                      <td className="px-2.5 py-2 font-medium text-[#1e293b]">
                        {row.publicationType || (
                          <span className="text-gray-400 italic">(Trống)</span>
                        )}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-[#c7d2fe]/70 bg-[#eef2ff] px-2 py-0.5 text-[10px] font-medium text-[#3538cd]">
                          {row.publicationStatus || (
                            <span className="text-gray-400 italic">(Trống)</span>
                          )}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 text-right font-bold whitespace-nowrap text-[#002b6b]">
                        {row.score ?? 0}đ
                        {Number.isFinite(weight) && weight !== 1 ? (
                          <span className="ml-1 text-[10px] font-normal text-[#64748b]">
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

        {/* B. Điểm cộng vai trò tác giả & Công thức tổng hợp (Chiếm 5/12 cột trên màn lớn) */}
        <div className="flex flex-col gap-3.5 lg:col-span-5">
          <div className="flex flex-col rounded-xl border border-[#cbd5e1] bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-2">
              <h5 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#002b6b] uppercase">
                <Users className="size-4 text-[#002b6b]" />
                B. Điểm cộng vai trò tác giả ({authorRoleRows.length} quy tắc)
              </h5>
            </div>

            {authorRoleRows.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#94a3b8] italic">
                Chưa có quy tắc điểm cộng vai trò tác giả nào.
              </p>
            ) : (
              <div className="mt-1.5 divide-y divide-[#f1f5f9]">
                {authorRoleRows.map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="font-medium text-[#334155]">
                      {row.authorRole || <span className="text-gray-400 italic">(Trống)</span>}
                    </span>
                    <span className="font-bold text-[#002b6b]">
                      +{row.score ?? 0}đ
                      {Number.isFinite(weight) && weight !== 1 ? (
                        <span className="ml-1 text-[10px] font-normal text-[#64748b]">
                          (×{weight} = +{(row.score ?? 0) * weight}đ)
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-3 text-xs leading-relaxed text-[#173a75]">
            <strong className="block font-semibold text-[#002b6b]">Tổng hợp điểm bài báo:</strong>
            <span className="mt-0.5 block text-[#334155]">
              Điểm = [Điểm cơ bản theo loại công bố & trạng thái] + [Điểm cộng vai trò tác giả].
            </span>
            {weight && weight !== 1 ? (
              <span className="mt-0.5 block text-[11px] text-[#475569]">
                Điểm sau trọng số = Tổng điểm × {weight}.
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {inlineError ? (
        <p role="alert" className="mt-2 text-[13px] text-[#ba1a1a]">
          {inlineError}
        </p>
      ) : null}
    </section>
  );
}

function ForeignLanguageDetails({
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
  const rulesInput: ScoringRuleInput[] = (draftValue ? draftValue.rules : criterion.rules).map(
    (rule) => ({
      ruleType: rule.ruleType,
      metricCode: rule.metricCode,
      minValue: rule.minValue ?? undefined,
      minInclusive: rule.minInclusive ?? undefined,
      maxValue: rule.maxValue ?? undefined,
      maxInclusive: rule.maxInclusive ?? undefined,
      categoryValue: rule.categoryValue ?? undefined,
      convertedScore: rule.convertedScore,
    }),
  );
  const rows = parseRulesToLanguageRows(rulesInput);
  const bonusRows = parseRulesToLanguageBonusRows(rulesInput);
  const weight = draftValue
    ? Number.isFinite(draftValue.weight)
      ? draftValue.weight
      : 1
    : Number.isFinite(criterion.weight)
      ? criterion.weight
      : 1;

  const isEditing = Boolean(draftValue && onChange);
  const editableValue = draftValue ?? null;

  const updateRows = (nextRows: LanguageRuleRowState[]) => {
    if (!editableValue || !onChange) {
      return;
    }
    onChange(withForeignLanguageConfig(editableValue, nextRows, bonusRows));
  };

  const updateBonusRows = (nextRows: LanguageBonusRowState[]) => {
    if (!editableValue || !onChange) {
      return;
    }
    onChange(withForeignLanguageConfig(editableValue, rows, nextRows));
  };

  const updateRow = (rowIndex: number, patch: Partial<LanguageRuleRowState>) => {
    const nextRows = rows.map((row, index) => {
      if (index !== rowIndex) {
        return row;
      }

      const next = { ...row, ...patch };
      if (patch.certTypeId && patch.certTypeId !== row.certTypeId) {
        const certificate = CERTIFICATE_OPTIONS.find((option) => option.id === patch.certTypeId);
        const defaultLevel = certificate?.presetLevels[0];

        if (defaultLevel) {
          next.minScoreText = defaultLevel.minScoreText;
          next.levelBadge = defaultLevel.level;
          next.convertedScore = defaultLevel.defaultScore;
        } else if (patch.certTypeId === 'CUSTOM') {
          next.customCertName = '';
          next.minScoreText = '';
          next.levelBadge = '';
          next.convertedScore = 0;
        }
      }
      return next;
    });
    updateRows(nextRows);
  };

  const addRow = () => {
    updateRows([
      ...rows,
      {
        id: `rule-${Date.now()}`,
        certTypeId: 'IELTS',
        minScoreText: '5.5',
        convertedScore: 8,
        levelBadge: 'B2 (Bậc 4)',
      },
    ]);
  };

  const removeRow = (rowIndex: number) => {
    updateRows(rows.filter((_, index) => index !== rowIndex));
  };

  const updateBonusRow = (rowIndex: number, patch: Partial<LanguageBonusRowState>) => {
    updateBonusRows(
      bonusRows.map((row, index) => (index === rowIndex ? { ...row, ...patch } : row)),
    );
  };

  const addBonusRow = () => {
    updateBonusRows([
      ...bonusRows,
      {
        id: `bonus-${Date.now()}`,
        certTypeId: 'IELTS',
        minScoreText: '7.5',
        levelBadge: 'C2 (Bậc 6)',
        convertedScore: 2,
      },
    ]);
  };

  const removeBonusRow = (rowIndex: number) => {
    updateBonusRows(bonusRows.filter((_, index) => index !== rowIndex));
  };

  const availableCertOptions = useMemo(() => {
    const certIds = new Set<string>();
    rows.forEach((r) => certIds.add(r.certTypeId));
    bonusRows.forEach((r) => certIds.add(r.certTypeId));

    return Array.from(certIds).map((id) => {
      if (id === 'CUSTOM') {
        const customRow =
          rows.find((r) => r.certTypeId === 'CUSTOM') ||
          bonusRows.find((r) => r.certTypeId === 'CUSTOM');
        return { id, label: customRow?.customCertName || 'Chứng chỉ tự nhập' };
      }
      const opt = CERTIFICATE_OPTIONS.find((c) => c.id === id);
      return { id, label: opt?.label || id };
    });
  }, [rows, bonusRows]);

  const [selectedCertFilter, setSelectedCertFilter] = useState<string>(() => {
    return rows[0]?.certTypeId ?? 'ALL';
  });

  if (isEditing) {
    return (
      <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-4 py-2 text-xs text-[#475569]">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm quy đổi tối đa:</span>
            <strong className="text-[#0f172a]">{editableValue?.maxScore} điểm</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Hệ số trọng số:</span>
            <strong className="text-[#0f172a]">{weight}</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm khi không khớp:</span>
            <strong className="text-[#0f172a]">{editableValue?.fallbackScore} điểm</strong>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#cbd5e1] bg-white">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-5 text-center text-xs text-[#94a3b8]">
              <span>Chưa cấu hình loại chứng chỉ nào.</span>
              <Button type="button" variant="outline" size="sm" onClick={addRow}>
                <Plus aria-hidden="true" className="size-4" />
                Thêm loại chứng chỉ
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] table-fixed text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#475467]">
                  <tr>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[26%]' : 'w-[30%]'}`}>
                      Loại chứng chỉ
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[18%]' : 'w-[20%]'}`}>
                      Mức đạt
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[24%]' : 'w-[28%]'}`}>
                      Yêu cầu tối thiểu
                    </th>
                    <th
                      className={`px-3.5 py-2.5 text-right ${weight !== 1 ? 'w-[12%]' : 'w-[14%]'}`}
                    >
                      Điểm quy đổi
                    </th>
                    {weight !== 1 ? (
                      <th className="w-[12%] px-3.5 py-2.5 text-right text-[#2563eb]">
                        Sau trọng số
                      </th>
                    ) : null}
                    <th className="w-12 px-2 py-2.5 text-center">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {rows.map((row, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className="align-top transition-colors hover:bg-[#f8fafc]/50"
                    >
                      <td className="px-3.5 py-2.5">
                        <div className="min-w-40 space-y-1.5">
                          <select
                            aria-label={`Loại chứng chỉ quy tắc ${rowIndex + 1}`}
                            value={row.certTypeId}
                            onChange={(event) =>
                              updateRow(rowIndex, {
                                certTypeId: event.target.value,
                              })
                            }
                            className="h-9 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-semibold text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                          >
                            {CERTIFICATE_OPTIONS.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {row.certTypeId === 'CUSTOM' ? (
                            <input
                              aria-label={`Tên chứng chỉ tự nhập quy tắc ${rowIndex + 1}`}
                              type="text"
                              value={row.customCertName ?? ''}
                              onChange={(event) =>
                                updateRow(rowIndex, {
                                  customCertName: event.target.value,
                                })
                              }
                              placeholder="Tên chứng chỉ"
                              className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#002b6b] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                            />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <input
                          aria-label={`Mức đạt quy tắc ${rowIndex + 1}`}
                          type="text"
                          value={row.levelBadge ?? ''}
                          onChange={(event) =>
                            updateRow(rowIndex, {
                              levelBadge: event.target.value,
                            })
                          }
                          placeholder="Ví dụ: B1 (Bậc 3)"
                          className="h-9 w-full min-w-28 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#1d4ed8] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <LanguageMinimumScoreField
                          ariaLabel={`Yêu cầu tối thiểu quy tắc ${rowIndex + 1}`}
                          certTypeId={row.certTypeId}
                          value={row.minScoreText}
                          onChange={(minScoreText) => updateRow(rowIndex, { minScoreText })}
                        />
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <input
                          aria-label={`Điểm quy đổi quy tắc ${rowIndex + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={Number.isFinite(row.convertedScore) ? row.convertedScore : ''}
                          onChange={(event) =>
                            updateRow(rowIndex, {
                              convertedScore:
                                event.target.value === '' ? Number.NaN : Number(event.target.value),
                            })
                          }
                          placeholder="0"
                          className="h-9 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-bold text-[#475569] outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                        />
                      </td>
                      {weight !== 1 ? (
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#2563eb]">
                          {(row.convertedScore * weight).toFixed(2)}đ
                        </td>
                      ) : null}
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          aria-label={`Xóa quy tắc ${rowIndex + 1}`}
                          onClick={() => removeRow(rowIndex)}
                          className="rounded-md p-1.5 text-[#dc2626] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-lg border border-[#c7d2fe] bg-[#fafaff]">
          <div className="flex items-center justify-between border-b border-[#dbe4ff] px-3.5 py-2.5">
            <div>
              <h5 className="text-xs font-bold text-[#3730a3]">
                Mốc thưởng thêm khi đạt trình độ cao
              </h5>
              <p className="mt-0.5 text-[11px] text-[#64748b]">
                Áp dụng mốc thưởng cao nhất phù hợp.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addBonusRow}>
              <Plus aria-hidden="true" className="size-4" />
              Thêm mốc thưởng
            </Button>
          </div>

          {bonusRows.length === 0 ? (
            <p className="p-4 text-center text-xs text-[#94a3b8] italic">
              Chưa có mốc thưởng thêm.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] table-fixed text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f5f3ff] font-semibold text-[#475467]">
                  <tr>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[26%]' : 'w-[30%]'}`}>
                      Loại chứng chỉ
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[18%]' : 'w-[20%]'}`}>
                      Mức đạt
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[24%]' : 'w-[28%]'}`}>
                      Mốc thưởng
                    </th>
                    <th
                      className={`px-3.5 py-2.5 text-right ${weight !== 1 ? 'w-[12%]' : 'w-[14%]'}`}
                    >
                      Điểm thưởng
                    </th>
                    {weight !== 1 ? (
                      <th className="w-[12%] px-3.5 py-2.5 text-right text-[#2563eb]">
                        Sau trọng số
                      </th>
                    ) : null}
                    <th className="w-12 px-2 py-2.5 text-center">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eeeafe]">
                  {bonusRows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="align-top hover:bg-[#f8f7ff]">
                      <td className="px-3.5 py-2.5">
                        <div className="min-w-40 space-y-1.5">
                          <select
                            aria-label={`Loại chứng chỉ mốc thưởng ${rowIndex + 1}`}
                            value={row.certTypeId}
                            onChange={(event) =>
                              updateBonusRow(rowIndex, {
                                certTypeId: event.target.value,
                              })
                            }
                            className="h-9 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-semibold text-[#3730a3] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20"
                          >
                            {CERTIFICATE_OPTIONS.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          {row.certTypeId === 'CUSTOM' ? (
                            <input
                              aria-label={`Tên chứng chỉ tự nhập mốc thưởng ${rowIndex + 1}`}
                              type="text"
                              value={row.customCertName ?? ''}
                              onChange={(event) =>
                                updateBonusRow(rowIndex, {
                                  customCertName: event.target.value,
                                })
                              }
                              placeholder="Tên chứng chỉ"
                              className="h-8 w-full rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#3730a3] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20"
                            />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <input
                          aria-label={`Mức đạt mốc thưởng ${rowIndex + 1}`}
                          type="text"
                          value={row.levelBadge ?? ''}
                          onChange={(event) =>
                            updateBonusRow(rowIndex, {
                              levelBadge: event.target.value,
                            })
                          }
                          placeholder="Ví dụ: B2 (Bậc 4)"
                          className="h-9 w-full min-w-28 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-medium text-[#5b21b6] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20"
                        />
                      </td>
                      <td className="px-3.5 py-2.5">
                        <LanguageMinimumScoreField
                          ariaLabel={`Mốc thưởng quy tắc ${rowIndex + 1}`}
                          certTypeId={row.certTypeId}
                          value={row.minScoreText}
                          onChange={(minScoreText) => updateBonusRow(rowIndex, { minScoreText })}
                        />
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <input
                          aria-label={`Điểm thưởng mốc ${rowIndex + 1}`}
                          type="number"
                          min="0"
                          step="any"
                          value={Number.isFinite(row.convertedScore) ? row.convertedScore : ''}
                          onChange={(event) =>
                            updateBonusRow(rowIndex, {
                              convertedScore:
                                event.target.value === '' ? Number.NaN : Number(event.target.value),
                            })
                          }
                          placeholder="0"
                          className="h-9 w-20 rounded-md border border-[#c4c6d2] bg-white px-2 text-right text-xs font-bold text-[#4f46e5] outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/20"
                        />
                      </td>
                      {weight !== 1 ? (
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#2563eb]">
                          +{(row.convertedScore * weight).toFixed(2)}đ
                        </td>
                      ) : null}
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          aria-label={`Xóa mốc thưởng ${rowIndex + 1}`}
                          onClick={() => removeBonusRow(rowIndex)}
                          className="rounded-md p-1.5 text-[#dc2626] transition-colors hover:bg-red-50 hover:text-[#b91c1c]"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {rows.length > 0 ? (
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus aria-hidden="true" className="size-4" />
            Thêm loại chứng chỉ
          </Button>
        ) : null}

        <p className="text-xs text-[#64748b]">
          Chỉnh sửa trực tiếp các ô trong bảng, sau đó bấm “Lưu” để áp dụng thay đổi.
        </p>

        {inlineError ? (
          <p role="alert" className="text-[13px] text-[#ba1a1a]">
            {inlineError}
          </p>
        ) : null}
      </section>
    );
  }

  const activeFilter = availableCertOptions.some((opt) => opt.id === selectedCertFilter)
    ? selectedCertFilter
    : selectedCertFilter === 'ALL'
      ? 'ALL'
      : (availableCertOptions[0]?.id ?? 'ALL');

  const visibleRows =
    activeFilter === 'ALL' ? rows : rows.filter((r) => r.certTypeId === activeFilter);
  const visibleBonusRows =
    activeFilter === 'ALL' ? bonusRows : bonusRows.filter((r) => r.certTypeId === activeFilter);

  return (
    <section aria-label={`Cấu hình chi tiết ${criterion.name}`} className="space-y-3.5">
      {/* Summary parameters row & Certificate Selector */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs text-[#475569] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm quy đổi tối đa:</span>
            <strong className="text-[#0f172a]">{criterion.maxScore} điểm</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Hệ số trọng số:</span>
            <strong className="text-[#0f172a]">{criterion.weight}</strong>
          </div>
          <div className="hidden h-3 w-px bg-slate-300 sm:block" />
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-[#64748b]">Điểm khi không khớp:</span>
            <strong className="text-[#0f172a]">{criterion.fallbackScore} điểm</strong>
          </div>
        </div>

        {availableCertOptions.length > 0 && (
          <div className="flex items-center gap-2">
            <label
              htmlFor={`cert-view-select-${criterion.id}`}
              className="shrink-0 font-semibold text-[#334155]"
            >
              Xem loại chứng chỉ:
            </label>
            <select
              id={`cert-view-select-${criterion.id}`}
              value={activeFilter}
              onChange={(e) => setSelectedCertFilter(e.target.value)}
              className="h-8 rounded-md border border-[#c4c6d2] bg-white px-2 text-xs font-semibold text-[#002b6b] shadow-sm transition-colors outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
            >
              {availableCertOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
              <option value="ALL">-- Tất cả chứng chỉ ({rows.length}) --</option>
            </select>
          </div>
        )}
      </div>

      {/* Accepted Certificates Table */}
      <div className="overflow-hidden rounded-lg border border-[#cbd5e1] bg-white shadow-sm">
        {visibleRows.length === 0 ? (
          <div className="bg-white p-3 text-center text-xs text-[#94a3b8] italic">
            Chưa có quy định chuẩn điểm cho chứng chỉ này.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed text-left text-xs">
              <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] font-semibold text-[#475467]">
                <tr>
                  <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[28%]' : 'w-[32%]'}`}>
                    Loại chứng chỉ
                  </th>
                  <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[20%]' : 'w-[22%]'}`}>
                    Mức đạt
                  </th>
                  <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[24%]' : 'w-[28%]'}`}>
                    Yêu cầu tối thiểu
                  </th>
                  <th
                    className={`px-3.5 py-2.5 text-right ${weight !== 1 ? 'w-[14%]' : 'w-[18%]'}`}
                  >
                    Điểm quy đổi
                  </th>
                  {weight !== 1 && (
                    <th className="w-[14%] px-3.5 py-2.5 text-right text-[#2563eb]">
                      Sau trọng số
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {visibleRows.map((row) => {
                  const certOpt = CERTIFICATE_OPTIONS.find((c) => c.id === row.certTypeId);
                  const certName =
                    row.certTypeId === 'CUSTOM'
                      ? row.customCertName || 'Chứng chỉ tự nhập'
                      : certOpt?.label || 'Chứng chỉ';

                  return (
                    <tr key={row.id} className="transition-colors hover:bg-[#f8fafc]/50">
                      <td className="px-3.5 py-2.5 font-bold text-[#002b6b]">{certName}</td>
                      <td className="px-3.5 py-2.5">
                        {row.levelBadge ? (
                          <span className="inline-flex rounded border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                            {row.levelBadge}
                          </span>
                        ) : (
                          <span className="text-[#94a3b8]">—</span>
                        )}
                      </td>
                      <td
                        className="truncate px-3.5 py-2.5 font-medium text-[#334155]"
                        title={row.minScoreText}
                      >
                        {row.minScoreText || 'Không yêu cầu'}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-bold text-[#475569]">
                        {row.convertedScore}đ
                      </td>
                      {weight !== 1 && (
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#2563eb]">
                          {(row.convertedScore * weight).toFixed(2)}đ
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {bonusRows.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-[#c7d2fe] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#dbe4ff] bg-[#fafaff] px-3.5 py-2">
            <div>
              <h5 className="text-xs font-bold text-[#3730a3]">
                Mốc thưởng thêm khi đạt trình độ cao
              </h5>
              <p className="text-[11px] text-[#64748b]">Áp dụng mốc thưởng cao nhất phù hợp.</p>
            </div>
            {activeFilter !== 'ALL' && (
              <span className="rounded bg-[#eeeafe] px-2 py-0.5 text-[10px] font-semibold text-[#4f46e5]">
                {visibleBonusRows.length > 0
                  ? `${visibleBonusRows.length} mốc thưởng`
                  : 'Không có thưởng thêm'}
              </span>
            )}
          </div>
          {visibleBonusRows.length === 0 ? (
            <div className="bg-white p-3 text-center text-xs text-[#94a3b8] italic">
              Chứng chỉ này không áp dụng mốc thưởng thêm.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-left text-xs">
                <thead className="border-b border-[#e2e8f0] bg-[#f5f3ff] font-semibold text-[#475467]">
                  <tr>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[28%]' : 'w-[32%]'}`}>
                      Loại chứng chỉ
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[20%]' : 'w-[22%]'}`}>
                      Mức đạt
                    </th>
                    <th className={`px-3.5 py-2.5 ${weight !== 1 ? 'w-[24%]' : 'w-[28%]'}`}>
                      Mốc thưởng
                    </th>
                    <th
                      className={`px-3.5 py-2.5 text-right ${weight !== 1 ? 'w-[14%]' : 'w-[18%]'}`}
                    >
                      Điểm thưởng
                    </th>
                    {weight !== 1 && (
                      <th className="w-[14%] px-3.5 py-2.5 text-right text-[#2563eb]">
                        Sau trọng số
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eeeafe]">
                  {visibleBonusRows.map((row) => {
                    const certificateName =
                      row.certTypeId === 'CUSTOM'
                        ? row.customCertName || 'Chứng chỉ tự nhập'
                        : CERTIFICATE_OPTIONS.find((option) => option.id === row.certTypeId)
                            ?.label || 'Chứng chỉ';
                    return (
                      <tr key={row.id} className="hover:bg-[#f8f7ff]">
                        <td className="px-3.5 py-2.5 font-bold text-[#3730a3]">
                          {certificateName}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {row.levelBadge ? (
                            <span className="inline-flex rounded border border-[#ddd6fe] bg-[#f5f3ff] px-2 py-0.5 text-[10px] font-semibold text-[#5b21b6]">
                              {row.levelBadge}
                            </span>
                          ) : (
                            <span className="text-[#94a3b8]">—</span>
                          )}
                        </td>
                        <td className="truncate px-3.5 py-2.5 font-medium text-[#334155]">
                          {row.minScoreText}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-[#4f46e5]">
                          +{row.convertedScore}đ
                        </td>
                        {weight !== 1 && (
                          <td className="px-3.5 py-2.5 text-right font-bold text-[#2563eb]">
                            +{(row.convertedScore * weight).toFixed(2)}đ
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
