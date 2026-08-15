'use client';

import { Field, InfoTooltip } from '@/components/ui/form-field';
import { fieldClass, Input } from '@/components/ui/input';

export { Field, fieldClass, InfoTooltip };

export function NumberInput({
  id,
  onChange,
  placeholder,
  step,
  value,
}: {
  id?: string;
  onChange: (value: number) => void;
  placeholder?: string;
  step?: string;
  value: number | undefined;
}) {
  return (
    <Input
      id={id}
      type="number"
      step={step ?? 'any'}
      value={value !== undefined && Number.isFinite(value) ? value : ''}
      onChange={(event) =>
        onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))
      }
      placeholder={placeholder}
    />
  );
}

export function WeightField({
  onChange,
  value,
}: {
  onChange: (weight: number) => void;
  value: number;
}) {
  return (
    <Field
      label={
        <>
          TRỌNG SỐ <span className="font-normal tracking-normal normal-case">(Tuỳ chọn)</span>
        </>
      }
      explanation="Là đơn vị thể hiện độ quan trọng của tiêu chí và sẽ nhân với điểm quy đổi. Để trống, hệ thống dùng trọng số 1."
      helper="Tổng điểm quy đổi x trọng số = ĐIỂM CUỐI CÙNG CỦA TIÊU CHÍ NÀY."
    >
      <NumberInput
        id="criterion-weight"
        value={value}
        onChange={onChange}
        placeholder="Để trống: 1"
        step="0.1"
      />
    </Field>
  );
}
