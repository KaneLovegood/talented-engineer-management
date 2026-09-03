import type {
  CreditRegulationConfig,
  CriterionInput,
} from '@/features/scoring/types/scoring.types';

import { Field, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

export function emptyCreditConfig(): CreditRegulationConfig {
  return {
    minimumPassedCredits: Number.NaN,
    baseBonusScore: Number.NaN,
    bonusCreditThreshold: Number.NaN,
    additionalBonusScore: Number.NaN,
    allowFailedCredits: false,
    allowedFailedCredits: Number.NaN,
    penaltyPerFailedCredit: Number.NaN,
  };
}

export function validateCreditConfig(config: CreditRegulationConfig | undefined): string[] {
  if (!config) {
    return ['Vui lòng cấu hình quy định về tín chỉ.'];
  }
  const issues: string[] = [];
  const hasBonusThreshold = Number.isFinite(config.bonusCreditThreshold);
  const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);
  if (!Number.isFinite(config.minimumPassedCredits) || config.minimumPassedCredits < 0) {
    issues.push('Số tín chỉ tối thiểu phải là số không âm.');
  }
  if (!Number.isFinite(config.baseBonusScore) || config.baseBonusScore < 0) {
    issues.push('Điểm thưởng phải là số không âm.');
  }
  if (hasBonusThreshold !== hasAdditionalBonus) {
    issues.push('Tín chỉ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.');
  }
  if (hasBonusThreshold && config.bonusCreditThreshold! <= config.minimumPassedCredits) {
    issues.push('Tín chỉ thưởng thêm phải lớn hơn số tín chỉ tối thiểu.');
  }
  if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
    issues.push('Điểm thưởng thêm không được là số âm.');
  }
  if (config.allowFailedCredits) {
    if (!Number.isFinite(config.allowedFailedCredits) || config.allowedFailedCredits! < 0) {
      issues.push('Số tín chỉ cho phép rớt phải là số không âm.');
    }
    if (!Number.isFinite(config.penaltyPerFailedCredit) || config.penaltyPerFailedCredit! < 0) {
      issues.push('Điểm trừ theo mỗi tín chỉ rớt phải là số không âm.');
    }
  }
  return issues;
}

