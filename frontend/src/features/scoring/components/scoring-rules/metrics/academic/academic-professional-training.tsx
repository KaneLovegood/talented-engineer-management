import type {
  CriterionInput,
  ProfessionalTrainingConfig,
} from '@/features/scoring/types/scoring.types';

import { Field, NumberInput, WeightField } from '../../shared/scoring-rule-fields';

export function emptyProfessionalTrainingConfig(): ProfessionalTrainingConfig {
  return {
    allowOnline: false,
    allowOffline: false,
    minimumDurationHours: Number.NaN,
    baseBonusScore: Number.NaN,
    additionalBonusDurationHours: Number.NaN,
    additionalBonusScore: Number.NaN,
  };
}

export function validateProfessionalTrainingConfig(
  config: ProfessionalTrainingConfig | undefined,
): string[] {
  if (!config) {
    return ['Vui lòng cấu hình quy định bồi dưỡng chuyên môn.'];
  }

  const issues: string[] = [];
  const hasAdditionalHours = Number.isFinite(config.additionalBonusDurationHours);
  const hasAdditionalBonus = Number.isFinite(config.additionalBonusScore);

  if (!config.allowOnline && !config.allowOffline) {
    issues.push('Chọn ít nhất một hình thức khóa học được chấp nhận.');
  }
  if (!Number.isFinite(config.minimumDurationHours) || config.minimumDurationHours < 0) {
    issues.push('Số giờ tối thiểu phải là số không âm.');
  }
  if (!Number.isFinite(config.baseBonusScore) || config.baseBonusScore < 0) {
    issues.push('Điểm thưởng phải là số không âm.');
  }
  if (hasAdditionalHours !== hasAdditionalBonus) {
    issues.push('Số giờ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.');
  }
  if (
    hasAdditionalHours &&
    Number.isFinite(config.minimumDurationHours) &&
    config.additionalBonusDurationHours! <= config.minimumDurationHours
  ) {
    issues.push('Số giờ thưởng thêm phải lớn hơn số giờ tối thiểu.');
  }
  if (hasAdditionalBonus && config.additionalBonusScore! < 0) {
    issues.push('Điểm thưởng thêm phải là số không âm.');
  }
  return issues;
}

export function ProfessionalDevelopmentConfiguration({
  onChange,
  value,
}: {
  onChange: (value: CriterionInput) => void;
  value: CriterionInput;
}) {
  const config = value.professionalTrainingConfig ?? emptyProfessionalTrainingConfig();
  const update = (patch: Partial<ProfessionalTrainingConfig>) =>
    onChange({
      ...value,
      professionalTrainingConfig: { ...config, ...patch },
    });

  return (
    <section
      aria-labelledby="professional-development-configuration-title"
      className="border-t border-[#e0e3e6] pt-5"
    >
      <div>
        <h3 id="professional-development-configuration-title" className="font-semibold">
          2. Cấu hình bồi dưỡng chuyên môn
        </h3>
        <p className="mt-1 text-[13px] text-[#62656f]">
          Chọn hình thức khóa học được chấp nhận và thiết lập mốc thời lượng để quy đổi điểm.
        </p>
      </div>

      <fieldset className="mt-4">
        <legend className="text-[12px] font-semibold tracking-[0.04em] text-[#434651]">
          HÌNH THỨC KHÓA HỌC ĐƯỢC CHẤP NHẬN (Bắt buộc)
        </legend>
        <p className="mt-1 text-xs leading-4 text-[#62656f]">
          Có thể chọn khóa học trực tuyến, trực tiếp hoặc đồng thời cả hai.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CourseFormatCheckbox
            checked={config.allowOnline}
            description="Chấp nhận chứng chỉ khóa học học qua nền tảng trực tuyến."
            label="Khóa học online"
            onChange={(allowOnline) => update({ allowOnline })}
          />
          <CourseFormatCheckbox
            checked={config.allowOffline}
            description="Chấp nhận chứng chỉ khóa học trực tiếp hoặc tập trung."
            label="Khóa học offline"
            onChange={(allowOffline) => update({ allowOffline })}
          />
        </div>
      </fieldset>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field
          label="SỐ GIỜ TỐI THIỂU (Bắt buộc)"
          explanation="Thời lượng tối thiểu của khóa học để được nhận điểm thưởng cơ bản."
          helper="Thời lượng khóa học được xác nhận từ chứng chỉ hoặc minh chứng đã duyệt."
        >
          <NumberInput
            value={config.minimumDurationHours}
            onChange={(minimumDurationHours) => update({ minimumDurationHours })}
            placeholder="Ví dụ: 3"
          />
        </Field>
        <Field
          label="ĐIỂM THƯỞNG (Bắt buộc)"
          explanation="Điểm quy đổi khi khóa học đạt số giờ tối thiểu."
          helper="Không áp dụng khi chưa đạt mốc thời lượng tối thiểu."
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
              SỐ GIỜ THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
          explanation="Mốc thời lượng cao hơn để khóa học nhận thêm điểm thưởng."
          helper="Nhập cùng điểm thưởng thêm, hoặc để trống cả hai trường."
        >
          <NumberInput
            value={config.additionalBonusDurationHours}
            onChange={(additionalBonusDurationHours) => update({ additionalBonusDurationHours })}
            placeholder="Ví dụ: 10"
          />
        </Field>
        <Field
          label={
            <>
              ĐIỂM THƯỞNG THÊM{' '}
              <span className="font-normal tracking-normal normal-case">(Tùy chọn)</span>
            </>
          }
          explanation="Điểm được cộng thêm khi khóa học đạt mốc số giờ thưởng thêm."
          helper="Điểm này được cộng vào điểm thưởng cơ bản."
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

      <ProfessionalTrainingPreview config={config} />
    </section>
  );
}

