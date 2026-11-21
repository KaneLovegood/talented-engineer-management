'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  createEvent,
  deleteEvent,
  fetchCalendar,
  updateEvent,
} from '@/features/companion-panel/api/companion.api';
import { getDayRange, splitDayItems } from '@/features/companion-panel/lib/calendar-day';
import type {
  CalendarItem,
  CreateEventInput,
  UpdateEventInput,
} from '@/features/companion-panel/types/companion.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useCalendarRange(from: string, to: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const userId = user?.id;

  const queryKey = ['companion', userId, 'calendar', from, to];

  const {
    data: items = [],
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => fetchCalendar(from, to),
    enabled: Boolean(userId && enabled && from && to),
    staleTime: 30_000,
  });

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

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEventInput }) => updateEvent(id, input),
    onSuccess: (updatedEvent) => {
      queryClient.setQueryData<CalendarItem[]>(queryKey, (prev = []) =>
        prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['companion', userId, 'calendar'] });
      notification.success('Đã cập nhật sự kiện');
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể cập nhật sự kiện' }));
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
    items,
    isLoading,
    isFetching,
    error,
    createEvent: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateEvent: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteEvent: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}

export function useCompanionCalendar(selectedDate: Date, enabled: boolean) {
  const { from, to } = useMemo(() => getDayRange(selectedDate), [selectedDate]);
  const range = useCalendarRange(from, to, enabled);

  const { milestones, tasks, timed } = useMemo(
    () => splitDayItems(range.items, selectedDate),
    [range.items, selectedDate],
  );

  return {
    rawItems: range.items,
    milestones,
    tasks,
    timed,
    isLoading: range.isLoading,
    isFetching: range.isFetching,
    error: range.error,
    createEvent: range.createEvent,
    isCreating: range.isCreating,
    updateEvent: range.updateEvent,
    isUpdating: range.isUpdating,
    deleteEvent: range.deleteEvent,
    isDeleting: range.isDeleting,
  };
}
