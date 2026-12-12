'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ClipboardCheck, RefreshCw } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DriveFilterDropdown, type DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import {
  DriveListToolbarLayout,
  type DrivePillTab,
  DrivePillTabs,
  DriveSearchInput,
} from '@/components/ui/drive-toolbar';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { proposalQueueQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  buildProposalListTitle,
  matchesProposalTab,
  type ProposalInboxTab,
  resolveProposalInspectHref,
  sortProposalsWithActionPriority,
} from '@/features/final-results/lib/proposal-queue-helpers';
import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { cn } from '@/lib/utils';

import { ProposalQueueGridMode } from './proposal-queue-grid-mode';
import { ProposalQueueList } from './proposal-queue-list';

const CYCLE_TYPE_OPTIONS: DriveFilterOption[] = [
  { code: 'ADMISSION', name: 'Xét tuyển đầu vào' },
  { code: 'SUPPLEMENTARY_RECRUITMENT', name: 'Tuyển bổ sung' },
  { code: 'PROMOTION', name: 'Xét chuyển tiếp' },
  { code: 'COMPLETION', name: 'Công nhận hoàn thành' },
];

export function ProposalApprovalInboxView() {
  const router = useRouter();
  const { hasAnyPermission, user } = useRbac();
  const roleCodes = user?.roleCodes ?? [];
  const hasApprovePermission = hasAnyPermission('PROPOSAL_APPROVE', 'PROGRAM_APPROVE');
  const isRector =
    roleCodes.includes('SCHOOL_LEADERSHIP') &&
    !roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
    hasApprovePermission;
  const isAcademicAffairs =
    hasApprovePermission &&
    !roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
    !roleCodes.includes('SCHOOL_LEADERSHIP');

  const queueQuery = useQuery(proposalQueueQueryOptions(true));
  const items = useMemo(() => queueQuery.data?.items ?? [], [queueQuery.data?.items]);

  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') as ProposalInboxTab | null;
  const [activeTab, setActiveTab] = useState<ProposalInboxTab>(
    rawTab && ['ALL', 'PENDING', 'APPROVED'].includes(rawTab) ? rawTab : 'ALL',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('tab', activeTab, 'ALL');
  }, [activeTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [cycleTypeFilter, setCycleTypeFilter] = useState('ALL');
  const [viewMode, setViewMode] = usePersistentViewMode();

  const statusTabs = useMemo<ReadonlyArray<DrivePillTab<ProposalInboxTab>>>(() => {
    const pendingCount = items.filter((item) => matchesProposalTab(item, 'PENDING')).length;
    const approvedCount = items.filter((item) => matchesProposalTab(item, 'APPROVED')).length;

    return [
      {
        key: 'ALL',
        label: items.length > 0 ? `Tất cả (${items.length})` : 'Tất cả',
      },
      {
        dotColor: 'bg-amber-500',
        key: 'PENDING',
        label: pendingCount > 0 ? `Chờ duyệt (${pendingCount})` : 'Chờ duyệt',
      },
      {
        dotColor: 'bg-emerald-500',
        key: 'APPROVED',
        label: approvedCount > 0 ? `Đã duyệt (${approvedCount})` : 'Đã duyệt',
      },
    ];
  }, [items]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const matched = items.filter((item) => {
      if (!matchesProposalTab(item, activeTab)) {
        return false;
      }
      if (cycleTypeFilter !== 'ALL' && item.cycleType !== cycleTypeFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const haystack = [
        buildProposalListTitle(item),
        item.programName,
        item.programCode,
        item.cycleName,
        item.facultyName,
        item.entryCohortCode ?? '',
        item.primaryClassCode ?? '',
        item.proposedByName ?? '',
        item.proposalNotes ?? '',
        item.academicAffairsNotes ?? '',
        item.rectorNotes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
    return sortProposalsWithActionPriority(matched);
  }, [items, activeTab, cycleTypeFilter, searchQuery]);

  const isFilterActive = Boolean(searchQuery.trim()) || cycleTypeFilter !== 'ALL';

  const subtitle = isRector
    ? 'Theo dõi và phê duyệt danh sách sinh viên do Phòng Đào tạo trình lên.'
    : isAcademicAffairs
      ? 'Rà soát danh sách sinh viên do các đơn vị gửi lên và trả kết quả phê duyệt.'
      : 'Theo dõi và phê duyệt danh sách sinh viên theo từng đợt xét duyệt.';

  const navigateToItem = (item: ProposalQueueItem) => {
    router.push(resolveProposalInspectHref(item));
  };

  return (
    <DriveSheetMain>
      <div className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col gap-4 px-4 pt-3 pb-10 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0 lg:pb-12">
        {/* Header chuẩn Google Drive M3 */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/70 pb-4 dark:border-neutral-800">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem] dark:text-neutral-100">
              Phê duyệt
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-neutral-400">
              {subtitle}
            </p>
          </div>

          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={() => void queueQuery.refetch()}
            disabled={queueQuery.isFetching}
            className="shrink-0"
          >
            <RefreshCw
              className={cn('mr-1.5 size-3.5', queueQuery.isFetching && 'animate-spin')}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </Button>
        </header>

        {/* Thanh công cụ lọc chuẩn Google Drive */}
        <DriveListToolbarLayout
          ariaLabel="Bộ lọc danh sách tờ trình phê duyệt"
          actions={
            <ViewModeSwitch
              label="Chế độ hiển thị danh sách phê duyệt"
              value={viewMode}
              onChange={setViewMode}
              className="hidden sm:flex"
            />
          }
          isFilterActive={isFilterActive}
          onResetFilters={() => {
            setSearchQuery('');
            setCycleTypeFilter('ALL');
          }}
          tabs={
            <DrivePillTabs
              ariaLabel="Trạng thái phê duyệt"
              items={statusTabs}
              value={activeTab}
              onChange={(nextTab) => setActiveTab(nextTab)}
            />
          }
          search={
            <DriveSearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Tìm theo danh sách, chương trình, mã lớp hoặc đợt xét..."
              ariaLabel="Tìm kiếm tờ trình"
              className="sm:max-w-none md:max-w-sm"
            />
          }
          filters={
            <DriveFilterDropdown
              label="Loại đợt"
              allLabel="Tất cả loại đợt"
              value={cycleTypeFilter}
              options={CYCLE_TYPE_OPTIONS}
              onSelect={setCycleTypeFilter}
            />
          }
        />

        {/* Nội dung danh sách */}
        {queueQuery.isLoading ? (
          <div className="bg-drive-surface/70 rounded-2xl p-2 dark:bg-neutral-900/50">
            <table className="w-full border-collapse">
              <tbody>
                <TableRowsSkeleton columns={3} rows={6} />
              </tbody>
            </table>
          </div>
        ) : queueQuery.isError ? (
          <div
            role="alert"
            className="border-danger/25 bg-danger-soft text-danger flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="size-4.5 shrink-0" aria-hidden="true" />
              <span>Không thể tải danh sách tờ trình phê duyệt. Vui lòng thử lại.</span>
            </div>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={() => void queueQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="border-line-strong/80 bg-drive-surface/60 flex flex-col items-center justify-center rounded-2xl border border-dashed p-10 text-center sm:p-14">
            <div
              aria-hidden="true"
              className="bg-drive-blue-container text-drive-blue grid size-14 place-items-center rounded-2xl shadow-2xs"
            >
              <ClipboardCheck className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-neutral-100">
              {activeTab === 'PENDING'
                ? 'Hiện không có danh sách nào chờ duyệt'
                : 'Không có danh sách phù hợp'}
            </h2>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
              {activeTab === 'PENDING'
                ? 'Khi các đơn vị gửi danh sách sinh viên lên, mục cần duyệt sẽ xuất hiện tại đây.'
                : 'Thử chuyển sang mục Tất cả hoặc xóa bộ lọc tìm kiếm để xem các danh sách khác.'}
            </p>
            {activeTab !== 'ALL' && items.length > 0 ? (
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={() => setActiveTab('ALL')}
                className="mt-4"
              >
                Xem tất cả ({items.length})
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <ProposalQueueGridMode
              items={filteredItems}
              onNavigate={navigateToItem}
              viewMode={viewMode}
            />
            {viewMode === 'list' ? (
              <ProposalQueueList items={filteredItems} onNavigate={navigateToItem} />
            ) : null}
          </div>
        )}
      </div>
    </DriveSheetMain>
  );
}
