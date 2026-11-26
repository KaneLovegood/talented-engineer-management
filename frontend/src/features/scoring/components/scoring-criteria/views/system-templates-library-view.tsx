'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import {
  activateRuleSet,
  deactivateRuleSet,
  deleteRuleSet,
  extractDeleteBlockedPayload,
  listSystemTemplates,
  listSystemTemplatesForManagement,
} from '@/features/scoring/api/scoring.api';
import {
  buildBlockedStateFromErrorPayload,
  buildBlockedStateFromVersionUsage,
  ScoringDeleteBlockedModal,
} from '@/features/scoring/components/scoring-criteria/dialogs/scoring-delete-blocked-modal';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  ScoringDeleteBlockedState,
  SystemScoringTemplate,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { Page } from './scoring-criteria-subviews';
import {
  ScoringCriteriaFilterBar,
  type ScoringFilterDropdownConfig,
} from './ui/scoring-criteria-filter-bar';
import { ScoringCriteriaPageHeader } from './ui/scoring-criteria-page-header';
import {
  getTemplateStatus,
  SystemTemplateListTable,
  type TemplateSortField,
} from './ui/system-template-list-table';

const KIND_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'ADMISSION', name: 'Xét tuyển KSTN' },
  { code: 'PROMOTION', name: 'Sàng lọc KSTN' },
  { code: 'COMPLETION', name: 'Tốt nghiệp KSTN' },
];

const STATUS_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'PUBLISHED', name: 'Đang hoạt động' },
  { code: 'DRAFT', name: 'Bản nháp' },
  { code: 'INACTIVE', name: 'Dừng hoạt động' },
];

