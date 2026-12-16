import { parseEntryCohortCode } from '../../../src/programs/program-cohort';

describe('parseEntryCohortCode', () => {
  it('normalizes K18 and derives entry year 2022', () => {
    expect(parseEntryCohortCode(' k18 ')).toEqual({
      entryCohortCode: 'K18',
      entryYear: 2022,
    });
  });

  it.each(['2022', 'K0', `K${'9'.repeat(20)}`])('rejects invalid Entry Cohort Code %s', (value) => {
    expect(() => parseEntryCohortCode(value)).toThrow('ENTRY_COHORT_CODE_INVALID');
  });
});
