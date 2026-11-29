'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { Lecturer } from '@/features/departments/types/departments.types';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

import {
  formatLecturerUnitDisplay,
  getLecturerSortTooltip,
  getLecturerStatusMeta,
  type LecturerSortField,
} from '../lib/lecturers-view-constants';
import { FacultyLecturersActionMenu } from './faculty-lecturers-action-menu';

interface FacultyLecturersListModeProps {
  canUpdateAccountPermissions: boolean;
  canUpdateCoordinator: boolean;
  coordinatorsById: Map<string, CoordinatorDelegation>;
  facultyNameMap: Map<string, string>;
  getRoleLabel: (roleCode: string) => string;
  hasActionColumn: boolean;
  lecturers: Lecturer[];
  majorNameMap: Map<string, string>;
  onAssignCoordinator: (coordinator: CoordinatorDelegation) => void;
  onEditRole: (lecturer: Lecturer) => void;
  onSort: (field: LecturerSortField) => void;
  sortDirection: 'asc' | 'desc';
  sortField: LecturerSortField;
}

export function FacultyLecturersListMode({
  canUpdateAccountPermissions,
  canUpdateCoordinator,
  coordinatorsById,
  facultyNameMap,
  getRoleLabel,
  hasActionColumn,
  lecturers,
  majorNameMap,
  onAssignCoordinator,
  onEditRole,
  onSort,
  sortDirection,
  sortField,
}: FacultyLecturersListModeProps) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  const gridColsClass = hasActionColumn
    ? 'grid-cols-[minmax(0,2.2fr)_minmax(108px,0.95fr)_minmax(0,1.35fr)_minmax(0,1.45fr)_132px]'
    : 'grid-cols-[minmax(0,2.2fr)_minmax(112px,0.95fr)_minmax(0,1.35fr)_minmax(0,1.5fr)]';

  const renderSortIndicator = (field: LecturerSortField) => {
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
      aria-label="Danh sách cán bộ, giảng viên"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[760px]">
          <div
            role="row"
            className={`table-header-brand sticky top-0 z-10 grid ${gridColsClass} items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm`}
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('name')}
                title={getLecturerSortTooltip('name', 'họ và tên', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Giảng viên</span>
                {renderSortIndicator('name')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('code')}
                title={getLecturerSortTooltip('code', 'mã giảng viên', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Mã giảng viên</span>
                {renderSortIndicator('code')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('role')}
                title={getLecturerSortTooltip('role', 'vai trò', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Vai trò</span>
                {renderSortIndicator('role')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('major')}
                title={getLecturerSortTooltip('major', 'đơn vị', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Đơn vị</span>
                {renderSortIndicator('major')}
              </button>
            </div>

            {hasActionColumn && (
              <div role="columnheader" className="flex items-center justify-end">
                <span>Thao tác</span>
              </div>
            )}
          </div>

          <div className="w-full">
            {lecturers.map((lec) => {
              const statusMeta = getLecturerStatusMeta(lec.status);
              const roleLabel = getRoleLabel(lec.role);
              const unit = formatLecturerUnitDisplay(lec, facultyNameMap, majorNameMap);
              const showAssignCoordinator =
                canUpdateCoordinator && lec.role === 'KSTN_PROGRAM_COORDINATOR';
              const coordinator = coordinatorsById.get(lec.id);
              const hasRowAction = canUpdateAccountPermissions || showAssignCoordinator;
              const isInteractive =
                canUpdateAccountPermissions || (showAssignCoordinator && Boolean(coordinator));

              const isMenuOpen = openMenuId === lec.id;
              const isRowHovered = hoveredRowId === lec.id;
              const isSuppressed = suppressedRowId === lec.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              const activateRow = () => {
                if (canUpdateAccountPermissions) {
                  onEditRole(lec);
                } else if (showAssignCoordinator && coordinator) {
                  onAssignCoordinator(coordinator);
                }
              };

              return (
                <div
                  key={lec.id}
                  role="row"
                  tabIndex={isInteractive ? 0 : undefined}
                  onMouseEnter={() => {
                    setHoveredRowId(lec.id);
                    if (suppressedRowId === lec.id) {
                      setSuppressedRowId(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredRowId((prev) => (prev === lec.id ? null : prev));
                    setSuppressedRowId((prev) => (prev === lec.id ? null : prev));
                  }}
                  onClick={(event) => {
                    if (!isInteractive) {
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
                    activateRow();
                  }}
                  onKeyDown={(event) => {
                    if (!isInteractive || event.key !== 'Enter') {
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
                    activateRow();
                  }}
                  className={`group focus-visible:ring-accent/40 grid min-h-12 ${gridColsClass} items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 outline-none select-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70 ${
                    isInteractive ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Cột 1: Giảng viên (chấm trạng thái + tên + email) */}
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
                        <SimpleTooltip side="top" align="start" content={lec.name}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {lec.name}
                          </div>
                        </SimpleTooltip>
                        <SimpleTooltip side="top" align="start" content={lec.email || undefined}>
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {lec.email || '—'}
                          </div>
                        </SimpleTooltip>
                      </div>
                    </div>
                  </div>

                  {/* Cột 2: Mã giảng viên */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`Mã giảng viên: ${lec.institutionalCode || '—'}`}
                    >
                      <span className="block truncate font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                        {lec.institutionalCode || '—'}
                      </span>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 3: Vai trò & Trạng thái */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`${roleLabel} • ${statusMeta.label}`}
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {roleLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {statusMeta.label}
                        </div>
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 4: Đơn vị */}
                  <div role="cell" className="min-w-0">
                    {unit.isUnassigned ? (
                      <span className="block truncate text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
                        Chưa gán đơn vị
                      </span>
                    ) : (
                      <SimpleTooltip
                        side="top"
                        align="start"
                        content={
                          <div className="flex flex-col gap-0.5 text-left">
                            {unit.tooltipItems.map((label, index) => (
                              <span
                                key={`${lec.id}-unit-${index}`}
                                className={
                                  index === 0
                                    ? 'font-semibold text-white'
                                    : 'text-xs text-slate-300'
                                }
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        }
                      >
                        <div className="inline-block max-w-full">
                          <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                            {unit.primary}
                          </div>
                          {unit.secondary && (
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {unit.secondary}
                            </div>
                          )}
                        </div>
                      </SimpleTooltip>
                    )}
                  </div>

                  {/* Cột 5: Thao tác */}
                  {hasActionColumn && (
                    <div role="cell" className="flex items-center justify-end">
                      {!hasRowAction ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <div
                            className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                              isActionsVisible
                                ? 'pointer-events-auto opacity-100'
                                : 'pointer-events-none opacity-0'
                            }`}
                          >
                            {showAssignCoordinator &&
                              (coordinator ? (
                                <SimpleTooltip
                                  content={`Phân công chương trình & tiêu chí (${lec.name})`}
                                >
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      onAssignCoordinator(coordinator);
                                    }}
                                    aria-label={`Phân công chương trình cho ${lec.name}`}
                                    className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                                  >
                                    <SlidersHorizontal className="size-4" aria-hidden="true" />
                                  </button>
                                </SimpleTooltip>
                              ) : (
                                <SimpleTooltip content="Đang tải hoặc chưa có thông tin điều phối viên">
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    aria-disabled="true"
                                    aria-label={`Chưa sẵn sàng phân công cho ${lec.name}`}
                                    onClick={(event) => event.stopPropagation()}
                                    onKeyDown={(event) => event.stopPropagation()}
                                    className="inline-flex cursor-not-allowed items-center justify-center"
                                  >
                                    <span className="pointer-events-none flex size-8 items-center justify-center rounded-full text-slate-400 opacity-40 dark:text-neutral-500">
                                      <SlidersHorizontal className="size-4" aria-hidden="true" />
                                    </span>
                                  </span>
                                </SimpleTooltip>
                              ))}

                            {canUpdateAccountPermissions && (
                              <SimpleTooltip content={`Phân quyền trực tiếp (${lec.name})`}>
                                <button
                                  type="button"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onEditRole(lec);
                                  }}
                                  aria-label={`Phân quyền trực tiếp cho ${lec.name}`}
                                  className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                                >
                                  <ShieldCheck className="size-4" aria-hidden="true" />
                                </button>
                              </SimpleTooltip>
                            )}
                          </div>

                          <FacultyLecturersActionMenu
                            canUpdateAccountPermissions={canUpdateAccountPermissions}
                            canUpdateCoordinator={canUpdateCoordinator}
                            coordinator={coordinator}
                            isOpen={isMenuOpen}
                            lecturer={lec}
                            onAssignCoordinator={onAssignCoordinator}
                            onEditRole={onEditRole}
                            onOpenChange={(open) => {
                              if (open) {
                                setOpenMenuId(lec.id);
                                setSuppressedRowId(null);
                              } else {
                                setOpenMenuId(null);
                                setSuppressedRowId(lec.id);
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
