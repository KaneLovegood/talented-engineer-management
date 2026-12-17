'use client';

const VI_VALIDATION_FLAG = 'viValidation';
const DATE_TIME_TYPES = new Set(['date', 'datetime-local', 'month', 'week', 'time']);

export type ValidatableControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isValidatableControl(target: EventTarget | null): target is ValidatableControl {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

function getDecimalPlaces(raw: string): number {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) {
    return 0;
  }
  const [coeff, expPart] = normalized.split('e');
  const dotIdx = coeff.indexOf('.');
  const fracDigits = dotIdx === -1 ? 0 : coeff.length - dotIdx - 1;
  const exp = expPart ? Number.parseInt(expPart, 10) : 0;
  return Math.max(0, fracDigits - (Number.isNaN(exp) ? 0 : exp));
}

function formatScaledNumber(value: number, decimals: number): string {
  const fixed = Number(value.toFixed(decimals));
  return Object.is(fixed, -0) ? '0' : String(fixed);
}

/**
 * Computes the two nearest valid numbers around an input value that failed HTML5 step validation.
 */
export function computeNearestStepValues(
  control: HTMLInputElement,
): { low: string | null; high: string | null } | null {
  const valueStr = control.value.trim();
  const stepAttr = control.step.trim();
  if (!valueStr || stepAttr.toLowerCase() === 'any') {
    return null;
  }

  const value = Number(valueStr);
  const step = stepAttr ? Number(stepAttr) : 1;
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) {
    return null;
  }

  const min =
    control.min !== '' && Number.isFinite(Number(control.min)) ? Number(control.min) : null;
  const max =
    control.max !== '' && Number.isFinite(Number(control.max)) ? Number(control.max) : null;
  const defaultNum =
    control.defaultValue !== '' && Number.isFinite(Number(control.defaultValue))
      ? Number(control.defaultValue)
      : null;
  const base = min ?? defaultNum ?? 0;

  const decimals = Math.min(
    10,
    Math.max(getDecimalPlaces(String(base)), getDecimalPlaces(stepAttr || '1')),
  );
  const scale = 10 ** decimals;
  const scaledBase = Math.round(base * scale);
  const scaledStep = Math.round(step * scale);
  if (scaledStep <= 0) {
    return null;
  }

  const stepIndex = Math.floor((value * scale - scaledBase) / scaledStep + 1e-9);
  const low = (scaledBase + stepIndex * scaledStep) / scale;
  const high = (scaledBase + (stepIndex + 1) * scaledStep) / scale;

  const eps = 1e-12;
  const lowValid = (min === null || low >= min - eps) && (max === null || low <= max + eps);
  const highValid = (min === null || high >= min - eps) && (max === null || high <= max + eps);

  if (!lowValid && !highValid) {
    return null;
  }

  return {
    low: lowValid ? formatScaledNumber(low, decimals) : null,
    high: highValid ? formatScaledNumber(high, decimals) : null,
  };
}

function getValueMissingMessage(control: ValidatableControl): string {
  if (control instanceof HTMLSelectElement) {
    return 'Vui lòng chọn một giá trị trong danh sách.';
  }
  if (control instanceof HTMLInputElement) {
    if (control.type === 'checkbox') {
      return 'Vui lòng đánh dấu chọn ô này nếu bạn muốn tiếp tục.';
    }
    if (control.type === 'radio') {
      return 'Vui lòng chọn một trong các tùy chọn này.';
    }
    if (control.type === 'file') {
      return 'Vui lòng chọn một tệp.';
    }
  }
  return 'Vui lòng điền vào trường này.';
}

function getTypeMismatchMessage(type: string): string {
  switch (type) {
    case 'email':
      return 'Vui lòng nhập địa chỉ email hợp lệ.';
    case 'url':
      return 'Vui lòng nhập đường dẫn URL hợp lệ (ví dụ: https://...).';
    case 'tel':
      return 'Vui lòng nhập số điện thoại hợp lệ.';
    default:
      return 'Vui lòng nhập đúng định dạng yêu cầu.';
  }
}

function getStepMismatchMessage(control: ValidatableControl): string {
  if (
    control instanceof HTMLInputElement &&
    (control.type === 'number' || control.type === 'range')
  ) {
    const nearest = computeNearestStepValues(control);
    if (nearest?.low && nearest.high) {
      return `Vui lòng nhập giá trị hợp lệ. Hai giá trị hợp lệ gần nhất là ${nearest.low} và ${nearest.high}.`;
    }
    const single = nearest?.low ?? nearest?.high;
    if (single) {
      return `Vui lòng nhập giá trị hợp lệ. Giá trị hợp lệ gần nhất là ${single}.`;
    }
  }
  return 'Vui lòng nhập giá trị hợp lệ theo bước nhảy quy định.';
}

/**
 * Maps HTML5 ValidityState constraint failures to natural Vietnamese messages.
 * Returns null if no standard browser constraint failed (preserving any explicit customError).
 */
