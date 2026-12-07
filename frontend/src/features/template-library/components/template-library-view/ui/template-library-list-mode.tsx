'use client';

import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

import type { TemplateLibraryViewModel } from '../hooks/use-template-library-view';
import {
  formatTemplateScopeLabel,
  getTemplateScopeCategoryLabel,
  getTemplateSortTooltip,
  getTemplateStatusMeta,
  type TemplateSortField,
  TYPE_DESCRIPTIONS,
  TYPE_LABELS,
} from '../lib/template-library-constants';
import { TemplateLibraryActionMenu } from './template-library-action-menu';

export function TemplateLibraryListMode({ vm }: { vm: TemplateLibraryViewModel }) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  const {
    canCopyTemplate,
    canDeleteTemplate,
    canManageTemplate,
    handleSort,
    openCopy,
    openDetail,
    openEdit,
    setArchiving,
    setDeleting,
    setRestoring,
    sortDirection,
    sortField,
    templates,
  } = vm;

  const renderSortIndicator = (field: TemplateSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="size-3.5 shrink-0 opacity-55 transition-opacity group-hover/sort:opacity-100" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="size-3.5 shrink-0 stroke-[2.5]" />
    ) : (
      <ArrowDown className="size-3.5 shrink-0 stroke-[2.5]" />
    );
  };

  return (
    <div
      className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex"
      role="table"
      aria-label="Danh sách mẫu"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[780px]">
          {/* Header tuân thủ màu sắc cấu hình giao diện của người dùng */}
          <div
            role="row"
            className="table-header-brand sticky top-0 z-10 grid grid-cols-[minmax(0,2.2fr)_minmax(120px,1.2fr)_minmax(110px,1.1fr)_minmax(110px,0.85fr)_172px] items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm"
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('name')}
                title={getTemplateSortTooltip('name', 'tên mẫu', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Tên mẫu</span>
                {renderSortIndicator('name')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('type')}
                title={getTemplateSortTooltip('type', 'loại mẫu', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Loại mẫu</span>
                {renderSortIndicator('type')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('scope')}
                title={getTemplateSortTooltip('scope', 'phạm vi', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Phạm vi</span>
                {renderSortIndicator('scope')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('updatedAt')}
                title={getTemplateSortTooltip(
                  'updatedAt',
                  'ngày cập nhật',
                  sortField,
                  sortDirection,
                )}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Cập nhật</span>
                {renderSortIndicator('updatedAt')}
              </button>
            </div>

            <div role="columnheader" className="flex items-center justify-end">
              <span>Thao tác</span>
            </div>
          </div>

          {/* Danh sách hàng dữ liệu phẳng chuẩn Google Drive */}
          <div className="w-full">
            {templates.map((template) => {
              const statusMeta = getTemplateStatusMeta(template.isActive);
              const scopeText = formatTemplateScopeLabel(template);
              const scopeCategoryText = getTemplateScopeCategoryLabel(template.publicationScope);
              const updatedDate = new Date(template.updatedAt).toLocaleDateString('vi-VN');
              const isMenuOpen = openMenuId === template.id;
              const isRowHovered = hoveredRowId === template.id;
              const isSuppressed = suppressedRowId === template.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              return (
                <div
                  key={template.id}
                  role="row"
                  tabIndex={0}
                  onClick={() => openDetail(template)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openDetail(template);
                    }
                  }}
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
                  className="group focus-visible:ring-accent/40 grid min-h-12 cursor-pointer grid-cols-[minmax(0,2.2fr)_minmax(120px,1.2fr)_minmax(110px,1.1fr)_minmax(110px,0.85fr)_172px] items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 outline-none select-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                >
                  {/* Cột 1: Tên mẫu & mô tả */}
                  <div role="cell" className="min-w-0 pr-2">
                    <div className="flex items-start gap-2">
                      <div className="pt-1">
                        <SimpleTooltip content={statusMeta.label}>
                          <span
                            className={`block size-2 shrink-0 rounded-full ${statusMeta.dotClass}`}
                            aria-label={statusMeta.label}
                          />
                        </SimpleTooltip>
                      </div>

                      <div className="min-w-0 flex-1">
                        <SimpleTooltip side="top" align="start" content={template.name}>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openDetail(template);
                            }}
                            className="group-hover:text-accent hover:text-accent focus-visible:ring-accent/40 block max-w-full cursor-pointer truncate rounded-sm text-left text-xs font-semibold text-slate-900 transition-colors outline-none hover:underline focus-visible:ring-2 sm:text-sm dark:text-neutral-100"
                          >
                            {template.name}
                          </button>
                        </SimpleTooltip>

                        <SimpleTooltip
                          side="top"
                          align="start"
                          content={template.description || TYPE_DESCRIPTIONS[template.templateType]}
                        >
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {template.description || TYPE_DESCRIPTIONS[template.templateType]}
                          </div>
                        </SimpleTooltip>
                      </div>
                    </div>
                  </div>

                  {/* Cột 2: Loại mẫu */}
                  <div role="cell" className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                      {TYPE_LABELS[template.templateType]}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                      {statusMeta.label}
                    </div>
                  </div>

                  {/* Cột 3: Phạm vi */}
                  <div role="cell" className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                      {scopeText}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                      {scopeCategoryText}
                    </div>
                  </div>

                  {/* Cột 4: Cập nhật */}
                  <div role="cell" className="min-w-0">
                    <span className="block truncate text-xs font-medium text-slate-600 tabular-nums sm:text-sm dark:text-neutral-300">
                      {updatedDate}
                    </span>
                  </div>

                  {/* Cột 5: Thao tác */}
                  <div role="cell" className="flex items-center justify-end">
                    <div className="flex shrink-0 items-center gap-0.5">
                      <div
                        className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                          isActionsVisible
                            ? 'pointer-events-auto opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        <SimpleTooltip content="Xem chi tiết">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openDetail(template);
                            }}
                            aria-label={`Xem chi tiết mẫu ${template.name}`}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-blue-100/80 hover:text-[#0B57D0] active:bg-blue-200/80 dark:text-neutral-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
                          >
                            <Eye className="size-4" />
                          </button>
                        </SimpleTooltip>

                        {canCopyTemplate(template) && (
                          <SimpleTooltip
                            content={
                              template.templateType === 'CRITERIA'
                                ? 'Tạo bộ tiêu chí từ mẫu'
                                : 'Sao chép mẫu'
                            }
                          >
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openCopy(template);
                              }}
                              aria-label={
                                template.templateType === 'CRITERIA'
                                  ? 'Tạo bộ tiêu chí từ mẫu'
                                  : 'Sao chép mẫu'
                              }
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Copy className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {canManageTemplate(template) && (
                          <SimpleTooltip content="Chỉnh sửa mẫu">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openEdit(template);
                              }}
                              aria-label="Chỉnh sửa mẫu"
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Pencil className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {canManageTemplate(template) &&
                          (template.isActive ? (
                            <SimpleTooltip content="Ẩn mẫu">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setArchiving(template);
                                }}
                                aria-label="Ẩn mẫu"
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-amber-100 hover:text-amber-700 active:bg-amber-200 dark:text-neutral-400 dark:hover:bg-amber-950/60 dark:hover:text-amber-400"
                              >
                                <Archive className="size-4" />
                              </button>
                            </SimpleTooltip>
                          ) : (
                            <SimpleTooltip content="Khôi phục mẫu">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setRestoring(template);
                                }}
                                aria-label="Khôi phục mẫu"
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-700 active:bg-emerald-200 dark:text-emerald-400 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
                              >
                                <RotateCcw className="size-4" />
                              </button>
                            </SimpleTooltip>
                          ))}

                        {canDeleteTemplate && (
                          <SimpleTooltip content="Xóa mẫu">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleting(template);
                              }}
                              aria-label={`Xóa mẫu ${template.name}`}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}
                      </div>

                      <TemplateLibraryActionMenu
                        isOpen={isMenuOpen}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenMenuId(template.id);
                            setSuppressedRowId(null);
                          } else {
                            setOpenMenuId(null);
                            setSuppressedRowId(template.id);
                          }
                        }}
                        template={template}
                        vm={vm}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
