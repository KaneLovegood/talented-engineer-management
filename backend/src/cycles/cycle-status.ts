export const CYCLE_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'OPEN',
  'CLOSED',
  'UNDER_REVIEW',
  'RESULT_READY',
  'PUBLISHED',
  'CANCELLED',
] as const;

export type CycleStatus = (typeof CYCLE_STATUSES)[number];

const TRANSITIONS: Readonly<Record<CycleStatus, readonly CycleStatus[]>> = {
  DRAFT: ['SCHEDULED', 'OPEN', 'CANCELLED'],
  SCHEDULED: ['OPEN', 'CANCELLED'],
  OPEN: ['CLOSED', 'CANCELLED'],
  CLOSED: ['OPEN', 'UNDER_REVIEW'],
  UNDER_REVIEW: ['RESULT_READY'],
  RESULT_READY: ['PUBLISHED'],
  PUBLISHED: [],
  CANCELLED: [],
};

export function canTransition(from: CycleStatus, to: CycleStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function cycleTransitionErrorMessage(from: CycleStatus, to: CycleStatus): string {
  return `Không thể chuyển đợt xét tuyển từ trạng thái ${from} sang ${to}.`;
}