export function getVietnameseValidationMessage(control: ValidatableControl): string | null {
  const v = control.validity;
  if (v.valueMissing) {
    return getValueMissingMessage(control);
  }
  if (v.badInput) {
    return control instanceof HTMLInputElement &&
      (control.type === 'number' || control.type === 'range')
      ? 'Vui lòng nhập một số hợp lệ.'
      : 'Giá trị nhập vào không hợp lệ.';
  }
  if (v.typeMismatch) {
    return getTypeMismatchMessage(control instanceof HTMLInputElement ? control.type : '');
  }
  if (v.tooShort && !(control instanceof HTMLSelectElement) && control.minLength > 0) {
    return `Vui lòng nhập ít nhất ${control.minLength} ký tự (hiện tại đang có ${control.value.length} ký tự).`;
  }
  if (v.tooLong && !(control instanceof HTMLSelectElement) && control.maxLength >= 0) {
    return `Vui lòng nhập tối đa ${control.maxLength} ký tự (hiện tại đang có ${control.value.length} ký tự).`;
  }
  if (v.rangeUnderflow && control instanceof HTMLInputElement) {
    return DATE_TIME_TYPES.has(control.type)
      ? `Thời gian phải từ ${control.min} trở về sau.`
      : `Giá trị phải lớn hơn hoặc bằng ${control.min}.`;
  }
  if (v.rangeOverflow && control instanceof HTMLInputElement) {
    return DATE_TIME_TYPES.has(control.type)
      ? `Thời gian không được muộn hơn ${control.max}.`
      : `Giá trị phải nhỏ hơn hoặc bằng ${control.max}.`;
  }
  if (v.stepMismatch) {
    return getStepMismatchMessage(control);
  }
  if (v.patternMismatch) {
    const hint = control.title.trim();
    return hint
      ? `Vui lòng nhập đúng định dạng yêu cầu (${hint}).`
      : 'Vui lòng nhập đúng định dạng yêu cầu.';
  }
  return null;
}

function clearControlCustomValidity(control: ValidatableControl) {
  if (control.dataset[VI_VALIDATION_FLAG] === '1') {
    control.setCustomValidity('');
    delete control.dataset[VI_VALIDATION_FLAG];
  }
}

function clearMarkedControls(root: Document | HTMLFormElement) {
  const marked = root.querySelectorAll<HTMLElement>('[data-vi-validation="1"]');
  marked.forEach((el) => {
    if (isValidatableControl(el)) {
      clearControlCustomValidity(el);
    }
  });
}

/**
 * Installs capture-phase DOM listeners to localize all HTML5 constraint validation bubbles into Vietnamese.
 */
export function attachVietnameseNativeValidation(doc: Document = document): () => void {
  const handleInvalid = (event: Event) => {
    if (!isValidatableControl(event.target)) {
      return;
    }
    const message = getVietnameseValidationMessage(event.target);
    if (message) {
      event.target.setCustomValidity(message);
      event.target.dataset[VI_VALIDATION_FLAG] = '1';
    }
  };

  const handleValueUpdate = (event: Event) => {
    if (!isValidatableControl(event.target)) {
      return;
    }
    clearControlCustomValidity(event.target);

    if (
      event.target instanceof HTMLInputElement &&
      event.target.type === 'radio' &&
      event.target.name
    ) {
      const scope = event.target.form ?? doc;
      const radios = scope.querySelectorAll<HTMLInputElement>(
        `input[type="radio"][name="${CSS.escape(event.target.name)}"]`,
      );
      radios.forEach((radio) => clearControlCustomValidity(radio));
    }
  };

  const handleReset = (event: Event) => {
    if (event.target instanceof HTMLFormElement) {
      clearMarkedControls(event.target);
    }
  };

  const clearBeforeInteractiveSubmit = () => {
    // Clear previous localized customError before browser runs constraint validation on submit,
    // preventing stale blocks when React updates controlled input values programmatically.
    clearMarkedControls(doc);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      clearBeforeInteractiveSubmit();
    }
  };

  doc.addEventListener('invalid', handleInvalid, true);
  doc.addEventListener('input', handleValueUpdate, true);
  doc.addEventListener('change', handleValueUpdate, true);
  doc.addEventListener('reset', handleReset, true);
  doc.addEventListener('pointerdown', clearBeforeInteractiveSubmit, true);
  doc.addEventListener('keydown', handleKeyDown, true);

  return () => {
    doc.removeEventListener('invalid', handleInvalid, true);
    doc.removeEventListener('input', handleValueUpdate, true);
    doc.removeEventListener('change', handleValueUpdate, true);
    doc.removeEventListener('reset', handleReset, true);
    doc.removeEventListener('pointerdown', clearBeforeInteractiveSubmit, true);
    doc.removeEventListener('keydown', handleKeyDown, true);
    clearMarkedControls(doc);
  };
}
