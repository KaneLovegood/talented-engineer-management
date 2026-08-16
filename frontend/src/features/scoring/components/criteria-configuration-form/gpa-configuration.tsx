import type { CriterionInput, GpaIncrementConfig } from '@/features/scoring/types/scoring.types';

import { Field, fieldClass, NumberInput, WeightField } from './criterion-form-fields';

export function emptyGpaConfig(): GpaIncrementConfig {
  return {
    scale: undefined,
    minimumGpa: Number.NaN,
    maximumGpa: Number.NaN,
    gpaIncrement: Number.NaN,
    baseScore: Number.NaN,
    pointsPerIncrement: Number.NaN,
  };
}

export function calculateGpaConfig(config: GpaIncrementConfig | undefined):
  | { error: string }
  | {
      steps: number;
      maximumScore: number;
      nextGpa: number;
      nextScore: number;
    } {
  if (!config || Object.values(config).some((value) => !Number.isFinite(value))) {
    return { error: 'Vui lòng nhập đủ cấu hình GPA.' };
  }
  if (config.minimumGpa >= config.maximumGpa) {
    return { error: 'GPA tối thiểu phải nhỏ hơn GPA tối đa.' };
  }
  if (config.gpaIncrement <= 0) {
    return { error: 'Đơn vị tăng GPA phải lớn hơn 0.' };
  }
  if (config.baseScore < 0 || config.pointsPerIncrement < 0) {
    return { error: 'Điểm tại GPA tối thiểu và điểm quy đổi mỗi đơn vị phải là số không âm.' };
  }
  const exactSteps = (config.maximumGpa - config.minimumGpa) / config.gpaIncrement;
  const steps = Math.round(exactSteps);
  if (Math.abs(exactSteps - steps) > 0.0000001) {
    return { error: 'Khoảng GPA phải chia hết cho đơn vị tăng GPA.' };
  }
  return {
    steps,
    maximumScore: Number((config.baseScore + steps * config.pointsPerIncrement).toFixed(4)),
    nextGpa: Number((config.minimumGpa + config.gpaIncrement).toFixed(4)),
    nextScore: Number((config.baseScore + config.pointsPerIncrement).toFixed(4)),
  };
}

export function GpaConfiguration({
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
  const isReady = !('error' in calculation);

  return (
    <section aria-labelledby="gpa-configuration-title" className="border-t border-[#e0e3e6] pt-5">
      <div>
        <h3 id="gpa-configuration-title" className="font-semibold">
          2. Cấu hình cách tính GPA
        </h3>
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
            value={config.scale ?? ''}
            onChange={(event) => {
              const scale = Number(event.target.value) as GpaIncrementConfig['scale'];
              updateConfig({ scale, maximumGpa: scale });
            }}
            className={fieldClass}
          >
            <option value="" disabled>
              Chọn thang điểm GPA
            </option>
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
                  value={Number.isFinite(config.minimumGpa) ? config.minimumGpa : ''}
                  onChange={(event) =>
                    updateConfig({
                      minimumGpa:
                        event.target.value === '' ? Number.NaN : Number(event.target.value),
                    })
                  }
                  placeholder={config.scale === 10 ? 'Ví dụ: 8.0' : 'Ví dụ: 3.2'}
                  className="min-w-0 flex-1 border-0 bg-transparent px-3 text-sm outline-none placeholder:text-[#9a9da7]"
                />
                <span className="flex w-12 shrink-0 items-center justify-center border-l border-[#c4c6d2] bg-[#f2f4f7] text-sm font-semibold text-[#434651]">
                  /{config.scale}
                </span>
              </div>
            </Field>
            <Field
              label="ĐIỂM TẠI GPA TỐI THIỂU (Bắt buộc)"
              explanation="Là số điểm quy đổi được nhận đúng tại mốc GPA tối thiểu."
              helper="Điểm gốc tại mốc GPA tối thiểu."
            >
              <NumberInput
                value={config.baseScore}
                onChange={(baseScore) => updateConfig({ baseScore })}
                placeholder="Ví dụ: 50"
              />
            </Field>
            <Field
              label="ĐƠN VỊ TĂNG GPA (Bắt buộc)"
              explanation="Là khoảng GPA dùng cho mỗi lần tăng điểm quy đổi sau mốc GPA tối thiểu."
              helper="Ví dụ: 0.01 hoặc 0.1."
            >
              <NumberInput
                value={config.gpaIncrement}
                onChange={(gpaIncrement) => updateConfig({ gpaIncrement })}
                placeholder="Ví dụ: 0.01"
                step="0.01"
              />
            </Field>
            <Field
              label="ĐIỂM QUY ĐỔI MỖI ĐƠN VỊ (Bắt buộc)"
              explanation="Là số điểm được cộng thêm cho mỗi đơn vị tăng GPA đã khai báo."
              helper="Số điểm cộng cho mỗi đơn vị tăng."
            >
              <NumberInput
                value={config.pointsPerIncrement}
                onChange={(pointsPerIncrement) => updateConfig({ pointsPerIncrement })}
                placeholder="Ví dụ: 1"
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <WeightField
              value={value.weight}
              onChange={(weightValue) => onChange({ ...value, weight: weightValue })}
            />
          </div>

          <aside
            aria-live="polite"
            className="mt-5 rounded-xl border border-[#d9e2ff] bg-[#f4f7ff] p-4"
          >
            <h4 className="text-sm font-semibold text-[#002b6b]">
              Minh họa theo cấu hình hiện tại
            </h4>
            {isReady ? (
              <div className="mt-2 grid gap-1.5 text-[13px] leading-5 text-[#273142]">
                <p>
                  GPA {config.minimumGpa} nhận {config.baseScore} điểm quy đổi.
                </p>
                <p>
                  Mỗi tăng {config.gpaIncrement} GPA cộng thêm {config.pointsPerIncrement} điểm.
                </p>
                <p>
                  Với trọng số {weight},<strong>Điểm cuối cùng</strong> ={' '}
                  <strong>(Điểm quy đổi) × {weight}</strong>.
                </p>
                <p>
                  Ví dụ GPA {calculation.nextGpa} nhận {calculation.nextScore} × {weight} ={' '}
                  <strong>{calculation.nextScore * weight} điểm</strong>.
                </p>
                <p>
                  GPA {config.maximumGpa} nhận {calculation.maximumScore} × {weight} ={' '}
                  <strong>{calculation.maximumScore * weight} điểm</strong>.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[13px] text-[#4f5665]">{calculation.error}</p>
            )}
          </aside>
        </>
      ) : (
        <p className="mt-3 text-[13px] text-[#62656f]">
          Chọn thang điểm GPA để tiếp tục cấu hình quy đổi.
        </p>
      )}
    </section>
  );
}
