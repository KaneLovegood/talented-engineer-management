import { ProgramSchema } from './schemas/program.schema';
import { ProgramVersionSchema } from './schemas/program-version.schema';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));

describe('Program identity schemas', () => {
  it('stores Program and ProgramVersion identities as strings', () => {
    expect(ProgramSchema.path('_id').instance).toBe('String');
    expect(ProgramSchema.path('_id').options.default()).toBe('generated-uuid-v7');
    expect(ProgramSchema.path('currentVersionId').instance).toBe('String');
    expect(ProgramVersionSchema.path('_id').instance).toBe('String');
    expect(ProgramVersionSchema.path('_id').options.default()).toBe('generated-uuid-v7');
    expect(ProgramVersionSchema.path('programId').instance).toBe('String');
  });

  it('keeps the derived cohort identity immutable', () => {
    expect(ProgramSchema.path('entryCohortCode').options.immutable).toBe(true);
    expect(ProgramSchema.path('entryYear').options.immutable).toBe(true);
  });

  it('declares one Program per Major and Entry Cohort Code', () => {
    expect(ProgramSchema.indexes()).toContainEqual([
      { majorCode: 1, entryCohortCode: 1 },
      { name: 'programs_major_cohort_unique', unique: true },
    ]);
  });
});
