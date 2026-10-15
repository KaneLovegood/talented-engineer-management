import { describe, expect, it } from 'vitest';

import { getApplicationFormPageGuides } from './application-form-page-guides';

describe('getApplicationFormPageGuides', () => {
  it('places the first cut at the A4 printable bottom margin', () => {
    expect(getApplicationFormPageGuides(793.7, 1122.5)).toEqual([1054.5]);
  });

  it('repeats the printable content height for a longer form', () => {
    expect(getApplicationFormPageGuides(793.7, 2300)).toEqual([1054.5, 2040.9]);
  });

  it('returns no guide when the paper width is unavailable', () => {
    expect(getApplicationFormPageGuides(0, 1122.5)).toEqual([]);
  });
});
