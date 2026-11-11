'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  Eye,
  MoreVertical,
  Plus,
  Power,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import {
  activateRuleSet,
  deactivateRuleSet,
  deleteRuleSet,
  listSystemTemplates,
  listSystemTemplatesForManagement,
} from '@/features/scoring/api/scoring.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type { SystemScoringTemplate } from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

import { Page } from './scoring-criteria-subviews';

const TEMPLATE_KIND_LABELS: Record<string, { label: string; className: string }> = {
  ADMISSION: {
    label: 'Xét tuyển',
    className: 'border-blue-200/80 bg-blue-50 text-blue-700',
  },
  PROMOTION: {
    label: 'Sàng lọc',
    className: 'border-purple-200/80 bg-purple-50 text-purple-700',
  },
  COMPLETION: {
    label: 'Tốt nghiệp',
    className: 'border-amber-200/80 bg-amber-50 text-amber-700',
  },
};

type TemplateDisplayStatus = 'PUBLISHED' | 'DRAFT' | 'INACTIVE';

function getTemplateStatus(template: SystemScoringTemplate): TemplateDisplayStatus {
  if (!template.isActive) {
    return 'INACTIVE';
  }
  if (template.latestVersion?.status === 'PUBLISHED') {
    return 'PUBLISHED';
  }
  return 'DRAFT';
}

