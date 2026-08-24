import { ProgramVersionSchema } from './schemas/program-version.schema';
import { ProgramSchema } from './schemas/program.schema';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));

describe('Program identity schemas', () => {
  it('stores Program and ProgramVersion identities as strings', () => {
    expect(ProgramSchema.path('_id').instance).toBe('String');
    expect(ProgramSchema.path('currentVersionId').instance).toBe('String');
    expect(ProgramVersionSchema.path('_id').instance).toBe('String');
    expect(ProgramVersionSchema.path('programId').instance).toBe('String');
  });

  it('declares one Program per Major and Entry Cohort Code', () => {
    expect(ProgramSchema.indexes()).toContainEqual([
      { majorCode: 1, entryCohortCode: 1 },
      { name: 'programs_major_cohort_unique', unique: true },
    ]);
  });
});
