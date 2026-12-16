import { canTransition } from '../../../src/cycles/cycle-status';

describe('canTransition', () => {
  it.each([
    ['DRAFT', 'IN_PROGRESS', true],
    ['IN_PROGRESS', 'ENDED', true],
    ['DRAFT', 'ENDED', false],
    ['IN_PROGRESS', 'DRAFT', false],
    ['ENDED', 'IN_PROGRESS', false],
    ['ENDED', 'DRAFT', false],
  ] as const)('allows %s to %s: %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });
});
