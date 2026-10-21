import { describe, expect, it } from 'vitest';

import { formatMatrixAxisLabel } from './format-matrix-axis';

describe('formatMatrixAxisLabel', () => {
  it('hiển thị giá trị lựa chọn', () => {
    expect(formatMatrixAxisLabel({ optionValue: 'IELTS' })).toBe('IELTS');
  });

  it('bỏ qua null ở trục điểm và hiển thị mốc dưới', () => {
    expect(
      formatMatrixAxisLabel({
        optionValue: null,
        min: 4.5,
        max: null,
      }),
    ).toBe('≥ 4.5');
  });

  it('hiển thị khoảng khi có đủ hai mốc', () => {
    expect(formatMatrixAxisLabel({ min: 4, max: 6.5 })).toBe('4 – 6.5');
  });

  it('hiển thị mốc trên khi chỉ có max', () => {
    expect(formatMatrixAxisLabel({ max: 100 })).toBe('≤ 100');
  });

  it('không in chuỗi null khi trục chỉ còn null', () => {
    expect(formatMatrixAxisLabel({ optionValue: null, min: null, max: null })).toBe('Khác');
  });
});
