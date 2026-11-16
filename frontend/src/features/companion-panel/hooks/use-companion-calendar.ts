'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  createEvent,
  deleteEvent,
  fetchCalendar,
} from '@/features/companion-panel/api/companion.api';
import {
  getDayRange,
  splitDayItems,
} from '@/features/companion-panel/lib/calendar-day';
import type {
  CalendarItem,
  CreateEventInput,
} from '@/features/companion-panel/types/companion.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useCompanionCalendar(selectedDate: Date, enabled: boolean) {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const userId = user?.id;

  const { from, to } = useMemo(() => getDayRange(selectedDate), [selectedDate]);

  const queryKey = ['companion', userId, 'calendar', from, to];

  const {
    data: rawItems = [],
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => fetchCalendar(from, to),
    enabled: Boolean(userId && enabled),
    staleTime: 30_000,
  });

  const { milestones, timed } = useMemo(
    () => splitDayItems(rawItems, selectedDate),
    [rawItems, selectedDate],
  );

  const createMutation = useMutation({
    mutationFn: (input: CreateEventInput) => createEvent(input),
    onSuccess: (newEvent) => {
      queryClient.setQueryData<CalendarItem[]>(queryKey, (prev = []) => [...prev, newEvent]);
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
      notification.success('Đã thêm sự kiện');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể thêm sự kiện' }));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<CalendarItem[]>(queryKey, (prev = []) =>
        prev.filter((item) => item.id !== id),
      );
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
      notification.success('Đã xóa sự kiện');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xóa sự kiện' }));
    },
  });

  return {
    rawItems,
    milestones,
    timed,
    isLoading,
    isFetching,
    error,
    createEvent: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    deleteEvent: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
