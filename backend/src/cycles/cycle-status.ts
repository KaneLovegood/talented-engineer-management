export const CYCLE_STATUSES = ['DRAFT', 'IN_PROGRESS', 'ENDED'] as const;

export type CycleStatus = (typeof CYCLE_STATUSES)[number];

const TRANSITIONS: Readonly<Record<CycleStatus, readonly CycleStatus[]>> = {
  DRAFT: ['IN_PROGRESS'],
  IN_PROGRESS: ['ENDED'],
  ENDED: ['IN_PROGRESS'],
};

export function canTransition(from: CycleStatus, to: CycleStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function cycleTransitionErrorMessage(from: CycleStatus, to: CycleStatus): string {
  return `Không thể chuyển đợt xét tuyển từ trạng thái ${from} sang ${to}.`;
}
