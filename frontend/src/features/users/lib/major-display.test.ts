import { describe, expect, it } from 'vitest';

import { getMajorDisplayName } from './major-display';

describe('getMajorDisplayName', () => {
  it('returns empty string when input is null, undefined, or empty', () => {
    expect(getMajorDisplayName(null)).toBe('');
    expect(getMajorDisplayName(undefined)).toBe('');
    expect(getMajorDisplayName('')).toBe('');
    expect(getMajorDisplayName('   ')).toBe('');
  });

  it('maps known major code SE to Kỹ thuật Phần mềm', () => {
    expect(getMajorDisplayName('SE')).toBe('Kỹ thuật Phần mềm');
    expect(getMajorDisplayName('se')).toBe('Kỹ thuật Phần mềm');
  });

  it('uses API majors list when available', () => {
    const majors = [
      { code: 'SE', name: 'Kỹ thuật phần mềm chuẩn' },
      { code: 'CUSTOM', name: 'Ngành Tùy biến' },
    ];
    expect(getMajorDisplayName('SE', majors)).toBe('Kỹ thuật phần mềm chuẩn');
    expect(getMajorDisplayName('CUSTOM', majors)).toBe('Ngành Tùy biến');
  });

  it('falls back to code if not in map or majors', () => {
    expect(getMajorDisplayName('XYZ')).toBe('XYZ');
  });
});
