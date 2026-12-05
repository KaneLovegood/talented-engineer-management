'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil, Trash2 } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { Faculty, Major } from '@/features/departments/types/departments.types';

import {
  type FacultySortField,
  formatFacultyMajorsDisplay,
  getFacultySortTooltip,
  getFacultyStatusMeta,
} from '../lib/faculties-view-constants';
import { FacultiesActionMenu } from './faculties-action-menu';

interface FacultiesListModeProps {
  canDelete?: boolean;
  canManage: boolean;
  canManageMajors: boolean;
  faculties: Faculty[];
  majorsByFaculty: Map<string, Major[]>;
  onDelete: (faculty: Faculty) => void;
  onEdit: (faculty: Faculty) => void;
  onSort: (field: FacultySortField) => void;
  onViewDetail: (faculty: Faculty) => void;
  sortDirection: 'asc' | 'desc';
  sortField: FacultySortField;
}

export function FacultiesListMode({
  canDelete,
  canManage,
  canManageMajors,
  faculties,
  majorsByFaculty,
  onDelete,
  onEdit,
  onSort,
  onViewDetail,
  sortDirection,
  sortField,
}: FacultiesListModeProps) {
  const canDeleteFaculty = canDelete ?? canManage;
  const [hoveredCode, setHoveredCode] = React.useState<string | null>(null);
  const [openMenuCode, setOpenMenuCode] = React.useState<string | null>(null);
  const [suppressedCode, setSuppressedCode] = React.useState<string | null>(null);

  const renderSortIndicator = (field: FacultySortField) => {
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
      aria-label="Danh sách khoa"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[720px]">
          <div
            role="row"
            className="table-header-brand sticky top-0 z-10 grid grid-cols-[minmax(0,2.3fr)_minmax(108px,0.9fr)_minmax(156px,1.5fr)_156px] items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm"
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('name')}
                title={getFacultySortTooltip('name', 'tên khoa', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Tên khoa</span>
                {renderSortIndicator('name')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('code')}
                title={getFacultySortTooltip('code', 'mã khoa', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Mã khoa</span>
                {renderSortIndicator('code')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('majorCount')}
                title={getFacultySortTooltip(
                  'majorCount',
                  'số ngành trực thuộc',
                  sortField,
                  sortDirection,
                )}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Ngành trực thuộc</span>
                {renderSortIndicator('majorCount')}
              </button>
            </div>

            <div role="columnheader" className="flex items-center justify-end">
              <span>Thao tác</span>
            </div>
          </div>

          <div className="w-full">
            {faculties.map((faculty) => {
              const statusMeta = getFacultyStatusMeta(faculty.isActive);
              const facultyMajors = majorsByFaculty.get(faculty.code) ?? [];
              const majorsInfo = formatFacultyMajorsDisplay(facultyMajors);

              const isMenuOpen = openMenuCode === faculty.code;
              const isRowHovered = hoveredCode === faculty.code;
              const isSuppressed = suppressedCode === faculty.code;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              return (
                <div
                  key={faculty.code}
                  role="row"
                  tabIndex={0}
                  onMouseEnter={() => {
                    setHoveredCode(faculty.code);
                    if (suppressedCode === faculty.code) {
                      setSuppressedCode(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredCode((prev) => (prev === faculty.code ? null : prev));
                    setSuppressedCode((prev) => (prev === faculty.code ? null : prev));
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
                    onViewDetail(faculty);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') {
                      return;
                    }
                    const target = event.target as HTMLElement;
                    if (
                      target.closest(
                        'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                      )
                    ) {
                      return;
                    }
                    onViewDetail(faculty);
                  }}
                  className="group focus-visible:ring-accent/40 grid min-h-12 cursor-pointer grid-cols-[minmax(0,2.3fr)_minmax(108px,0.9fr)_minmax(156px,1.5fr)_156px] items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 outline-none select-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                >
                  {/* Cột 1: Tên khoa & trạng thái */}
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
                        <SimpleTooltip side="top" align="start" content={faculty.name}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {faculty.name}
                          </div>
                        </SimpleTooltip>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {statusMeta.label}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cột 2: Mã khoa */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip side="top" align="start" content={`Mã khoa: ${faculty.code}`}>
                      <span className="block truncate font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                        {faculty.code}
                      </span>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 3: Ngành trực thuộc */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={
                        <div className="flex flex-col gap-0.5 text-left">
                          {majorsInfo.tooltipItems.map((label, index) => (
                            <span
                              key={`${faculty.code}-major-${index}`}
                              className={
                                index === 0 ? 'font-semibold text-white' : 'text-xs text-slate-300'
                              }
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      }
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                          {majorsInfo.countLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {majorsInfo.preview}
                        </div>
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 4: Thao tác */}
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
                              onViewDetail(faculty);
                            }}
                            aria-label={`Xem chi tiết khoa ${faculty.name}`}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </button>
                        </SimpleTooltip>

                        {(canManage || canManageMajors) && (
                          <SimpleTooltip
                            content={
                              canManage ? 'Chỉnh sửa khoa & ngành' : 'Quản lý ngành trực thuộc'
                            }
                          >
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onEdit(faculty);
                              }}
                              aria-label={
                                canManage
                                  ? `Chỉnh sửa khoa ${faculty.name}`
                                  : `Quản lý ngành của khoa ${faculty.name}`
                              }
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {canDeleteFaculty && (
                          <SimpleTooltip content="Xóa khoa">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onDelete(faculty);
                              }}
                              aria-label={`Xóa khoa ${faculty.name}`}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        )}
                      </div>

                      <FacultiesActionMenu
                        canDelete={canDelete}
                        canManage={canManage}
                        canManageMajors={canManageMajors}
                        faculty={faculty}
                        isOpen={isMenuOpen}
                        onDelete={onDelete}
                        onEdit={onEdit}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenMenuCode(faculty.code);
                            setSuppressedCode(null);
                          } else {
                            setOpenMenuCode(null);
                            setSuppressedCode(faculty.code);
                          }
                        }}
                        onViewDetail={onViewDetail}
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
