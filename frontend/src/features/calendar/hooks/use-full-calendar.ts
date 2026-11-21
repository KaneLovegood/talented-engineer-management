'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';

import { useCalendarRange } from '@/features/companion-panel/hooks/use-companion-calendar';
import { useCompanionTasks } from '@/features/companion-panel/hooks/use-companion-tasks';
import {
  getAgendaRange,
  getDayRange,
  getMonthGridDaysMondayFirst,
  getMonthRange,
  getWeekDays,
  getWeekRange,
  parseLocalDateKey,
} from '@/features/companion-panel/lib/calendar-day';
import type {
  CalendarItem,
  CalendarItemSource,
  CreateEventInput,
} from '@/features/companion-panel/types/companion.types';
import { useAuthSessionStore } from '@/stores/auth.store';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';

export type CalendarSourceFilterState = Record<CalendarItemSource, boolean>;

export interface EventEditorState {
  mode: 'create' | 'edit';
  initialDate?: Date;
  initialHour?: number;
  event?: CalendarItem;
}

function parseInitialView(param: string | null): CalendarViewMode {
  if (param === 'month' || param === 'week' || param === 'day' || param === 'agenda') {
    return param;
  }
  return 'month';
}

export function useFullCalendar() {
  const searchParams = useSearchParams();
  const user = useAuthSessionStore((state) => state.user);
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  const searchKey = searchParams.toString();
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey);
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() =>
    parseInitialView(searchParams.get('view')),
  );
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const dateParam = searchParams.get('date');
    const parsed = dateParam ? parseLocalDateKey(dateParam) : null;
    return parsed ?? new Date();
  });
  const [sidebarMonth, setSidebarMonth] = useState<Date>(() => {
    const dateParam = searchParams.get('date');
    const parsed = dateParam ? parseLocalDateKey(dateParam) : null;
    const base = parsed ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilters, setSourceFilters] = useState<CalendarSourceFilterState>({
    CYCLE: true,
    PERSONAL: true,
    TASK: true,
  });
  const [showCompletedTasks, setShowCompletedTasks] = useState(true);
  const [selectedItemFallback, setSelectedItemFallback] = useState<CalendarItem | null>(null);
  const [editorState, setEditorState] = useState<EventEditorState | null>(null);

  if (prevSearchKey !== searchKey) {
    setPrevSearchKey(searchKey);
    const dateParam = searchParams.get('date');
    if (dateParam) {
      const parsed = parseLocalDateKey(dateParam);
      if (parsed) {
        setAnchorDate(parsed);
        setSidebarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      }
    }
    const viewParam = searchParams.get('view');
    if (viewParam) {
      setViewMode(parseInitialView(viewParam));
    }
  }

  const { from, to, visibleDays, gridCells } = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();

    if (viewMode === 'month') {
      const cells = getMonthGridDaysMondayFirst(year, month);
      const range = getMonthRange(year, month, true);
      return {
        ...range,
        visibleDays: cells.map((c) => c.date),
        gridCells: cells,
      };
    }

    if (viewMode === 'week') {
      const days = getWeekDays(anchorDate);
      const range = getWeekRange(anchorDate);
      return {
        ...range,
        visibleDays: days,
        gridCells: days.map((date) => ({ date, inCurrentMonth: true })),
      };
    }

    if (viewMode === 'day') {
      const day = new Date(year, month, anchorDate.getDate(), 0, 0, 0, 0);
      const range = getDayRange(day);
      return {
        ...range,
        visibleDays: [day],
        gridCells: [{ date: day, inCurrentMonth: true }],
      };
    }

    const days = Array.from({ length: 30 }, (_, idx) => {
      return new Date(year, month, anchorDate.getDate() + idx, 0, 0, 0, 0);
    });
    const range = getAgendaRange(anchorDate, 30);
    return {
      ...range,
      visibleDays: days,
      gridCells: days.map((date) => ({ date, inCurrentMonth: true })),
    };
  }, [anchorDate, viewMode]);

  const miniMonthRange = useMemo(
    () => getMonthRange(sidebarMonth.getFullYear(), sidebarMonth.getMonth(), true),
    [sidebarMonth],
  );

  const calendarRange = useCalendarRange(from, to, true);
  const miniMonthCalendar = useCalendarRange(miniMonthRange.from, miniMonthRange.to, true);
  const { updateTask, deleteTask } = useCompanionTasks(false);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('vi');
    return calendarRange.items.filter((item) => {
      if (!sourceFilters[item.source]) {
        return false;
      }
      if (item.source === 'TASK' && !showCompletedTasks && item.isCompleted) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack =
        `${item.title} ${item.location ?? ''} ${item.programName ?? ''}`.toLocaleLowerCase('vi');
      return haystack.includes(q);
    });
  }, [calendarRange.items, sourceFilters, showCompletedTasks, searchQuery]);

  const sourceCounts = useMemo(() => {
    const counts: Record<CalendarItemSource, number> = { CYCLE: 0, PERSONAL: 0, TASK: 0 };
    for (const item of calendarRange.items) {
      counts[item.source] += 1;
    }
    return counts;
  }, [calendarRange.items]);

  const selectedItem = useMemo(() => {
    if (!selectedItemFallback) {
      return null;
    }
    return (
      calendarRange.items.find((i) => i.id === selectedItemFallback.id) ?? selectedItemFallback
    );
  }, [calendarRange.items, selectedItemFallback]);

  const updateDateAndSyncSidebar = useCallback((nextDate: Date) => {
    setAnchorDate(nextDate);
    setSidebarMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
  }, []);

  const goToday = useCallback(() => {
    updateDateAndSyncSidebar(new Date());
  }, [updateDateAndSyncSidebar]);

  const goPrev = useCallback(() => {
    const next = new Date(anchorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() - 1, 1);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() - 7);
    } else if (viewMode === 'day') {
      next.setDate(next.getDate() - 1);
    } else {
      next.setDate(next.getDate() - 14);
    }
    updateDateAndSyncSidebar(next);
  }, [anchorDate, viewMode, updateDateAndSyncSidebar]);

  const goNext = useCallback(() => {
    const next = new Date(anchorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + 1, 1);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + 7);
    } else if (viewMode === 'day') {
      next.setDate(next.getDate() + 1);
    } else {
      next.setDate(next.getDate() + 14);
    }
    updateDateAndSyncSidebar(next);
  }, [anchorDate, viewMode, updateDateAndSyncSidebar]);

  const toggleSourceFilter = useCallback((source: CalendarItemSource) => {
    setSourceFilters((prev) => ({ ...prev, [source]: !prev[source] }));
  }, []);

  const focusDay = useCallback(
    (date: Date) => {
      updateDateAndSyncSidebar(date);
      setViewMode('day');
    },
    [updateDateAndSyncSidebar],
  );

  const openCreateModal = useCallback(
    (date?: Date, hour?: number) => {
      setEditorState({
        mode: 'create',
        initialDate: date ?? anchorDate,
        initialHour: hour,
      });
    },
    [anchorDate],
  );

  const openEditModal = useCallback((event: CalendarItem) => {
    setSelectedItemFallback(null);
    setEditorState({ mode: 'edit', event });
  }, []);

  const closeEditor = useCallback(() => {
    setEditorState(null);
  }, []);

  const handleSaveEvent = useCallback(
    async (input: CreateEventInput) => {
      if (editorState?.mode === 'edit' && editorState.event) {
        await calendarRange.updateEvent({ id: editorState.event.id, input });
      } else {
        await calendarRange.createEvent(input);
      }
      setEditorState(null);
    },
    [calendarRange, editorState],
  );

  const handleDeleteEvent = useCallback(
    async (id: string) => {
      await calendarRange.deleteEvent(id);
      setSelectedItemFallback(null);
    },
    [calendarRange],
  );

  const handleToggleTask = useCallback(
    async (item: CalendarItem) => {
      if (!item.taskId) {
        return;
      }
      await updateTask({
        id: item.taskId,
        input: { isCompleted: !item.isCompleted },
      });
    },
    [updateTask],
  );

  const handleDeleteTask = useCallback(
    async (taskId: string) => {
      await deleteTask(taskId);
      setSelectedItemFallback(null);
    },
    [deleteTask],
  );

  const getCycleHref = useCallback(
    (cycleId: string | null) => {
      if (!cycleId) {
        return null;
      }
      return isStudent
        ? '/dashboard/cycles'
        : `/dashboard/admission-cycles/${encodeURIComponent(cycleId)}`;
    },
    [isStudent],
  );

  return {
    viewMode,
    setViewMode,
    anchorDate,
    setAnchorDate: updateDateAndSyncSidebar,
    sidebarMonth,
    setSidebarMonth,
    visibleDays,
    gridCells,
    items: filteredItems,
    allItems: calendarRange.items,
    miniMonthItems: miniMonthCalendar.items,
    sourceCounts,
    isLoading: calendarRange.isLoading,
    isFetching: calendarRange.isFetching,
    error: calendarRange.error,
    searchQuery,
    setSearchQuery,
    sourceFilters,
    toggleSourceFilter,
    showCompletedTasks,
    setShowCompletedTasks,
    selectedItem,
    setSelectedItem: setSelectedItemFallback,
    editorState,
    openCreateModal,
    openEditModal,
    closeEditor,
    handleSaveEvent,
    handleDeleteEvent,
    handleToggleTask,
    handleDeleteTask,
    isSavingEvent: calendarRange.isCreating || calendarRange.isUpdating,
    isDeletingEvent: calendarRange.isDeleting,
    goToday,
    goPrev,
    goNext,
    focusDay,
    getCycleHref,
  };
}
