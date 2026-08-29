import type { CriterionInput, ScoringRuleInput } from '@/features/scoring/types/scoring.types';

import { Field, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

const CONDUCT_SCORE_MAXIMUM = 100;

export interface ConductScoreConfig {
  minimumScore: number;
  bonusScore: number;
  bonusThreshold: number;
  additionalBonus: number;
}

export function getConductScoreConfig(value: CriterionInput): ConductScoreConfig {
  const rules = value.rules.filter((rule) => rule.metricCode === 'CONDUCT_SCORE');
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

export function withConductScoreConfig(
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
    ruleType: 'NUMERIC_RANGE',
    metricCode: 'CONDUCT_SCORE',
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
            ruleType: 'NUMERIC_RANGE',
            metricCode: 'CONDUCT_SCORE',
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

export function validateConductScoreConfig(value: CriterionInput): string[] {
  const config = getConductScoreConfig(value);
  const issues: string[] = [];
  const hasBonusThreshold = Number.isFinite(config.bonusThreshold);
  const hasAdditionalBonus = Number.isFinite(config.additionalBonus);

  if (
    Number.isFinite(config.minimumScore) &&
    (config.minimumScore < 0 || config.minimumScore >= CONDUCT_SCORE_MAXIMUM)
  ) {
    issues.push('Điểm rèn luyện tối thiểu phải từ 0 đến dưới 100.');
  }
  if (hasBonusThreshold !== hasAdditionalBonus) {
    issues.push('Mốc đạt thưởng thêm và điểm rèn luyện thưởng thêm phải được nhập cùng nhau.');
  }
  if (
    hasBonusThreshold &&
    Number.isFinite(config.minimumScore) &&
    (config.bonusThreshold <= config.minimumScore || config.bonusThreshold >= CONDUCT_SCORE_MAXIMUM)
  ) {
    issues.push('Mốc đạt thưởng thêm phải lớn hơn điểm tối thiểu và nhỏ hơn 100.');
  }
  if (hasAdditionalBonus && config.additionalBonus < 0) {
    issues.push('Điểm rèn luyện thưởng thêm không được là số âm.');
  }
  return issues;
}

export function ConductScoreConfiguration({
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
  const updateConfig = (patch: Partial<ConductScoreConfig>) => {
    onChange(withConductScoreConfig(value, patch));
  };

  return (
    <section
      aria-labelledby="conduct-score-configuration-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div>
        <h3 id="conduct-score-configuration-title" className="font-semibold">
          2. Cấu hình điểm rèn luyện
        </h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Xác định mốc điểm rèn luyện để nhận điểm thưởng; có thể thưởng thêm khi sinh viên đạt một
          mốc cao hơn.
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
          label={
            <>
              ĐIỂM RÈN LUYỆN THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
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
          label={
            <>
              ĐIỂM THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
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

      <aside
        aria-live="polite"
        className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4"
      >
        <h4 className="text-sm font-semibold text-[#002b6b]">Minh họa theo cấu hình hiện tại</h4>
        {Number.isFinite(config.minimumScore) && Number.isFinite(config.bonusScore) ? (
          <div className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[#273142]">
            <p>
              Từ {config.minimumScore} điểm rèn luyện: nhận {config.bonusScore} điểm thưởng.
            </p>
            {hasCompleteBonusMilestone ? (
              <p>
                Từ {config.bonusThreshold} điểm rèn luyện: thưởng thêm {config.additionalBonus}{' '}
                điểm, tổng cộng {config.bonusScore + config.additionalBonus} điểm.
              </p>
            ) : hasBonusMilestone ? (
              <p>Hãy nhập đủ mốc đạt thưởng thêm và điểm thưởng thêm để áp dụng mức thưởng này.</p>
            ) : null}
            <p>Điểm cuối cùng = điểm thưởng × trọng số.</p>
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
