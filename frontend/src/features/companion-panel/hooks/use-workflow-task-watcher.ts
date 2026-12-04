'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import { useCompanionTasks } from '@/features/companion-panel/hooks/use-companion-tasks';
import { useTaskCompletionStore } from '@/features/companion-panel/stores/task-completion.store';
import type { CompanionTask } from '@/features/companion-panel/types/companion.types';
import { useAuthSessionStore } from '@/stores/auth.store';

const MUTATION_REFRESH_DEBOUNCE_MS = 280;

function isActionableWorkflowTask(task: CompanionTask): boolean {
  return (
    task.source === 'WORKFLOW' && task.stageState === 'ACTIVE' && Boolean(task.requiresMyAction)
  );
}

/**
 * Watches workflow tasks globally from CompanionPanel:
 * 1. Automatically refreshes tasks after any domain mutation succeeds anywhere in the app.
 * 2. Detects ACTIVE -> COMPLETED workflow task transitions so the rail badge counts down
 *    smoothly and TasksPanel replays an in-place check + hop + strikethrough when viewed.
 * 3. Returns live actionable task count for the Tasks rail icon badge.
 */
export function useWorkflowTaskWatcher(enabled: boolean) {
  const queryClient = useQueryClient();
  const userId = useAuthSessionStore((state) => state.user?.id ?? null);
  const { rawTasks, isLoading } = useCompanionTasks(enabled);
  const recordCompletedTask = useTaskCompletionStore((state) => state.recordCompletedTask);
  const resetCompletions = useTaskCompletionStore((state) => state.reset);

  const hydratedUserRef = useRef<string | null>(null);
  const prevActiveWorkflowRef = useRef<Map<string, CompanionTask>>(new Map());

  // Reset watcher snapshot cleanly on user switch / logout
  useEffect(() => {
    if (hydratedUserRef.current && hydratedUserRef.current !== userId) {
      hydratedUserRef.current = null;
      prevActiveWorkflowRef.current = new Map();
      resetCompletions();
    }
  }, [resetCompletions, userId]);

  // Refetch tasks automatically after any non-companion domain mutation succeeds
  useEffect(() => {
    if (!enabled || !userId) {
      return;
    }

    let debounceTimer: number | null = null;
    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== 'updated') {
        return;
      }
      if (event.mutation.state.status !== 'success') {
        return;
      }
      const mutationKey = event.mutation.options.mutationKey;
      if (Array.isArray(mutationKey) && mutationKey[0] === 'companion') {
        return;
      }

      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'tasks'] });
      }, MUTATION_REFRESH_DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
    };
  }, [enabled, queryClient, userId]);

  // Diff workflow task states to detect newly completed stages
  useEffect(() => {
    if (!enabled || !userId || isLoading) {
      return;
    }

    const currentById = new Map<string, CompanionTask>();
    const currentActiveWorkflow = new Map<string, CompanionTask>();
    for (const task of rawTasks) {
      currentById.set(task.id, task);
      if (isActionableWorkflowTask(task)) {
        currentActiveWorkflow.set(task.id, task);
      }
    }

    // First hydration for this user: capture baseline without triggering replay
    if (hydratedUserRef.current !== userId) {
      hydratedUserRef.current = userId;
      prevActiveWorkflowRef.current = currentActiveWorkflow;
      return;
    }

    const prevActive = prevActiveWorkflowRef.current;
    for (const [taskId, prevTask] of prevActive.entries()) {
      const nextTask = currentById.get(taskId);
      const becameCompleted =
        Boolean(nextTask?.isCompleted) ||
        (prevTask.stage === 'REVIEW_APPLICATIONS' &&
          nextTask?.stageState !== 'ACTIVE' &&
          (nextTask?.pendingCount ?? 0) === 0) ||
        (!nextTask && prevTask.stage === 'RECTOR_APPROVAL') ||
        (!nextTask && prevTask.stage === 'ACADEMIC_AFFAIRS_REVIEW');

      if (!becameCompleted) {
        continue;
      }

      const completedSnapshot: CompanionTask = nextTask
        ? { ...nextTask, isCompleted: true }
        : {
            ...prevTask,
            completedAt: new Date().toISOString(),
            isCompleted: true,
            stageState: 'COMPLETED',
          };

      recordCompletedTask(completedSnapshot);
    }

    prevActiveWorkflowRef.current = currentActiveWorkflow;
  }, [enabled, isLoading, rawTasks, recordCompletedTask, userId]);

  const actionableTasksCount = useMemo(() => {
    let count = 0;
    for (const task of rawTasks) {
      if (task.source === 'WORKFLOW') {
        if (isActionableWorkflowTask(task)) {
          count += 1;
        }
      } else if (!task.isCompleted) {
        count += 1;
      }
    }
    return count;
  }, [rawTasks]);

  return { actionableTasksCount };
}
