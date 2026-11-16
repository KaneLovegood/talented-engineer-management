'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createNote,
  deleteNote,
  fetchNotes,
  updateNote,
} from '@/features/companion-panel/api/companion.api';
import type {
  CompanionNote,
  CreateNoteInput,
  UpdateNoteInput,
} from '@/features/companion-panel/types/companion.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useCompanionNotes(enabled: boolean) {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const userId = user?.id;

  const queryKey = ['companion', userId, 'notes'];

  const {
    data: notes = [],
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey,
    queryFn: fetchNotes,
    enabled: Boolean(userId && enabled),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateNoteInput) => createNote(input),
    onSuccess: (newNote) => {
      queryClient.setQueryData<CompanionNote[]>(queryKey, (prev = []) => [newNote, ...prev]);
      void queryClient.invalidateQueries({ queryKey });
      notification.success('Đã tạo ghi chú');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể tạo ghi chú' }));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateNoteInput }) => updateNote(id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<CompanionNote[]>(queryKey, (prev = []) =>
        prev.map((n) => (n.id === updated.id ? updated : n)),
      );
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể cập nhật ghi chú' }));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNote(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<CompanionNote[]>(queryKey, (prev = []) =>
        prev.filter((n) => n.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey });
      notification.success('Đã xóa ghi chú');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xóa ghi chú' }));
    },
  });

  return {
    notes,
    isLoading,
    isFetching,
    error,
    createNote: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateNote: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteNote: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
