export interface MatrixAxisLike {
  min?: number | null;
  max?: number | null;
  optionValue?: string | null;
}

const toNumber = (value: number | null | undefined): number | undefined => {
  if (value === undefined || value === null || String(value).trim() === '') {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Hiển thị một trục của bảng tra 2 điều kiện.
 *
 * Dữ liệu cũ có thể lưu `null` cho các trường không dùng tới (ví dụ `max: null`
 * khi điều kiện chỉ có mốc dưới), nên phải coi `null` giống `undefined` thay vì
 * in thẳng ra chuỗi "null".
 */
export function formatMatrixAxisLabel(axis: MatrixAxisLike): string {
  const option = axis.optionValue ? String(axis.optionValue).trim() : '';
  if (option) {
    return option;
  }

  const min = toNumber(axis.min);
  const max = toNumber(axis.max);

  if (min !== undefined && max !== undefined) {
    return `${min} – ${max}`;
  }
  if (min !== undefined) {
    return `≥ ${min}`;
  }
  if (max !== undefined) {
    return `≤ ${max}`;
  }
  return 'Khác';
}