function getStatusBadgeConfig(status: TemplateDisplayStatus) {
  switch (status) {
    case 'PUBLISHED':
      return {
        label: 'Hoạt động',
        className: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
        dotClassName: 'bg-emerald-500',
      };
    case 'DRAFT':
      return {
        label: 'Bản nháp',
        className: 'border-amber-200/80 bg-amber-50 text-amber-700',
        dotClassName: 'bg-amber-500',
      };
    case 'INACTIVE':
      return {
        label: 'Dừng hoạt động',
        className: 'border-slate-200 bg-slate-100 text-slate-600',
        dotClassName: 'bg-slate-400',
      };
  }
}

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
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    template: SystemScoringTemplate;
    nextActive: boolean;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<SystemScoringTemplate | null>(null);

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

  type TemplateSortField = 'code' | 'name' | 'kind' | 'count' | 'version' | 'status';
  const [sortField, setSortField] = useState<TemplateSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: TemplateSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: TemplateSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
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
      notifyApiError(error, { fallback: 'Không thể xóa mẫu hệ thống.' });
    },
  });

  return (
    <Page>
      {/* Header */}
      <PageHeader
        icon={ClipboardList}
        title="Tiêu chí đánh giá"
        subtitle="Quản lý danh sách và cấu hình các bộ tiêu chí đánh giá Kỹ sư Tài năng"
        actions={
          canManageSystemTemplates ? (
            <Button
              type="button"
              onClick={onCreateSystemTemplate}
              title="Tạo mẫu hệ thống mới"
              aria-label="Tạo mẫu hệ thống mới"
              className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
            >
              <Plus className="size-3.5" />
              <span>Tạo mẫu hệ thống</span>
            </Button>
          ) : null
        }
      />

      {/* Unified Filter Card */}
      <section className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {topNav}
          {isFilterActive && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div
            className={`relative sm:col-span-2 ${canManageSystemTemplates ? 'lg:col-span-6' : 'lg:col-span-9'}`}
          >
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên mẫu, mã mẫu hoặc mô tả..."
              aria-label="Tìm kiếm bộ tiêu chí mẫu"
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
            />
          </div>

          {/* Kind Select */}
          <div className="lg:col-span-3">
            <select
              value={selectedKind}
              onChange={(e) =>
                setSelectedKind(e.target.value as 'ALL' | 'ADMISSION' | 'PROMOTION' | 'COMPLETION')
              }
              aria-label="Lọc theo loại quy trình"
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả loại quy trình</option>
              <option value="ADMISSION">Xét tuyển KSTN</option>
              <option value="PROMOTION">Sàng lọc KSTN</option>
              <option value="COMPLETION">Tốt nghiệp KSTN</option>
            </select>
          </div>

          {/* Status Select (Admin only) */}
          {canManageSystemTemplates && (
            <div className="lg:col-span-3">
              <select
                value={selectedStatus}
                onChange={(e) =>
                  setSelectedStatus(e.target.value as 'ALL' | 'PUBLISHED' | 'DRAFT' | 'INACTIVE')
                }
                aria-label="Lọc theo trạng thái"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PUBLISHED">Đang hoạt động</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="INACTIVE">Dừng hoạt động</option>
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Templates Table */}
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] border-collapse text-left text-xs sm:text-sm">
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th
                  scope="col"
                  onClick={() => handleSort('code')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Mã mẫu {renderSortIcon('code')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Tên bộ tiêu chí mẫu {renderSortIcon('name')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('kind')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Loại quy trình {renderSortIcon('kind')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('count')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Số tiêu chí {renderSortIcon('count')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('version')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Phiên bản {renderSortIcon('version')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('status')}
                  className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
                >
                  Trạng thái {renderSortIcon('status')}
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {isLoading ? (
                <TableRowsSkeleton columns={7} rows={effectivePageSize} />
              ) : filteredTemplates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center">
                    <BookOpen aria-hidden="true" className="text-accent mx-auto size-10" />
                    <h3 className="mt-3 text-base font-semibold text-slate-800">
                      {rawTemplates.length > 0
                        ? 'Không tìm thấy bộ tiêu chí mẫu phù hợp'
                        : 'Chưa có bộ tiêu chí mẫu nào'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {rawTemplates.length > 0
                        ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ danh sách.'
                        : 'Bắt đầu bằng cách tạo bộ tiêu chí mẫu hệ thống đầu tiên.'}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-2">
                      {isFilterActive && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleResetFilters}
                          className="h-9 gap-1.5 text-xs font-semibold"
                        >
                          <RotateCcw className="size-3.5" />
                          Xóa bộ lọc
                        </Button>
                      )}
                      {!isFilterActive && canManageSystemTemplates && (
                        <Button
                          type="button"
                          onClick={onCreateSystemTemplate}
                          className="bg-accent hover:bg-accent-strong h-9 gap-1.5 text-xs text-white"
                        >
                          <Plus className="size-3.5" />
                          Tạo mẫu hệ thống
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                <>
                  {pageTemplates.map((template) => {
                    const status = getTemplateStatus(template);
                    const badgeConfig = getStatusBadgeConfig(status);
                    const kindConfig = TEMPLATE_KIND_LABELS[template.templateKind] ?? {
                      label: 'Tiêu chuẩn',
                      className: 'border-slate-200 bg-slate-100 text-slate-700',
                    };

                    return (
                      <tr
                        key={template.id}
                        onClick={() => onManageSystemTemplate(template.id)}
                        className="bg-surface cursor-pointer transition-colors hover:bg-slate-100/80"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                          {template.templateCode ?? template.id.slice(0, 8)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">{template.name}</div>
                          {template.description && (
                            <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                              {template.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-medium whitespace-nowrap text-slate-700">
                            {kindConfig.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {template.criterionCount ?? 0}
                          </span>{' '}
                          tiêu chí
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          v{template.latestVersion?.versionNumber ?? 1}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-slate-700">
                            <span className={`size-1.5 rounded-full ${badgeConfig.dotClassName}`} />
                            {badgeConfig.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1.5">
                            {canCreate && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => onCreate(template.id)}
                                className="bg-accent hover:bg-accent-strong h-8 gap-1 px-2.5 text-xs text-white"
                              >
                                <Copy className="size-3" />
                                Dùng mẫu
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => onManageSystemTemplate(template.id)}
                              className="h-8 gap-1 px-2.5 text-xs"
                            >
                              <Eye className="size-3" />
                              {canManageSystemTemplates ? 'Quản lý' : 'Xem'}
                            </Button>
                            {canManageSystemTemplates && (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  aria-label={`Tùy chọn mẫu ${template.name}`}
                                  className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                                >
                                  <MoreVertical className="size-4" aria-hidden="true" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent side="bottom" align="end">
                                  <DropdownMenuLabel>Quản lý mẫu</DropdownMenuLabel>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setPendingStatusChange({
                                        template,
                                        nextActive: !template.isActive,
                                      })
                                    }
                                  >
                                    {template.isActive ? (
                                      <>
                                        <Power
                                          className="size-4 text-rose-600"
                                          aria-hidden="true"
                                        />
                                        Dừng hoạt động mẫu
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle2
                                          className="size-4 text-emerald-600"
                                          aria-hidden="true"
                                        />
                                        Kích hoạt mẫu
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    destructive
                                    onClick={() => setDeleteConfirm(template)}
                                  >
                                    <Trash2 className="size-4" aria-hidden="true" />
                                    Xóa mẫu hệ thống
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {sortedTemplates.length > 0 &&
                    Array.from({ length: effectivePageSize - pageTemplates.length }, (_, index) => (
                      <tr key={`empty-row-${index}`} aria-hidden="true">
                        <td colSpan={7} className="h-14 border-t border-slate-100" />
                      </tr>
                    ))}
                </>
              )}
            </tbody>
          </table>
        </div>

        {!isLoading && filteredTemplates.length > 0 && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filteredTemplates.length}
            pageSize={effectivePageSize}
            pageSizeOptions={filteredTemplates.length > 5 ? [5, 10] : [5]}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            itemLabel="bộ tiêu chí"
            variant="bordered"
          />
        )}
      </div>

      {/* Status Change Confirmation Modal */}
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

      {/* Delete Confirmation Modal */}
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
    </Page>
  );
}
