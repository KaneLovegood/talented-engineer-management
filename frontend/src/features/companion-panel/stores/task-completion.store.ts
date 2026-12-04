'use client';

import { create } from 'zustand';

import type { CompanionTask } from '@/features/companion-panel/types/companion.types';

interface TaskCompletionStoreState {
  iconPulseAt: number;
  /** Completed workflow tasks queued to replay check + hop + strikethrough when user views TasksPanel. */
  pendingReplayTasks: Record<string, CompanionTask>;
  clearReplayedTasks: (taskIds: string[]) => void;
  recordCompletedTask: (completedTask: CompanionTask) => void;
  reset: () => void;
}

export const useTaskCompletionStore = create<TaskCompletionStoreState>((set) => ({
  iconPulseAt: 0,
  pendingReplayTasks: {},

  recordCompletedTask: (completedTask) => {
    set((state) => ({
      iconPulseAt: Date.now(),
      pendingReplayTasks: {
        ...state.pendingReplayTasks,
        [completedTask.id]: completedTask,
      },
    }));
  },

  clearReplayedTasks: (taskIds) => {
    if (taskIds.length === 0) {
      return;
    }
    set((state) => {
      let changed = false;
      const next = { ...state.pendingReplayTasks };
      for (const id of taskIds) {
        if (id in next) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? { pendingReplayTasks: next } : state;
    });
  },

  reset: () => {
    set({
      iconPulseAt: 0,
      pendingReplayTasks: {},
    });
  },
}));
