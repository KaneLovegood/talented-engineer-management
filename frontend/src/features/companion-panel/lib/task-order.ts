import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

export function sortTasks(tasks: readonly CompanionTask[]): CompanionTask[] {
  return [...tasks].sort((a, b) => {
    // 1. Incomplete tasks first
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }

    // 2. Tasks with dueDate come before tasks without dueDate (null-last)
    if (a.dueDate !== null && b.dueDate === null) {
      return -1;
    }
    if (a.dueDate === null && b.dueDate !== null) {
      return 1;
    }

    // 3. Both have dueDate -> compare earliest dueDate first
    if (a.dueDate !== null && b.dueDate !== null) {
      const timeDiff = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
    }

    // 4. Tie-breaker: createdAt ascending
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
