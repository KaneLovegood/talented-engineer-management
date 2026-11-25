'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Copy,
  Eye,
  MoreVertical,
  PauseCircle,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { SystemScoringTemplate } from '@/features/scoring/types/scoring.types';

import {
  getTemplateStatus,
  getTemplateStatusMeta,
  TEMPLATE_KIND_LABELS,
  type TemplateSortField,
} from './scoring-criteria-labels';
import { SystemTemplateGridMode } from './system-template-grid-mode';

export { getTemplateStatus, type TemplateSortField };

function renderTemplateSortIndicator(
  field: TemplateSortField,
  activeField: TemplateSortField,
  direction: 'asc' | 'desc',
) {
  if (activeField !== field) {
    return (
      <ArrowUpDown className="size-3.5 shrink-0 opacity-55 transition-opacity group-hover/sort:opacity-100" />
    );
  }
  return direction === 'asc' ? (
    <ArrowUp className="size-3.5 shrink-0 stroke-[2.5]" />
  ) : (
    <ArrowDown className="size-3.5 shrink-0 stroke-[2.5]" />
  );
}

interface SystemTemplateListTableProps {
  canCreate: boolean;
  canManageSystemTemplates: boolean;
  currentPage: number;
  effectivePageSize: number;
  isFilterActive: boolean;
  isLoading: boolean;
  onCreateFromTemplate: (templateId: string) => void;
  onCreateSystemTemplate: () => void;
  onDeleteTemplate: (template: SystemScoringTemplate) => void;
  onManageTemplate: (templateId: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onRequestStatusChange: (template: SystemScoringTemplate, nextActive: boolean) => void;
  onResetFilters: () => void;
  onSort: (field: TemplateSortField) => void;
  pageTemplates: SystemScoringTemplate[];
  rawTotalCount: number;
  sortDirection: 'asc' | 'desc';
  sortField: TemplateSortField;
  totalFilteredCount: number;
  totalPages: number;
  viewMode: ViewMode;
}

export function SystemTemplateListTable({
  canCreate,
  canManageSystemTemplates,
  currentPage,
  effectivePageSize,
  isFilterActive,
  isLoading,
  onCreateFromTemplate,
  onCreateSystemTemplate,
  onDeleteTemplate,
  onManageTemplate,
  onPageChange,
  onPageSizeChange,
  onRequestStatusChange,
  onResetFilters,
  onSort,
  pageTemplates,
  rawTotalCount,
  sortDirection,
  sortField,
  totalFilteredCount,
  totalPages,
  viewMode,
}: SystemTemplateListTableProps) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  if (isLoading && pageTemplates.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full">
          <tbody>
            <TableRowsSkeleton columns={5} rows={effectivePageSize} />
          </tbody>
        </table>
      </div>
    );
  }

  if (totalFilteredCount === 0) {
    const renderEmptyAction = () => {
      if (isFilterActive) {
        return (
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill"
            onClick={onResetFilters}
          >
            <RotateCcw className="size-3.5" />
            <span>Xóa bộ lọc</span>
          </Button>
        );
      }
      if (!canManageSystemTemplates) {
        return null;
      }
      return (
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill"
          onClick={onCreateSystemTemplate}
          className="shadow-2xs"
        >
          <Plus className="size-4" />
          <span>Tạo mẫu hệ thống</span>
        </Button>
      );
    };

    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-8 text-center sm:p-12 dark:border-neutral-700 dark:bg-neutral-900/50">
        <div
          aria-hidden="true"
          className="bg-accent-soft/50 text-accent grid size-14 place-items-center rounded-2xl shadow-2xs"
        >
          <BookOpen className="size-7" />
        </div>
        <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-neutral-100">
          {rawTotalCount > 0
            ? 'Không tìm thấy bộ tiêu chí mẫu phù hợp'
            : 'Chưa có bộ tiêu chí mẫu nào'}
        </h2>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
          {rawTotalCount > 0
            ? 'Thử thay đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ danh sách.'
            : 'Bắt đầu bằng cách tạo bộ tiêu chí mẫu hệ thống đầu tiên.'}
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">{renderEmptyAction()}</div>
      </div>
    );
  }

  const renderDropdownMenu = (template: SystemScoringTemplate, trackRow?: boolean) => (
    <DropdownMenu
      onOpenChange={
        trackRow
          ? (open) => {
              if (open) {
                setOpenMenuId(template.id);
                setSuppressedRowId(null);
              } else {
                setOpenMenuId(null);
                setSuppressedRowId(template.id);
              }
            }
          : undefined
      }
    >
      <DropdownMenuTrigger
        aria-label={`Tùy chọn mẫu ${template.name}`}
        title="Thao tác"
        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end">
        {canCreate && (
          <DropdownMenuItem onClick={() => onCreateFromTemplate(template.id)}>
            <Copy className="size-4" aria-hidden="true" />
            Dùng mẫu
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => onManageTemplate(template.id)}>
          <Eye className="size-4" aria-hidden="true" />
          {canManageSystemTemplates ? 'Quản lý mẫu' : 'Xem chi tiết'}
        </DropdownMenuItem>
        {canManageSystemTemplates && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Quản lý trạng thái</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onRequestStatusChange(template, !template.isActive)}>
              {template.isActive ? (
                <>
                  <PauseCircle className="size-4 text-amber-600" aria-hidden="true" />
                  Dừng hoạt động mẫu
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                  Kích hoạt mẫu
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={() => onDeleteTemplate(template)}>
              <Trash2 className="size-4" aria-hidden="true" />
              Xóa mẫu hệ thống
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1">
      {/* Chế độ lưới */}
      <SystemTemplateGridMode
        onManageTemplate={onManageTemplate}
        pageTemplates={pageTemplates}
        renderActionsMenu={(template) => renderDropdownMenu(template)}
        viewMode={viewMode}
      />

      {/* Chế độ danh sách chuẩn Google Drive */}
      {viewMode === 'list' && (
        <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex">
          <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold select-none sm:text-sm">
                <tr>
                  <th scope="col" className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('name')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Tên bộ tiêu chí mẫu</span>
                      {renderTemplateSortIndicator('name', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[160px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('code')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Mã mẫu</span>
                      {renderTemplateSortIndicator('code', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[170px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('kind')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Loại quy trình</span>
                      {renderTemplateSortIndicator('kind', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[150px] px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSort('count')}
                      className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                    >
                      <span>Số tiêu chí</span>
                      {renderTemplateSortIndicator('count', sortField, sortDirection)}
                    </button>
                  </th>
                  <th scope="col" className="w-[212px] px-4 py-2.5 text-right font-semibold">
                    Thao tác
                  </th>
                </tr>
              </thead>

              <tbody className="w-full">
                {pageTemplates.map((template) => {
                  const status = getTemplateStatus(template);
                  const statusMeta = getTemplateStatusMeta(status);
                  const kindLabel = TEMPLATE_KIND_LABELS[template.templateKind] ?? 'Tiêu chuẩn';
                  const isMenuOpen = openMenuId === template.id;
                  const isRowHovered = hoveredRowId === template.id;
                  const isSuppressed = suppressedRowId === template.id;
                  const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

                  return (
                    <tr
                      key={template.id}
                      tabIndex={0}
                      onMouseEnter={() => {
                        setHoveredRowId(template.id);
                        if (suppressedRowId === template.id) {
                          setSuppressedRowId(null);
                        }
                      }}
                      onMouseLeave={() => {
                        setHoveredRowId((prev) => (prev === template.id ? null : prev));
                        setSuppressedRowId((prev) => (prev === template.id ? null : prev));
                      }}
                      onClick={(event) => {
                        const target = event.target as HTMLElement;
                        if (
                          target.closest(
                            'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                          )
                        ) {
                          return;
                        }
                        onManageTemplate(template.id);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          onManageTemplate(template.id);
                        }
                      }}
                      className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-start gap-2.5">
                          <div className="pt-1.5">
                            <SimpleTooltip content={statusMeta.label}>
                              <span
                                className={`block size-2 shrink-0 rounded-full ${statusMeta.dotClassName}`}
                                aria-label={statusMeta.label}
                              />
                            </SimpleTooltip>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                              {template.name}
                            </div>
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {template.description ||
                                `Phiên bản v${template.latestVersion?.versionNumber ?? 1}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800 dark:text-neutral-200">
                        {template.templateCode ?? template.id.slice(0, 8)}
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {kindLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {statusMeta.label}
                        </div>
                      </td>

                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {template.criterionCount ?? 0} tiêu chí
                        </span>
                        <span className="ml-1.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                          - v{template.latestVersion?.versionNumber ?? 1}
                        </span>
                      </td>

                      <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-0.5 pr-1">
                          <div
                            className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                              isActionsVisible
                                ? 'pointer-events-auto opacity-100'
                                : 'pointer-events-none opacity-0'
                            }`}
                          >
                            {canCreate && (
                              <SimpleTooltip content="Dùng mẫu">
                                <button
                                  type="button"
                                  onClick={() => onCreateFromTemplate(template.id)}
                                  aria-label={`Dùng mẫu ${template.name}`}
                                  className="text-accent flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:hover:bg-neutral-700 dark:hover:text-white"
                                >
                                  <Copy className="size-4" />
                                </button>
                              </SimpleTooltip>
                            )}
                            <SimpleTooltip content={canManageSystemTemplates ? 'Quản lý' : 'Xem'}>
                              <button
                                type="button"
                                onClick={() => onManageTemplate(template.id)}
                                aria-label={`Xem ${template.name}`}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <Eye className="size-4" />
                              </button>
                            </SimpleTooltip>
                            {canManageSystemTemplates && (
                              <>
                                <SimpleTooltip
                                  content={
                                    template.isActive ? 'Dừng hoạt động mẫu' : 'Kích hoạt mẫu'
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRequestStatusChange(template, !template.isActive)
                                    }
                                    aria-label={
                                      template.isActive
                                        ? `Dừng hoạt động mẫu ${template.name}`
                                        : `Kích hoạt mẫu ${template.name}`
                                    }
                                    className={`flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                                      template.isActive
                                        ? 'text-amber-600 hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:hover:bg-amber-950/60'
                                        : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:text-emerald-400 dark:hover:bg-emerald-950/60'
                                    }`}
                                  >
                                    {template.isActive ? (
                                      <PauseCircle className="size-4" />
                                    ) : (
                                      <CheckCircle2 className="size-4" />
                                    )}
                                  </button>
                                </SimpleTooltip>
                                <SimpleTooltip content="Xóa mẫu hệ thống">
                                  <button
                                    type="button"
                                    onClick={() => onDeleteTemplate(template)}
                                    aria-label={`Xóa mẫu hệ thống ${template.name}`}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </SimpleTooltip>
                              </>
                            )}
                          </div>

                          {renderDropdownMenu(template, true)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-2 shrink-0 pt-1">
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          totalItems={totalFilteredCount}
          pageSize={effectivePageSize}
          pageSizeOptions={totalFilteredCount > 5 ? [5, 10] : [5]}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          itemLabel="bộ tiêu chí"
          variant="default"
        />
      </div>
    </div>
  );
}
