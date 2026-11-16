import { describe, expect, it } from 'vitest';

import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

import { sortTasks } from './task-order';

describe('sortTasks', () => {
  it('puts incomplete tasks first, then by dueDate with null-last, then createdAt', () => {
    const tasks: CompanionTask[] = [
      {
        id: 'done-early',
        title: 'Done early',
        dueDate: '2026-11-10T00:00:00.000Z',
        isCompleted: true,
        completedAt: '2026-11-09T00:00:00.000Z',
        createdAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'open-no-due-old',
        title: 'Open no due old',
        dueDate: null,
        isCompleted: false,
        completedAt: null,
        createdAt: '2026-11-02T00:00:00.000Z',
      },
      {
        id: 'open-due-late',
        title: 'Open due late',
        dueDate: '2026-11-20T00:00:00.000Z',
        isCompleted: false,
        completedAt: null,
        createdAt: '2026-11-05T00:00:00.000Z',
      },
      {
        id: 'open-due-soon',
        title: 'Open due soon',
        dueDate: '2026-11-18T00:00:00.000Z',
        isCompleted: false,
        completedAt: null,
        createdAt: '2026-11-04T00:00:00.000Z',
      },
      {
        id: 'open-no-due-new',
        title: 'Open no due new',
        dueDate: null,
        isCompleted: false,
        completedAt: null,
        createdAt: '2026-11-03T00:00:00.000Z',
      },
    ];

    const sorted = sortTasks(tasks);

    expect(sorted.map((t) => t.id)).toEqual([
      'open-due-soon',
      'open-due-late',
      'open-no-due-old',
      'open-no-due-new',
      'done-early',
    ]);
  });

  it('does not mutate original array', () => {
    const tasks: readonly CompanionTask[] = Object.freeze([
      {
        id: 't2',
        title: 'Task 2',
        dueDate: null,
        isCompleted: true,
        completedAt: null,
        createdAt: '2026-11-02T00:00:00.000Z',
      },
      {
        id: 't1',
        title: 'Task 1',
        dueDate: null,
        isCompleted: false,
        completedAt: null,
        createdAt: '2026-11-01T00:00:00.000Z',
      },
    ]);

    expect(() => sortTasks(tasks)).not.toThrow();
  });
});
