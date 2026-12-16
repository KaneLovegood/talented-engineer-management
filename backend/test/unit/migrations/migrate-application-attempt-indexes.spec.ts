import {
  type AttemptIndex,
  findLegacyUniqueIndexName,
  isCurrentIndexApplied,
  planAttemptBackfill,
} from '../../../src/migrations/migrate-application-attempt-indexes';

describe('Application attempt index migration preflight', () => {
  const row = {
    _id: 'app-1',
    evaluationCycleId: 'cycle-1',
    studentId: 'student-1',
  };

  it('numbers every legacy application as attempt 1', () => {
    const plan = planAttemptBackfill([
      row,
      { ...row, _id: 'app-2', evaluationCycleId: 'cycle-2' },
      { ...row, _id: 'app-3', studentId: 'student-2' },
    ]);
    expect(plan).toMatchObject({ duplicateAttempts: [], missingAttemptNumber: 3, total: 3 });
  });

  it('reports nothing missing once the backfill already ran', () => {
    const plan = planAttemptBackfill([
      { ...row, attemptNumber: 1 },
      { ...row, _id: 'app-2', attemptNumber: 1 },
      { ...row, _id: 'app-3', attemptNumber: 2 },
    ]);
    expect(plan.missingAttemptNumber).toBe(0);
    expect(plan.duplicateAttempts).toEqual([
      { attemptNumber: 1, evaluationCycleId: 'cycle-1', rows: 2, studentId: 'student-1' },
    ]);
  });

  it('accepts two attempts of the same cycle because the attempt number differs', () => {
    const plan = planAttemptBackfill([
      { ...row, attemptNumber: 1 },
      { ...row, _id: 'app-2', attemptNumber: 2 },
    ]);
    expect(plan.duplicateAttempts).toEqual([]);
  });

  it('rejects two legacy rows of one cycle that would both become attempt 1', () => {
    const plan = planAttemptBackfill([row, { ...row, _id: 'app-2' }]);
    expect(plan.duplicateAttempts).toEqual([
      { attemptNumber: 1, evaluationCycleId: 'cycle-1', rows: 2, studentId: 'student-1' },
    ]);
    expect(plan.missingAttemptNumber).toBe(2);
  });

  it('drops the legacy unique index by its verified name', () => {
    const indexes: AttemptIndex[] = [
      {
        key: { evaluationCycleId: 1, studentId: 1 },
        name: 'evaluationCycleId_1_studentId_1',
        unique: true,
      },
      { key: { studentId: 1 }, name: 'studentId_1' },
    ];
    expect(findLegacyUniqueIndexName(indexes)).toBe('evaluationCycleId_1_studentId_1');
  });

  it('keeps a non-unique two-field index and finds nothing after the swap', () => {
    expect(
      findLegacyUniqueIndexName([{ key: { evaluationCycleId: 1, studentId: 1 }, name: 'plain' }]),
    ).toBeNull();
    expect(
      findLegacyUniqueIndexName([
        {
          key: { attemptNumber: -1, evaluationCycleId: 1, studentId: 1 },
          name: 'evaluationCycleId_1_studentId_1_attemptNumber_-1',
          unique: true,
        },
      ]),
    ).toBeNull();
  });

  it('verifies the new index by name, direction and uniqueness', () => {
    expect(
      isCurrentIndexApplied([
        {
          key: { attemptNumber: -1, evaluationCycleId: 1, studentId: 1 },
          name: 'evaluationCycleId_1_studentId_1_attemptNumber_-1',
          unique: true,
        },
      ]),
    ).toBe(true);
    expect(
      isCurrentIndexApplied([
        {
          key: { attemptNumber: 1, evaluationCycleId: 1, studentId: 1 },
          name: 'evaluationCycleId_1_studentId_1_attemptNumber_-1',
          unique: true,
        },
      ]),
    ).toBe(false);
    expect(
      isCurrentIndexApplied([
        {
          key: { attemptNumber: -1, evaluationCycleId: 1, studentId: 1 },
          name: 'evaluationCycleId_1_studentId_1_attemptNumber_-1',
        },
      ]),
    ).toBe(false);
    expect(isCurrentIndexApplied([])).toBe(false);
  });
});