export function SystemTemplatesLibraryView({
  topNav,
  canCreate,
  canManageSystemTemplates,
  onCreate,
  onManageSystemTemplate,
  onCreateSystemTemplate,
}: {
  topNav?: React.ReactNode;
  canCreate: boolean;
  canManageSystemTemplates: boolean;
  onCreate: (systemTemplateId?: string) => void;
  onManageSystemTemplate: (templateId: string) => void;
  onCreateSystemTemplate: () => void;
}) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedKind, setSelectedKind] = useState<
    'ALL' | 'ADMISSION' | 'PROMOTION' | 'COMPLETION'
  >('ALL');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'PUBLISHED' | 'DRAFT' | 'INACTIVE'>(
    'ALL',
  );
  const [sortField, setSortField] = useState<TemplateSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_scoring', 'list');

  const [pendingStatusChange, setPendingStatusChange] = useState<{
    template: SystemScoringTemplate;
    nextActive: boolean;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<SystemScoringTemplate | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState<ScoringDeleteBlockedState | null>(null);

  const templatesQuery = useQuery({
    queryKey: canManageSystemTemplates
      ? scoringQueryKeys.systemTemplatesManagement()
      : scoringQueryKeys.systemTemplates(),
    queryFn: canManageSystemTemplates ? listSystemTemplatesForManagement : listSystemTemplates,
  });

  const rawTemplates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const isLoading = templatesQuery.isPending;

  const isFilterActive =
    Boolean(searchQuery.trim()) || selectedKind !== 'ALL' || selectedStatus !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedKind('ALL');
    setSelectedStatus('ALL');
    setPage(1);
  };

  const filteredTemplates = useMemo(() => {
    return rawTemplates.filter((item) => {
      if (selectedKind !== 'ALL' && item.templateKind !== selectedKind) {
        return false;
      }

      if (canManageSystemTemplates && selectedStatus !== 'ALL') {
        const itemStatus = getTemplateStatus(item);
        if (itemStatus !== selectedStatus) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const term = searchQuery.toLowerCase().trim();
        const matchName = item.name.toLowerCase().includes(term);
        const matchCode = (item.templateCode ?? '').toLowerCase().includes(term);
        const matchDesc = (item.description ?? '').toLowerCase().includes(term);
        if (!matchName && !matchCode && !matchDesc) {
          return false;
        }
      }

      return true;
    });
  }, [rawTemplates, selectedKind, selectedStatus, canManageSystemTemplates, searchQuery]);

  const handleSort = (field: TemplateSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedTemplates = useMemo(() => {
    return [...filteredTemplates].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        cmp = (a.templateCode ?? a.id).localeCompare(b.templateCode ?? b.id, 'vi');
      } else if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'kind') {
        cmp = a.templateKind.localeCompare(b.templateKind);
      } else if (sortField === 'count') {
        cmp = (a.criterionCount ?? 0) - (b.criterionCount ?? 0);
      } else if (sortField === 'version') {
        cmp = (a.latestVersion?.versionNumber ?? 0) - (b.latestVersion?.versionNumber ?? 0);
      } else if (sortField === 'status') {
        cmp = getTemplateStatus(a).localeCompare(getTemplateStatus(b));
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredTemplates, sortField, sortDirection]);

  const effectivePageSize = sortedTemplates.length > 5 ? pageSize : 5;
  const totalPages = Math.max(1, Math.ceil(sortedTemplates.length / effectivePageSize));
  const currentPage = Math.min(page, totalPages);
  const pageTemplates = sortedTemplates.slice(
    (currentPage - 1) * effectivePageSize,
    currentPage * effectivePageSize,
  );

  const activateMutation = useMutation({
    mutationFn: (id: string) => activateRuleSet(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.systemTemplates() });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.systemTemplatesManagement(),
      });
      notification.success('Đã kích hoạt mẫu hệ thống.');
      setPendingStatusChange(null);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể kích hoạt mẫu hệ thống.' });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateRuleSet(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.systemTemplates() });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.systemTemplatesManagement(),
      });
      notification.success('Đã dừng hoạt động mẫu hệ thống.');
      setPendingStatusChange(null);
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể dừng hoạt động mẫu hệ thống.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteRuleSet(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.systemTemplates() });
      await queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.systemTemplatesManagement(),
      });
      notification.success('Đã xóa mẫu hệ thống.');
      setDeleteConfirm(null);
    },
    onError: (error) => {
      const blockedPayload = extractDeleteBlockedPayload(error);
      if (blockedPayload && deleteConfirm) {
        const target = deleteConfirm;
        setDeleteConfirm(null);
        void queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.systemTemplatesManagement(),
        });
        setDeleteBlocked(
          buildBlockedStateFromErrorPayload(blockedPayload, {
            scope: 'ruleSet',
            ruleSetId: target.id,
            ruleSetName: target.name,
            entryCohortCode: target.entryCohortCode,
          }),
        );
        return;
      }
      notifyApiError(error, { fallback: 'Không thể xóa mẫu hệ thống.' });
    },
  });

  const filterDropdowns: ScoringFilterDropdownConfig[] = [
    {
      label: 'Loại quy trình',
      allLabel: 'Tất cả loại quy trình',
      value: selectedKind,
      options: KIND_FILTER_OPTIONS,
      onSelect: (val) => {
        setSelectedKind(val as typeof selectedKind);
        setPage(1);
      },
    },
  ];

  if (canManageSystemTemplates) {
    filterDropdowns.push({
      label: 'Trạng thái',
      allLabel: 'Tất cả trạng thái',
      value: selectedStatus,
      options: STATUS_FILTER_OPTIONS,
      onSelect: (val) => {
        setSelectedStatus(val as typeof selectedStatus);
        setPage(1);
      },
    });
  }

  const showPagination = !(isLoading && pageTemplates.length === 0) && filteredTemplates.length > 0;

  return (
    <Page
      className={cn(
        'flex h-dvh max-h-dvh flex-col overflow-hidden bg-white pt-18 text-slate-900 sm:pt-20 dark:bg-neutral-950 dark:text-neutral-100',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
      containerClassName="flex min-h-0 flex-1 flex-col gap-4 space-y-0 pt-0"
      footer={
        showPagination ? (
          <PinnedPaginationFooter
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredTemplates.length}
            pageSize={effectivePageSize}
            pageSizeOptions={filteredTemplates.length > 5 ? [5, 10] : [5]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            itemLabel="bộ tiêu chí"
          />
        ) : undefined
      }
    >
      <div className="shrink-0">
        {/* Thanh bộ lọc & nút thao tác cùng hàng để tổng thể trang gọn và nhích lên trên */}
        <ScoringCriteriaFilterBar
          topNav={topNav}
          isFilterActive={isFilterActive}
          onResetFilters={handleResetFilters}
          searchQuery={searchQuery}
          onSearchChange={(val) => {
            setSearchQuery(val);
            setPage(1);
          }}
          searchPlaceholder="Tìm theo tên mẫu, mã mẫu hoặc mô tả..."
          searchAriaLabel="Tìm kiếm bộ tiêu chí mẫu"
          filters={filterDropdowns}
          actions={
            <ScoringCriteriaPageHeader
              canManageSystemTemplates={canManageSystemTemplates}
              isSystemTemplatesView
              onCreateSystemTemplate={onCreateSystemTemplate}
              onViewModeChange={setViewMode}
              viewMode={viewMode}
            />
          }
        />
      </div>

      <SystemTemplateListTable
        canCreate={canCreate}
        canManageSystemTemplates={canManageSystemTemplates}
        effectivePageSize={effectivePageSize}
        isFilterActive={isFilterActive}
        isLoading={isLoading}
        onCreateFromTemplate={(id) => onCreate(id)}
        onCreateSystemTemplate={onCreateSystemTemplate}
        onDeleteTemplate={(template) => {
          if (template.latestVersion?.usage?.isInUse) {
            setDeleteBlocked(
              buildBlockedStateFromVersionUsage(template, template.latestVersion, 'ruleSet'),
            );
            return;
          }
          setDeleteConfirm(template);
        }}
        onManageTemplate={onManageSystemTemplate}
        onRequestStatusChange={(template, nextActive) =>
          setPendingStatusChange({ template, nextActive })
        }
        onResetFilters={handleResetFilters}
        onSort={handleSort}
        pageTemplates={pageTemplates}
        rawTotalCount={rawTemplates.length}
        sortDirection={sortDirection}
        sortField={sortField}
        totalFilteredCount={filteredTemplates.length}
        viewMode={viewMode}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingStatusChange)}
        onClose={() => setPendingStatusChange(null)}
        variant={pendingStatusChange?.nextActive ? 'info' : 'warning'}
        title="Xác nhận thay đổi trạng thái"
        description={
          pendingStatusChange?.nextActive
            ? `Kích hoạt lại bộ tiêu chí mẫu “${pendingStatusChange.template.name}”? Mẫu này sẽ có thể được dùng để cấu hình bộ tiêu chí mới.`
            : `Dừng hoạt động bộ tiêu chí mẫu “${pendingStatusChange?.template.name}”? Mẫu này sẽ tạm thời không thể chọn khi tạo bộ tiêu chí mới.`
        }
        confirmText={pendingStatusChange?.nextActive ? 'Kích hoạt' : 'Dừng hoạt động'}
        isLoading={activateMutation.isPending || deactivateMutation.isPending}
        onConfirm={() => {
          if (!pendingStatusChange) {
            return;
          }
          if (pendingStatusChange.nextActive) {
            activateMutation.mutate(pendingStatusChange.template.id);
          } else {
            deactivateMutation.mutate(pendingStatusChange.template.id);
          }
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        variant="destructive"
        title="Xác nhận xóa mẫu hệ thống"
        description={`Xóa vĩnh viễn bộ tiêu chí mẫu “${deleteConfirm?.name}” và toàn bộ tiêu chí liên quan? Thao tác này không thể hoàn tác.`}
        confirmText="Xóa mẫu"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (!deleteConfirm) {
            return;
          }
          deleteMutation.mutate(deleteConfirm.id);
        }}
      />

      <ScoringDeleteBlockedModal
        blocked={deleteBlocked}
        onClose={() => setDeleteBlocked(null)}
        onProceedDelete={() => {
          if (!deleteBlocked) {
            return;
          }
          const matched = rawTemplates.find((item) => item.id === deleteBlocked.ruleSetId);
          setDeleteBlocked(null);
          if (matched) {
            setDeleteConfirm(matched);
          }
        }}
      />
    </Page>
  );
}