function CourseFormatCheckbox({
  checked,
  description,
  label,
  onChange,
}: {
  checked: boolean;
  description: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#e0e3e6] bg-white p-4">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 size-4 accent-[#002b6b]"
      />
      <span>
        <span className="block text-sm font-semibold text-[#191c1e]">{label}</span>
        <span className="mt-1 block text-[13px] text-[#62656f]">{description}</span>
      </span>
    </label>
  );
}

export function ProfessionalTrainingPreview({ config }: { config: ProfessionalTrainingConfig }) {
  const courseFormats = [
    config.allowOnline ? 'online' : null,
    config.allowOffline ? 'offline' : null,
  ].filter((format): format is string => Boolean(format));
  const hasBaseRule =
    Number.isFinite(config.minimumDurationHours) && Number.isFinite(config.baseBonusScore);
  const hasAdditionalRule =
    Number.isFinite(config.additionalBonusDurationHours) &&
    Number.isFinite(config.additionalBonusScore);

  if (!hasBaseRule) {
    return (
      <p className="mt-5 rounded-lg bg-[#f4f7ff] px-3 py-2 text-[13px] text-[#62656f]">
        Chọn hình thức khóa học và nhập số giờ tối thiểu cùng điểm thưởng để xem cách chấm.
      </p>
    );
  }

  return (
    <aside className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4" aria-live="polite">
      <h4 className="text-sm font-semibold text-[#002b6b]">Xem trước cách chấm</h4>
      <div className="mt-3 grid gap-2 text-[13px] leading-5 text-[#273142]">
        <p className="rounded-lg bg-white px-3 py-2">
          Khóa học {courseFormats.length ? courseFormats.join(' hoặc ') : 'được chọn'} từ{' '}
          {config.minimumDurationHours} giờ: nhận {config.baseBonusScore} điểm.
        </p>
        {hasAdditionalRule ? (
          <p className="rounded-lg bg-white px-3 py-2">
            Từ {config.additionalBonusDurationHours} giờ: cộng thêm {config.additionalBonusScore}{' '}
            điểm, tổng cộng {config.baseBonusScore + config.additionalBonusScore!} điểm.
          </p>
        ) : null}
      </div>
    </aside>
  );
}
