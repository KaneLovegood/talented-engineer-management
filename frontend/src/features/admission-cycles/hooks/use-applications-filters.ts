import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  tableColumnOf,
  type TableSortColumn,
} from '@/features/admission-cycles/lib/applications-view-helpers';

// Tab con trong danh sách hồ sơ: chờ duyệt + đã duyệt (gộp toàn bộ hồ sơ
// đã có quyết định/xác nhận).
export type AppListTab = 'PENDING' | 'DECIDED';
export type CycleWorkspaceTab = 'APPLICATIONS' | 'CRITERIA_APPRAISAL';

export function useApplicationsFilters() {
  // Filters and search (tab đã chia theo trạng thái nên chỉ còn tìm kiếm + hình thức nộp)
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  // Một nguồn sort duy nhất cho cả menu Lọc và mũi tên trên tên cột
  // (server-side qua API phân trang cursor). Người dùng chỉ chọn 1 chiều:
  // theo tên, tổng điểm hệ thống hoặc từng tiêu chí; tăng/giảm dần là 1 nút
  // đảo duy nhất, mặc định tăng dần. null = thứ tự mặc định (mới nhất trước).
  const [sortDimension, setSortDimension] = useState<SortDimension>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Bộ lọc theo từng tiêu chí (server-side): chỉ mã tiêu chí. Trạng thái
  // duyệt không cần lọc vì danh sách đã chia sẵn 2 tab chờ duyệt / đã duyệt.
  const [criterionFilterCode, setCriterionFilterCode] = useState<string>('ALL');

  const [appListTab, setAppListTab] = useState<AppListTab>('PENDING');

  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const appTabParam = searchParams.get('appTab');

  const [activeCycleTab, setActiveCycleTab] = useState<CycleWorkspaceTab>(() => {
    if (tabParam === 'criteria') {
      return 'CRITERIA_APPRAISAL';
    }
    return 'APPLICATIONS';
  });

  useEffect(() => {
    if (tabParam === 'criteria') {
      setActiveCycleTab('CRITERIA_APPRAISAL');
    }
  }, [tabParam]);

  useEffect(() => {
    const tabByParam: Record<string, AppListTab> = {
      approved: 'DECIDED',
      confirmed: 'DECIDED',
      decided: 'DECIDED',
      enrolled: 'DECIDED',
      pending: 'PENDING',
      rejected: 'DECIDED',
      supplement: 'DECIDED',
      unsubmitted: 'PENDING',
      valid: 'DECIDED',
    };
    if (appTabParam && tabByParam[appTabParam]) {
      setActiveCycleTab('APPLICATIONS');
      setAppListTab(tabByParam[appTabParam]);
    }
  }, [appTabParam]);

  const clearCriterionSelection = () => {
    setCriterionFilterCode('ALL');
  };

  // Chọn chiều sắp xếp/lọc. Chọn chiều khác thì reset về tăng dần (mặc định)
  // và xóa chọn tiêu chí cũ để không trộn 2 chiều.
  const selectSortDimension = (dimension: SortDimension) => {
    if (dimension !== 'criterion') {
      clearCriterionSelection();
    }
    setSortDimension(dimension);
    setSortDirection('asc');
  };

  // Bấm tên cột: lần 1 tăng dần (mặc định) -> lần 2 giảm dần -> lần 3 về mặc định.
  // Khi đang lọc theo tiêu chí, cột Điểm hiển thị ĐIỂM TIÊU CHÍ nên bấm vào
  // chỉ đảo chiều điểm tiêu chí, không chuyển sang tổng điểm hệ thống.
  const handleTableSort = (column: TableSortColumn) => {
    if (column === 'score' && sortDimension === 'criterion' && criterionFilterCode !== 'ALL') {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortDimension(null);
        setSortDirection('asc');
        clearCriterionSelection();
      }
      return;
    }
    const dimension: Exclude<SortDimension, null> =
      column === 'student' ? 'name' : column === 'score' ? 'score' : 'submittedAt';
    if (sortDimension !== dimension) {
      // Tên cột không bao giờ là chiều tiêu chí nên luôn xóa chọn tiêu chí cũ.
      clearCriterionSelection();
      setSortDimension(dimension);
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortDirection('desc');
    } else {
      setSortDimension(null);
      setSortDirection('asc');
      clearCriterionSelection();
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setMethodFilter('ALL');
    setSortDimension(null);
    setSortDirection('asc');
    clearCriterionSelection();
  };

  // Chế độ lọc theo từng tiêu chí: chỉ hiện hồ sơ ĐÃ NỘP tiêu chí đang chọn,
  // cột Điểm đổi thành điểm tiêu chí + hiện các trường đã nộp của tiêu chí đó.
  const isCriterionMode = sortDimension === 'criterion' && criterionFilterCode !== 'ALL';

  const isFilterActive =
    Boolean(searchQuery.trim()) || methodFilter !== 'ALL' || sortDimension !== null;

  const activeFilterCount = sortDimension ? 1 : 0;

  return {
    activeCycleTab,
    activeFilterCount,
    appListTab,
    clearCriterionSelection,
    criterionFilterCode,
    handleResetFilters,
    handleTableSort,
    isCriterionMode,
    isFilterActive,
    methodFilter,
    searchQuery,
    selectSortDimension,
    setActiveCycleTab,
    setAppListTab,
    setCriterionFilterCode,
    setMethodFilter,
    setSearchQuery,
    setSortDimension,
    setSortDirection,
    sortDimension,
    sortDirection,
    tableColumnOf,
  };
}

export type ApplicationsFilters = ReturnType<typeof useApplicationsFilters>;
