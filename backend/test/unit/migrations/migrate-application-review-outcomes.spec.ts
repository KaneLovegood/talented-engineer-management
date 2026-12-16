import { legacyOutcome } from '../../../src/migrations/migrate-application-review-outcomes';

describe('legacy application outcome conversion', () => {
  it.each(['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'])(
    'moves %s into the outcome field',
    (status) => expect(legacyOutcome(status, null)).toBe(status),
  );

  it('leaves review decisions unchanged', () => {
    expect(legacyOutcome('APPROVED', null)).toBeNull();
    expect(legacyOutcome('REJECTED', null)).toBeNull();
  });

  it('reports conflicting persisted values', () => {
    expect(() => legacyOutcome('CONTINUED', 'COMPLETED')).toThrow('Conflicting outcome');
  });
});
