import { canTransition } from './cycle-status';

describe('canTransition', () => {
  it.each([
    ['DRAFT', 'SCHEDULED', true],
    ['DRAFT', 'OPEN', true],
    ['DRAFT', 'CANCELLED', true],
    ['SCHEDULED', 'OPEN', true],
    ['SCHEDULED', 'CANCELLED', true],
    ['OPEN', 'CLOSED', true],
    ['OPEN', 'CANCELLED', true],
    ['CLOSED', 'OPEN', true],
    ['CLOSED', 'UNDER_REVIEW', true],
    ['UNDER_REVIEW', 'OPEN', false],
    ['UNDER_REVIEW', 'RESULT_READY', true],
    ['RESULT_READY', 'PUBLISHED', true],
    ['PUBLISHED', 'OPEN', false],
    ['CANCELLED', 'OPEN', false],
  ] as const)('allows %s to %s: %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });
});