export function CreditRegulationConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const config = value.creditConfig ?? emptyCreditConfig();
  const update = (patch: Partial<CreditRegulationConfig>) =>
    onChange({ ...value, creditConfig: { ...config, ...patch } });

  return (
    <section
      aria-labelledby="credit-regulation-configuration-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div>
        <h3 id="credit-regulation-configuration-title" className="font-semibold">
          2. Cấu hình quy định về tín chỉ
        </h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Thiết lập điểm thưởng theo số tín chỉ đạt và điều kiện đối với tín chỉ rớt.
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label="TÍN CHỈ TỐI THIỂU (Bắt buộc)"
          explanation="Số tín chỉ sinh viên cần đạt để được nhận điểm thưởng."
          helper="Dùng số tín chỉ đã đạt."
        >
          <NumberInput
            value={config.minimumPassedCredits}
            onChange={(minimumPassedCredits) => update({ minimumPassedCredits })}
            placeholder="Ví dụ: 38"
          />
        </Field>
        <Field
          label="ĐIỂM THƯỞNG (Bắt buộc)"
          explanation="Điểm quy đổi khi đạt số tín chỉ tối thiểu."
          helper="Không áp dụng khi chưa đạt mốc tối thiểu."
        >
          <NumberInput
            value={config.baseBonusScore}
            onChange={(baseBonusScore) => update({ baseBonusScore })}
            placeholder="Ví dụ: 10"
          />
        </Field>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field
          label={
            <>
              TÍN CHỈ THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
          explanation="Mốc tín chỉ cao hơn để sinh viên nhận thêm điểm thưởng."
          helper="Nhập cùng điểm thưởng thêm, hoặc để trống cả hai trường."
        >
          <NumberInput
            value={config.bonusCreditThreshold}
            onChange={(bonusCreditThreshold) => update({ bonusCreditThreshold })}
            placeholder="Ví dụ: 45"
          />
        </Field>
        <Field
          label={
            <>
              ĐIỂM THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
          explanation="Điểm được cộng thêm khi đạt mốc tín chỉ thưởng thêm."
          helper="Được cộng vào điểm thưởng ở mốc tối thiểu."
        >
          <NumberInput
            value={config.additionalBonusScore}
            onChange={(additionalBonusScore) => update({ additionalBonusScore })}
            placeholder="Ví dụ: 5"
          />
        </Field>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <WeightField value={value.weight} onChange={(weight) => onChange({ ...value, weight })} />
      </div>
      <div className="mt-5 border-t border-[#e0e3e6] pt-5">
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#e0e3e6] bg-white p-4">
          <input
            type="checkbox"
            checked={config.allowFailedCredits}
            onChange={(event) => update({ allowFailedCredits: event.target.checked })}
            className="mt-0.5 size-4 accent-[#002b6b]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#191c1e]">Cho phép rớt môn</span>
            <span className="mt-1 block text-[13px] text-[#62656f]">
              Vượt quá giới hạn tín chỉ rớt sẽ không đủ điều kiện xét hồ sơ.
            </span>
          </span>
        </label>
        {config.allowFailedCredits ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="SỐ TÍN CHỈ CHO PHÉP RỚT (Bắt buộc)"
              explanation="Giới hạn tín chỉ rớt vẫn được xét hồ sơ."
              helper="Vượt giới hạn này, hồ sơ bị loại khỏi xét chọn."
            >
              <NumberInput
                value={config.allowedFailedCredits}
                onChange={(allowedFailedCredits) => update({ allowedFailedCredits })}
                placeholder="Ví dụ: 3"
              />
            </Field>
            <Field
              label="ĐIỂM TRỪ KHI RỚT (THEO MỖI TÍN)"
              explanation="Số điểm trừ cho mỗi tín chỉ rớt trong giới hạn được phép."
              helper="Điểm cuối không thấp hơn 0."
            >
              <NumberInput
                value={config.penaltyPerFailedCredit}
                onChange={(penaltyPerFailedCredit) => update({ penaltyPerFailedCredit })}
                placeholder="Ví dụ: 1"
              />
            </Field>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function CreditRegulationPreview({ config }: { config: CreditRegulationConfig }) {
  const hasBaseRule =
    Number.isFinite(config.minimumPassedCredits) && Number.isFinite(config.baseBonusScore);
  const hasBonusRule =
    Number.isFinite(config.bonusCreditThreshold) && Number.isFinite(config.additionalBonusScore);
  const additionalBonusScore = config.additionalBonusScore ?? 0;
  const hasFailedCreditConfig =
    config.allowFailedCredits &&
    Number.isFinite(config.allowedFailedCredits) &&
    Number.isFinite(config.penaltyPerFailedCredit);

  if (!hasBaseRule) {
    return (
      <p className="mt-3 rounded-lg bg-white px-3 py-2 text-[13px] text-[#62656f]">
        Nhập số tín chỉ tối thiểu và điểm thưởng để xem cách chấm.
      </p>
    );
  }

  return (
    <div className="mt-3 grid gap-2 text-[13px] leading-5 text-[#273142]">
      <p className="rounded-lg bg-white px-3 py-2">
        Từ {config.minimumPassedCredits} tín chỉ đạt: nhận {config.baseBonusScore} điểm thưởng.
      </p>
      {hasBonusRule ? (
        <p className="rounded-lg bg-white px-3 py-2">
          Từ {config.bonusCreditThreshold} tín chỉ đạt: cộng thêm {config.additionalBonusScore}{' '}
          điểm, tổng cộng {config.baseBonusScore + additionalBonusScore} điểm.
        </p>
      ) : null}
      {config.allowFailedCredits ? (
        hasFailedCreditConfig ? (
          <p className="rounded-lg bg-white px-3 py-2">
            Được rớt tối đa {config.allowedFailedCredits} tín chỉ; mỗi tín chỉ rớt trừ{' '}
            {config.penaltyPerFailedCredit} điểm. Vượt giới hạn, hồ sơ không đủ điều kiện xét.
          </p>
        ) : (
          <p className="rounded-lg bg-white px-3 py-2 text-[#8a4b00]">
            Nhập giới hạn tín chỉ rớt và điểm trừ để hoàn tất cấu hình rớt môn.
          </p>
        )
      ) : (
        <p className="rounded-lg bg-white px-3 py-2">
          Không cho phép rớt môn; điểm được tính theo số tín chỉ đạt.
        </p>
      )}
    </div>
  );
}
