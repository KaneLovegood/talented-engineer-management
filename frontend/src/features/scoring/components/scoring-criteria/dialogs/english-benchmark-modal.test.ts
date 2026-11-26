import { describe, expect, it } from 'vitest';

import { ENGLISH_BENCHMARK_DATA } from './english-benchmark-modal';

describe('ENGLISH_BENCHMARK_DATA', () => {
  it('chứa đủ 6 bậc CEFR từ A1 đến C2 theo chuẩn quy đổi', () => {
    const cefrLevels = ENGLISH_BENCHMARK_DATA.map((row) => row.cefr);
    expect(cefrLevels).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
  });

  it('ánh xạ chính xác các mốc IELTS theo từng bậc', () => {
    const b2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'B2');
    const c1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C1');
    const c2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C2');

    expect(b2?.ielts).toBe('~5.5 – 6.5');
    expect(c1?.ielts).toBe('~7.0 – 8.0');
    expect(c2?.ielts).toBe('~8.5 – 9.0');
  });

  it('ánh xạ chính xác mốc TOEIC theo từng bậc', () => {
    const a1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'A1');
    const b1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'B1');
    const b2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'B2');
    const c1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C1');
    const c2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C2');

    expect(a1?.toeic).toBe('~120 – 220');
    expect(b1?.toeic).toBe('~550 – 780');
    expect(b2?.toeic).toBe('~785 – 940');
    expect(c1?.toeic).toBe('~945 – 990');
    expect(c2?.toeic).toBe('—');
  });

  it('ánh xạ chính xác mốc TOEFL iBT theo từng bậc', () => {
    const a1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'A1');
    const b2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'B2');
    const c1 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C1');
    const c2 = ENGLISH_BENCHMARK_DATA.find((r) => r.cefr === 'C2');

    expect(a1?.toeflIbt).toBe('~0 – 30');
    expect(b2?.toeflIbt).toBe('~72 – 94');
    expect(c1?.toeflIbt).toBe('~95 – 120');
    expect(c2?.toeflIbt).toBe('—');
  });

  it('ánh xạ chuẩn 6 bậc VSTEP', () => {
    const vstepList = ENGLISH_BENCHMARK_DATA.map((r) => r.vstep);
    expect(vstepList).toEqual(['Bậc 1', 'Bậc 2', 'Bậc 3', 'Bậc 4', 'Bậc 5', 'Bậc 6']);
  });

  it('đánh dấu đúng các bậc khuyến nghị cho KSTN (B2, C1, C2)', () => {
    const recommended = ENGLISH_BENCHMARK_DATA.filter((r) => r.isRecommendedKstn).map(
      (r) => r.cefr,
    );
    expect(recommended).toEqual(['B2', 'C1', 'C2']);
  });

  it('cung cấp mức điểm và nhãn gợi ý KSTN tương ứng cho B2, C1, C2', () => {
    const byCefr = new Map(ENGLISH_BENCHMARK_DATA.map((row) => [row.cefr, row]));

    expect(byCefr.get('A1')?.kstnSuggestedScore).toBeUndefined();
    expect(byCefr.get('A2')?.kstnSuggestedScore).toBeUndefined();
    expect(byCefr.get('B1')?.kstnSuggestedScore).toBeUndefined();

    expect(byCefr.get('B2')).toMatchObject({
      kstnSuggestedScore: '1.0 điểm',
      kstnBadgeLabel: 'Đầu vào tối thiểu',
      kstnTone: 'entry',
    });
    expect(byCefr.get('C1')).toMatchObject({
      kstnSuggestedScore: '1.5 điểm',
      kstnBadgeLabel: 'Khuyến nghị',
      kstnTone: 'recommended',
    });
    expect(byCefr.get('C2')).toMatchObject({
      kstnSuggestedScore: '2.0 điểm',
      kstnBadgeLabel: 'Tối đa',
      kstnTone: 'max',
    });
  });
});
