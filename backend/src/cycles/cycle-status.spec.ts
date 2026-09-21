import { canTransition } from './cycle-status';

describe('canTransition', () => {
  it.each([
    ['DRAFT', 'IN_PROGRESS', true],
    ['IN_PROGRESS', 'PUBLISHED', true],
    ['DRAFT', 'PUBLISHED', false],
    ['IN_PROGRESS', 'DRAFT', false],
    ['PUBLISHED', 'IN_PROGRESS', false],
    ['PUBLISHED', 'DRAFT', false],
  ] as const)('allows %s to %s: %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });
});
