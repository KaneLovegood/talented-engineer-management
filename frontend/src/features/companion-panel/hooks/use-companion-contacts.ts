'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createContact,
  deleteContact,
  fetchContacts,
} from '@/features/companion-panel/api/companion.api';
import type {
  CompanionContacts,
  CreateContactInput,
  PersonalContact,
} from '@/features/companion-panel/types/companion.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useCompanionContacts(searchQuery: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const userId = user?.id;

  const normalizedQuery = searchQuery.trim();
  const queryKey = ['companion', userId, 'contacts', normalizedQuery];

  const {
    data = { system: [], personal: [] },
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => fetchContacts(normalizedQuery),
    enabled: Boolean(userId && enabled),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateContactInput) => createContact(input),
    onSuccess: (newContact) => {
      queryClient.setQueryData<CompanionContacts>(queryKey, (prev) => ({
        system: prev?.system ?? [],
        personal: [newContact, ...(prev?.personal ?? [])],
      }));
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'contacts'] });
      notification.success('Đã thêm liên hệ');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể thêm liên hệ' }));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteContact(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<CompanionContacts>(queryKey, (prev) => ({
        system: prev?.system ?? [],
        personal: (prev?.personal ?? []).filter((c: PersonalContact) => c.id !== id),
      }));
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'contacts'] });
      notification.success('Đã xóa liên hệ');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xóa liên hệ' }));
    },
  });

  return {
    system: data.system,
    personal: data.personal,
    isLoading,
    isFetching,
    error,
    createContact: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    deleteContact: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
