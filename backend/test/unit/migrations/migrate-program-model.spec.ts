import { scoringCohort } from '../../../src/migrations/migrate-program-model';

describe('Program model migration preflight', () => {
  const row = { _id: 'set-1', name: 'Admission', ownerMajorHeadId: 'head' };
  it('renames a cohort and leaves an already migrated cohort intact', () => {
    expect(scoringCohort({ ...row, programId: 'K18' })).toBe('K18');
    expect(scoringCohort({ ...row, entryCohortCode: 'K19' })).toBe('K19');
    expect(
      scoringCohort({
        ...row,
        isSystemTemplate: true,
        templateKind: 'ADMISSION',
        programId: 'SYSTEM_ADMISSION',
      }),
    ).toBeNull();
  });
  it.each([
    { programId: '01991f90-5f6b-7000-8000-000000000001' },
    { programId: 'K18', entryCohortCode: 'K19' },
    { isSystemTemplate: true, templateKind: 'ADMISSION', programId: 'K18' },
    { isSystemTemplate: true, templateKind: null },
  ])('rejects unexpected legacy data before mutation: %j', (fields) => {
    expect(() => scoringCohort({ ...row, ...fields })).toThrow();
  });
});
