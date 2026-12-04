'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  createTask,
  deleteTask,
  fetchTasks,
  updateTask,
} from '@/features/companion-panel/api/companion.api';
import { sortTasks } from '@/features/companion-panel/lib/task-order';
import type {
  CompanionTask,
  CreateTaskInput,
  UpdateTaskInput,
} from '@/features/companion-panel/types/companion.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useCompanionTasks(enabled: boolean) {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const userId = user?.id;

  const queryKey = ['companion', userId, 'tasks'];

  const {
    data: rawTasks = [],
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey,
    queryFn: fetchTasks,
    enabled: Boolean(userId && enabled),
    staleTime: 30_000,
  });

  const tasks = useMemo(() => sortTasks(rawTasks), [rawTasks]);

  const createMutation = useMutation({
    mutationKey: ['companion', 'tasks', 'create'],
    mutationFn: (input: CreateTaskInput) => createTask(input),
    onSuccess: (newTask) => {
      queryClient.setQueryData<CompanionTask[]>(queryKey, (prev = []) => [...prev, newTask]);
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
      notification.success('Đã thêm nhiệm vụ');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể thêm nhiệm vụ' }));
    },
  });

  const updateMutation = useMutation({
    mutationKey: ['companion', 'tasks', 'update'],
    mutationFn: ({ id, input }: { id: string; input: UpdateTaskInput }) => updateTask(id, input),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey });
      const previousTasks = queryClient.getQueryData<CompanionTask[]>(queryKey);

      if (previousTasks) {
        queryClient.setQueryData<CompanionTask[]>(queryKey, (old = []) =>
          old.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...input,
                  completedAt:
                    input.isCompleted === true
                      ? new Date().toISOString()
                      : input.isCompleted === false
                        ? null
                        : t.completedAt,
                }
              : t,
          ),
        );
      }

      return { previousTasks };
    },
    onError: (err, _vars, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(queryKey, context.previousTasks);
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể cập nhật nhiệm vụ' }));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
    },
  });

  const deleteMutation = useMutation({
    mutationKey: ['companion', 'tasks', 'delete'],
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<CompanionTask[]>(queryKey, (prev = []) =>
        prev.filter((t) => t.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
      notification.success('Đã xóa nhiệm vụ');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xóa nhiệm vụ' }));
    },
  });

  const toggleTask = (task: CompanionTask) => {
    return updateMutation.mutateAsync({
      id: task.id,
      input: { isCompleted: !task.isCompleted },
    });
  };

  return {
    tasks,
    rawTasks,
    isLoading,
    isFetching,
    error,
    createTask: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateTask: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    toggleTask,
    deleteTask: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
