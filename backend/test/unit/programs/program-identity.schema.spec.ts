import { ProgramSchema } from '../../../src/programs/schemas/program.schema';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));

describe('Program identity schemas', () => {
  it('stores Program identities as strings', () => {
    expect(ProgramSchema.path('_id').instance).toBe('String');
    expect(ProgramSchema.path('_id').options.default()).toBe('generated-uuid-v7');
  });

  it('allows the service to persist a changed draft cohort and derived year', () => {
    expect(ProgramSchema.path('entryCohortCode').options.immutable).toBeUndefined();
    expect(ProgramSchema.path('entryYear').options.immutable).toBeUndefined();
  });

  it('declares one Program per Major and Entry Cohort Code', () => {
    expect(ProgramSchema.indexes()).toContainEqual([
      { majorCode: 1, entryCohortCode: 1 },
      { name: 'programs_major_cohort_unique', unique: true },
    ]);
  });
});
