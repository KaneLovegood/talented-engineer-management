'use client';

import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import {
  getAchievementTypes,
  getReviewerApplicationsPage,
  type ReviewerApplicationsPageResult,
} from '@/features/achievements/api/achievements.api';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { getPrograms } from '@/features/programs/api/programs.api';
import { useDebounce } from '@/hooks/use-debounce';

// Lọc + sort + phân trang cursor server-side của danh sách workspace,
// tách từ applications-view.tsx (không đổi logic).
export function useWorkspaceList() {
  const [programFilter, setProgramFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Queries for Programs and Cycles
  const { data: programs = [] } = useQuery({
    queryKey: ['programs-list'],
    queryFn: getPrograms,
  });

  const { data: allCycles = [] } = useQuery({
    queryKey: ['admission-cycles-all'],
    queryFn: () => listAdmissionCycles(),
  });

  const { data: achievementTypes = [] } = useQuery({
    queryKey: ['achievement-types'],
    queryFn: getAchievementTypes,
  });

  // Dynamic cycles based on selected program
  const filteredCycles = useMemo(() => {
    if (programFilter === 'ALL') {
      return allCycles;
    }
    return allCycles.filter((c) => c.programId === programFilter);
  }, [allCycles, programFilter]);

  // Server-side filter + sort + cursor pagination: mọi bộ lọc (chương trình,
  // đợt, trạng thái), tìm kiếm MSSV/họ tên và sắp xếp đều đẩy xuống database
  // (có index), mỗi lần chỉ tải 1 trang 50 hồ sơ thay vì toàn bộ danh sách.
  const debouncedAppSearch = useDebounce(searchQuery, 300);
  const WORKSPACE_PAGE_SIZE = 50;

  const [appSortColumn, setAppSortColumn] = useState<string | null>(null);
  const [appSortDirection, setAppSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleAppSort = (columnKey: string) => {
    if (appSortColumn === columnKey) {
      setAppSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setAppSortColumn(columnKey);
      setAppSortDirection(columnKey === 'totalScore' ? 'desc' : 'asc');
    }
  };

  // Chỉ 3 cột sort được ở server (có index + keyset cursor): sinh viên (tên),
  // điểm tổng kết, trạng thái. Cột chương trình/đợt đã có dropdown lọc riêng
  // nên header của chúng không sort để tránh sort sai trên tập phân trang.
  const serverAppSortBy =
    appSortColumn === 'student'
      ? 'name'
      : appSortColumn === 'totalScore'
        ? 'totalScore'
        : appSortColumn === 'status'
          ? 'status'
          : undefined;
  const workspaceListFilter = {
    cycle: cycleFilter,
    program: programFilter,
    status: statusFilter,
    q: debouncedAppSearch.trim(),
    sortBy: serverAppSortBy ?? null,
    order: appSortDirection,
  };
  const workspaceAppsQuery = useInfiniteQuery({
    placeholderData: keepPreviousData,
    queryKey: ['reviewer', 'applications', 'workspace', workspaceListFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getReviewerApplicationsPage({
        cursor: pageParam,
        cycleId: cycleFilter === 'ALL' ? undefined : cycleFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        programId: programFilter === 'ALL' ? undefined : programFilter,
        q: debouncedAppSearch.trim() || undefined,
        sortBy: serverAppSortBy,
        order: serverAppSortBy ? appSortDirection : undefined,
        limit: WORKSPACE_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage: ReviewerApplicationsPageResult) =>
      lastPage.nextCursor ?? undefined,
  });

  // Danh sách hiển thị = các trang server đã tải nối lại (server giữ thứ tự
  // toàn cục bằng keyset, client không filter()/sort() lại full dataset).
  // Tìm kiếm theo tên chương trình/đợt/khoa giờ thực hiện bằng dropdown lọc
  // chương trình + đợt; ô tìm kiếm phục vụ MSSV/họ tên (server-side).
  const filteredApps = useMemo(
    () => workspaceAppsQuery.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [workspaceAppsQuery.data],
  );
  const isPending = workspaceAppsQuery.isPending;
  const workspaceTotal = workspaceAppsQuery.data?.pages[0]?.total ?? filteredApps.length;
  const workspaceHasNextPage = workspaceAppsQuery.hasNextPage ?? false;
  const workspaceRemaining = Math.max(workspaceTotal - filteredApps.length, 0);

  const handleProgramFilterChange = (value: string) => {
    setProgramFilter(value);
    setCycleFilter('ALL');
  };

  return {
    achievementTypes,
    appSortColumn,
    appSortDirection,
    cycleFilter,
    filteredApps,
    filteredCycles,
    handleAppSort,
    handleProgramFilterChange,
    isPending,
    programFilter,
    programs,
    searchQuery,
    serverAppSortBy,
    setCycleFilter,
    setSearchQuery,
    setStatusFilter,
    statusFilter,
    workspaceAppsQuery,
    workspaceHasNextPage,
    workspaceRemaining,
    workspaceTotal,
  };
}

export type WorkspaceList = ReturnType<typeof useWorkspaceList>;
