// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
  attachVietnameseNativeValidation,
  computeNearestStepValues,
  getVietnameseValidationMessage,
} from '@/lib/native-validation-vi';

describe('native-validation-vi', () => {
  it('computes nearest valid step values accurately for decimals like GPA 3.38 with step 0.1', () => {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '4';
    input.step = '0.1';
    input.value = '3.38';

    expect(computeNearestStepValues(input)).toEqual({
      low: '3.3',
      high: '3.4',
    });
  });

  it('clamps nearest valid step values when bounded by max or min', () => {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '3.35';
    input.step = '0.1';
    input.value = '3.34';

    expect(computeNearestStepValues(input)).toEqual({
      low: '3.3',
      high: null,
    });
  });

  it('localizes stepMismatch, valueMissing, rangeUnderflow, and rangeOverflow to Vietnamese', () => {
    const numberInput = document.createElement('input');
    numberInput.type = 'number';
    numberInput.min = '0';
    numberInput.max = '4';
    numberInput.step = '0.1';
    numberInput.value = '3.38';

    expect(getVietnameseValidationMessage(numberInput)).toBe(
      'Vui lòng nhập giá trị hợp lệ. Hai giá trị hợp lệ gần nhất là 3.3 và 3.4.',
    );

    const requiredInput = document.createElement('input');
    requiredInput.type = 'text';
    requiredInput.required = true;
    expect(getVietnameseValidationMessage(requiredInput)).toBe('Vui lòng điền vào trường này.');

    const rangeMaxInput = document.createElement('input');
    rangeMaxInput.type = 'number';
    rangeMaxInput.max = '4';
    rangeMaxInput.step = 'any';
    rangeMaxInput.value = '4.5';
    expect(getVietnameseValidationMessage(rangeMaxInput)).toBe('Giá trị phải nhỏ hơn hoặc bằng 4.');

    const rangeMinInput = document.createElement('input');
    rangeMinInput.type = 'number';
    rangeMinInput.min = '0';
    rangeMinInput.step = 'any';
    rangeMinInput.value = '-1';
    expect(getVietnameseValidationMessage(rangeMinInput)).toBe('Giá trị phải lớn hơn hoặc bằng 0.');
  });

  it('sets Vietnamese validationMessage on invalid events and clears it on input or pointerdown', () => {
    const detach = attachVietnameseNativeValidation(document);
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = '4';
    input.step = '0.1';
    input.value = '3.38';
    form.appendChild(input);
    document.body.appendChild(form);

    try {
      expect(input.checkValidity()).toBe(false);
      expect(input.validationMessage).toBe(
        'Vui lòng nhập giá trị hợp lệ. Hai giá trị hợp lệ gần nhất là 3.3 và 3.4.',
      );
      expect(input.dataset.viValidation).toBe('1');

      // Simulate user editing the value to a valid GPA step
      input.value = '3.4';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(input.dataset.viValidation).toBeUndefined();
      expect(input.checkValidity()).toBe(true);
      expect(input.validationMessage).toBe('');

      // Simulate stale customError cleared by pointerdown when React updates value programmatically
      input.value = '3.38';
      expect(input.checkValidity()).toBe(false);
      input.value = '3.4';
      document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(input.dataset.viValidation).toBeUndefined();
      expect(input.checkValidity()).toBe(true);
    } finally {
      detach();
      form.remove();
    }
  });
});
