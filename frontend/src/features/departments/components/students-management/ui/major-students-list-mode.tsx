'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Eye, Pencil, Trash2 } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { formatStudentCohort } from '@/features/departments/components/major-students-table';
import type { Student } from '@/features/departments/types/departments.types';

import {
  formatStudentDob,
  getStudentSortTooltip,
  getStudentStatusMeta,
  type MajorStudentSortField,
  resolveStudentUnitDisplay,
} from '../lib/students-view-constants';
import { MajorStudentsActionMenu } from './major-students-action-menu';

interface MajorStudentsListModeProps {
  canDeleteStudent: (student: Student) => boolean;
  canEditStudent: (student: Student) => boolean;
  facultyNameMap: Map<string, string>;
  majorNameMap: Map<string, string>;
  onDelete: (student: Student) => void;
  onEdit: (student: Student) => void;
  onSort: (field: MajorStudentSortField) => void;
  onView: (student: Student) => void;
  sortDirection: 'asc' | 'desc';
  sortField: MajorStudentSortField;
  students: Student[];
}

export function MajorStudentsListMode({
  canDeleteStudent,
  canEditStudent,
  facultyNameMap,
  majorNameMap,
  onDelete,
  onEdit,
  onSort,
  onView,
  sortDirection,
  sortField,
  students,
}: MajorStudentsListModeProps) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  const gridColsClass =
    'grid-cols-[minmax(0,2.1fr)_minmax(112px,0.95fr)_minmax(116px,1.1fr)_minmax(132px,1.45fr)_minmax(120px,1.05fr)_136px]';

  const renderSortIndicator = (field: MajorStudentSortField) => {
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
      aria-label="Danh sách sinh viên theo ngành"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[900px]">
          <div
            role="row"
            className={`table-header-brand sticky top-0 z-10 grid ${gridColsClass} items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm`}
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('fullName')}
                title={getStudentSortTooltip('fullName', 'họ và tên', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Sinh viên</span>
                {renderSortIndicator('fullName')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('studentCode')}
                title={getStudentSortTooltip(
                  'studentCode',
                  'mã sinh viên',
                  sortField,
                  sortDirection,
                )}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>MSSV</span>
                {renderSortIndicator('studentCode')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('cohort')}
                title={getStudentSortTooltip('cohort', 'khóa và lớp', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Khóa & Lớp</span>
                {renderSortIndicator('cohort')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('major')}
                title={getStudentSortTooltip('major', 'ngành và khoa', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Ngành & Khoa</span>
                {renderSortIndicator('major')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => onSort('dateOfBirth')}
                title={getStudentSortTooltip('dateOfBirth', 'ngày sinh', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Liên hệ</span>
                {renderSortIndicator('dateOfBirth')}
              </button>
            </div>

            <div role="columnheader" className="flex items-center justify-end">
              <span>Thao tác</span>
            </div>
          </div>

          <div className="w-full">
            {students.map((student) => {
              const statusMeta = getStudentStatusMeta(student.status);
              const cohortLabel = formatStudentCohort(student);
              const unit = resolveStudentUnitDisplay(student, facultyNameMap, majorNameMap);
              const dobLabel = formatStudentDob(student.dateOfBirth);
              const canEdit = canEditStudent(student);
              const canDelete = canDeleteStudent(student);
              const isMenuOpen = openMenuId === student.id;
              const isRowHovered = hoveredRowId === student.id;
              const isSuppressed = suppressedRowId === student.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              return (
                <div
                  key={student.id}
                  role="row"
                  tabIndex={0}
                  onMouseEnter={() => {
                    setHoveredRowId(student.id);
                    if (suppressedRowId === student.id) {
                      setSuppressedRowId(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredRowId((prev) => (prev === student.id ? null : prev));
                    setSuppressedRowId((prev) => (prev === student.id ? null : prev));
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
                    onView(student);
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
                    onView(student);
                  }}
                  className={`group focus-visible:ring-accent/40 grid min-h-12 ${gridColsClass} cursor-pointer items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 outline-none select-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70`}
                >
                  {/* Cột 1: Sinh viên (chấm trạng thái + họ tên + email) */}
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
                        <SimpleTooltip side="top" align="start" content={student.fullName}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {student.fullName}
                          </div>
                        </SimpleTooltip>
                        <SimpleTooltip
                          side="top"
                          align="start"
                          content={student.email || undefined}
                        >
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {student.email || student.placeOfBirth || '—'}
                          </div>
                        </SimpleTooltip>
                      </div>
                    </div>
                  </div>

                  {/* Cột 2: MSSV */}
                  <div role="cell" className="min-w-0">
                    <span className="block truncate font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                      {student.studentCode}
                    </span>
                  </div>

                  {/* Cột 3: Khóa & Lớp */}
                  <div role="cell" className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                      {cohortLabel}
                    </div>
                    <div className="truncate font-mono text-xs text-slate-500 dark:text-neutral-400">
                      {student.className || 'Chưa cập nhật lớp'}
                    </div>
                  </div>

                  {/* Cột 4: Ngành & Khoa */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={
                        <div className="flex flex-col gap-0.5 text-left">
                          <span className="font-semibold text-white">{unit.primary}</span>
                          {unit.secondary ? (
                            <span className="text-xs text-slate-300">{unit.secondary}</span>
                          ) : null}
                        </div>
                      }
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {unit.primary}
                        </div>
                        {unit.secondary ? (
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {unit.secondary}
                          </div>
                        ) : null}
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 5: Số điện thoại & Ngày sinh */}
                  <div role="cell" className="min-w-0">
                    <div className="truncate text-xs font-medium text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                      {student.phone || '—'}
                    </div>
                    <div className="truncate text-xs text-slate-500 tabular-nums dark:text-neutral-400">
                      {dobLabel}
                    </div>
                  </div>

                  {/* Cột 6: Thao tác */}
                  <div role="cell" className="flex items-center justify-end">
                    <div className="flex shrink-0 items-center gap-0.5">
                      <div
                        className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                          isActionsVisible
                            ? 'pointer-events-auto opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        <SimpleTooltip content="Xem thông tin">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              onView(student);
                            }}
                            aria-label={`Xem thông tin sinh viên ${student.fullName}`}
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </button>
                        </SimpleTooltip>

                        {canEdit ? (
                          <SimpleTooltip content="Chỉnh sửa sinh viên">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onEdit(student);
                              }}
                              aria-label={`Chỉnh sửa sinh viên ${student.fullName}`}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        ) : null}

                        {canDelete ? (
                          <SimpleTooltip content="Xóa sinh viên">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onDelete(student);
                              }}
                              aria-label={`Xóa sinh viên ${student.fullName}`}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        ) : null}
                      </div>

                      <MajorStudentsActionMenu
                        canDelete={canDelete}
                        canEdit={canEdit}
                        isOpen={isMenuOpen}
                        onDelete={onDelete}
                        onEdit={onEdit}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenMenuId(student.id);
                            setSuppressedRowId(null);
                          } else {
                            setOpenMenuId(null);
                            setSuppressedRowId(student.id);
                          }
                        }}
                        onView={onView}
                        student={student}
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
