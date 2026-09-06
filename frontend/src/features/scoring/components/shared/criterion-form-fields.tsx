import React from 'react';

import { Field, InfoTooltip } from '@/components/ui/form-field';
import { fieldClass, Input } from '@/components/ui/input';

export { Field, fieldClass, InfoTooltip };

export function NumberInput({
  className,
  id,
  min,
  max,
  onChange,
  placeholder,
  step,
  value,
}: {
  className?: string;
  id?: string;
  min?: number | string;
  max?: number | string;
  onChange: (value: number) => void;
  placeholder?: string;
  step?: string;
  value: number | undefined;
}) {
  const handleWheel = (event: React.WheelEvent<HTMLInputElement>) => {
    if (document.activeElement === event.currentTarget) {
      event.preventDefault();
      const current = value !== undefined && Number.isFinite(value) ? value : 0;
      const stepVal = step && step !== 'any' ? Number(step) : 1;
      const delta = event.deltaY < 0 ? stepVal : -stepVal;
      const nextVal = Math.round((current + delta) * 10000) / 10000;
      if (min !== undefined && nextVal < Number(min)) {
        return;
      }
      if (max !== undefined && nextVal > Number(max)) {
        return;
      }
      onChange(nextVal);
    }
  };

  return (
    <Input
      id={id}
      className={className}
      type="number"
      min={min}
      max={max}
      step={step ?? 'any'}
      value={value !== undefined && Number.isFinite(value) ? value : ''}
      onChange={(event) =>
        onChange(event.target.value === '' ? Number.NaN : Number(event.target.value))
      }
      onWheel={handleWheel}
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
