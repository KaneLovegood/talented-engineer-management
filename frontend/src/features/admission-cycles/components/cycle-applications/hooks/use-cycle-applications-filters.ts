'use client';

import { useState } from 'react';

import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  type AppListTab,
  REVIEWER_PAGE_SIZE,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import type { CycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';

// State lọc/sắp xếp + tab danh sách, tách từ admission-cycle-applications-view.tsx.
export type CycleTableSortColumn =
  'student' | 'submittedAt' | 'score' | 'status' | `attr:${string}`;

export function useCycleApplicationsFilters(initialState?: CycleApplicationsReturnState | null) {
  // Filters and search (tab đã chia theo trạng thái nên chỉ còn tìm kiếm + hình thức nộp)
  const [searchQuery, setSearchQueryRaw] = useState(() => initialState?.searchQuery ?? '');
  const [methodFilter, setMethodFilterRaw] = useState(() => initialState?.methodFilter ?? 'ALL');
  // Một nguồn sort duy nhất cho cả menu Lọc và mũi tên trên tên cột
  // (server-side qua API phân trang cursor). Người dùng chỉ chọn 1 chiều:
  // theo tên, tổng điểm hệ thống hoặc từng tiêu chí; tăng/giảm dần là 1 nút
  // đảo duy nhất, mặc định tăng dần. null = thứ tự mặc định (mới nhất trước).
  const [sortDimension, setSortDimension] = useState<SortDimension>(
    () => initialState?.sortDimension ?? null,
  );
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(
    () => initialState?.sortDirection ?? 'asc',
  );
  // Mã trường thuộc tính đang sort (cột động của tiêu chí, `attr:<mã>`).
  const [sortAttrKey, setSortAttrKey] = useState<string | null>(
    () => initialState?.sortAttrKey ?? null,
  );

  // Bộ lọc theo từng tiêu chí (server-side): chỉ mã tiêu chí. Trạng thái
  // duyệt không cần lọc vì danh sách đã chia sẵn 2 tab chờ duyệt / đã duyệt.
  const [criterionFilterCode, setCriterionFilterCodeRaw] = useState<string>(
    () => initialState?.criterionFilterCode ?? 'ALL',
  );

  // Tab con trong danh sách hồ sơ: chờ duyệt + đã duyệt.
  const [appListTab, setAppListTabRaw] = useState<AppListTab>(
    () => initialState?.appListTab ?? 'PENDING',
  );

  // Trang hiện tại của phân trang số. Đổi bất kỳ điều kiện nào cũng về trang 1;
  // chuyển trang giữ nguyên mọi điều kiện.
  const [page, setPage] = useState(() => initialState?.page ?? 1);
  const [pageSize, setPageSizeRaw] = useState(() => initialState?.pageSize ?? REVIEWER_PAGE_SIZE);
  const resetPage = () => setPage(1);

  const setPageSize = (size: number) => {
    setPageSizeRaw(size);
    resetPage();
  };

  // Đổi bất kỳ điều kiện nào cũng về trang 1 (giữ nguyên khi chuyển trang).
  const setSearchQuery = (value: string) => {
    setSearchQueryRaw(value);
    resetPage();
  };
  const setMethodFilter = (value: string) => {
    setMethodFilterRaw(value);
    resetPage();
  };
  const setAppListTab = (tab: AppListTab) => {
    setAppListTabRaw(tab);
    if (tab === 'PENDING' && sortDimension === 'status') {
      setSortDimension(null);
      setSortDirection('asc');
    }
    resetPage();
  };
  const setCriterionFilterCode = (code: string) => {
    setCriterionFilterCodeRaw(code);
    resetPage();
  };

  // Chọn chiều sắp xếp. Đổi chiều sắp xếp không bao giờ xóa tiêu chí đang
  // lọc — lọc và sắp xếp là hai trạng thái độc lập.
  const selectSortDimension = (dimension: SortDimension) => {
    setSortDimension(dimension);
    setSortDirection('asc');
    setSortAttrKey(null);
    resetPage();
  };

  // Bấm tên cột: lần 1 theo mặc định của cột (tên tăng dần, điểm giảm dần,
  // mới nhất trước) -> lần 2 đảo chiều -> lần 3 về mặc định. Chỉ thay đổi sắp
  // xếp, không bao giờ xóa bộ lọc tiêu chí. Khi đang lọc theo tiêu chí, cột
  // Điểm hiển thị ĐIỂM TIÊU CHÍ nên bấm vào chỉ đảo chiều điểm tiêu chí
  // (lần 3 về mặc định nhưng vẫn giữ lọc). Cột thuộc tính (`attr:<mã>`) sort
  // theo giá trị đã nộp, lần đầu giảm dần (điểm cao trước).
  const handleTableSort = (column: CycleTableSortColumn) => {
    if (column.startsWith('attr:')) {
      const key = column.slice('attr:'.length);
      if (!key || criterionFilterCode === 'ALL') {
        return;
      }
      if (sortDimension !== 'criterionAttr' || sortAttrKey !== key) {
        setSortDimension('criterionAttr');
        setSortAttrKey(key);
        setSortDirection('desc');
        resetPage();
      } else if (sortDirection === 'desc') {
        setSortDirection('asc');
        resetPage();
      } else {
        setSortDimension(null);
        setSortDirection('asc');
        setSortAttrKey(null);
        resetPage();
      }
      return;
    }
    if (column === 'score' && sortDimension === 'criterion' && criterionFilterCode !== 'ALL') {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortDimension(null);
        setSortDirection('asc');
        setSortAttrKey(null);
        resetPage();
      }
      return;
    }
    const dimension: Exclude<SortDimension, null> =
      column === 'student'
        ? 'name'
        : column === 'score'
          ? 'score'
          : column === 'status'
            ? 'status'
            : 'submittedAt';
    if (sortDimension !== dimension) {
      setSortDimension(dimension);
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortDirection('desc');
    } else {
      setSortDimension(null);
      setSortDirection('asc');
    }
    setSortAttrKey(null);
    resetPage();
  };

  const tableColumnOf = (
    dimension: SortDimension,
  ): 'student' | 'submittedAt' | 'score' | 'status' | null => {
    if (dimension === 'name') {
      return 'student';
    }
    if (dimension === 'score' || dimension === 'criterion') {
      return 'score';
    }
    if (dimension === 'status') {
      return 'status';
    }
    // submittedAt map thẳng tên cột.
    return dimension === 'submittedAt' ? 'submittedAt' : null;
  };

  const handleResetFilters = () => {
    setSearchQueryRaw('');
    setMethodFilterRaw('ALL');
    setSortDimension(null);
    setSortDirection('asc');
    setSortAttrKey(null);
    setCriterionFilterCodeRaw('ALL');
    resetPage();
  };

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    methodFilter !== 'ALL' ||
    sortDimension !== null ||
    criterionFilterCode !== 'ALL';

  const activeFilterCount = sortDimension ? 1 : 0;

  return {
    activeFilterCount,
    appListTab,
    criterionFilterCode,
    handleResetFilters,
    handleTableSort,
    isFilterActive,
    methodFilter,
    page,
    pageSize,
    searchQuery,
    selectSortDimension,
    setAppListTab,
    setCriterionFilterCode,
    setMethodFilter,
    setPage,
    setPageSize,
    setSearchQuery,
    setSortDirection,
    sortAttrKey,
    sortDimension,
    sortDirection,
    tableColumnOf,
  };
}

export type CycleApplicationsFilters = ReturnType<typeof useCycleApplicationsFilters>;
