'use client';

import { useState } from 'react';

import {
  MaterialArrowDownwardIcon,
  MaterialArrowUpwardIcon,
  MaterialSwapVertIcon,
} from '@/components/ui/material-icons';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';
import { cn } from '@/lib/utils';

import {
  type ClassStudentSortColumn,
  formatStudentDate,
  getStudentEvaluationChipMeta,
  type SortDirection,
} from '../lib/program-class-helpers';
import { ProgramClassStudentActions } from './program-class-student-actions';

interface ProgramClassStudentTableProps {
  candidateByStudentCodeMap: Map<string, CycleProposalCandidate>;
  canManageStudents: boolean;
  hasOtherClasses: boolean;
  isFetching: boolean;
  onEdit: (student: ClassStudent) => void;
  onInspect: (student: ClassStudent) => void;
  onMove: (student: ClassStudent) => void;
  onRemove: (student: ClassStudent) => void;
  onSort: (column: ClassStudentSortColumn) => void;
  page: number;
  pageLimit: number;
  sortColumn: ClassStudentSortColumn | null;
  sortDirection: SortDirection;
  students: ClassStudent[];
}

function renderSortIndicator(
  column: ClassStudentSortColumn,
  activeColumn: ClassStudentSortColumn | null,
  direction: SortDirection,
) {
  if (activeColumn !== column) {
    return (
      <MaterialSwapVertIcon className="size-3.5 shrink-0 opacity-55 transition-opacity group-hover/sort:opacity-100" />
    );
  }
  return direction === 'asc' ? (
    <MaterialArrowUpwardIcon className="size-3.5 shrink-0" />
  ) : (
    <MaterialArrowDownwardIcon className="size-3.5 shrink-0" />
  );
}

/** Desktop Google Drive M3 list table for class students with sortable columns and hover actions. */
export function ProgramClassStudentTable({
  candidateByStudentCodeMap,
  canManageStudents,
  hasOtherClasses,
  isFetching,
  onEdit,
  onInspect,
  onMove,
  onRemove,
  onSort,
  page,
  pageLimit,
  sortColumn,
  sortDirection,
  students,
}: ProgramClassStudentTableProps) {
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = useState<string | null>(null);

  return (
    <div
      aria-busy={isFetching}
      className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-left text-xs sm:text-sm">
          <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold select-none sm:text-sm">
            <tr>
              <th scope="col" className="w-14 px-4 py-2.5 text-center">
                STT
              </th>
              <th scope="col" className="w-36 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onSort('studentCode')}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Mã SV</span>
                  {renderSortIndicator('studentCode', sortColumn, sortDirection)}
                </button>
              </th>
              <th scope="col" className="min-w-[240px] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onSort('name')}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Họ và tên</span>
                  {renderSortIndicator('name', sortColumn, sortDirection)}
                </button>
              </th>
              <th scope="col" className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onSort('institutionalEmail')}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Email</span>
                  {renderSortIndicator('institutionalEmail', sortColumn, sortDirection)}
                </button>
              </th>
              <th scope="col" className="w-36 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onSort('phone')}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Số điện thoại</span>
                  {renderSortIndicator('phone', sortColumn, sortDirection)}
                </button>
              </th>
              <th scope="col" className="w-32 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => onSort('dateOfBirth')}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Ngày sinh</span>
                  {renderSortIndicator('dateOfBirth', sortColumn, sortDirection)}
                </button>
              </th>
              <th scope="col" className="w-40 px-4 py-2.5 text-right">
                Thao tác
              </th>
            </tr>
          </thead>

          <tbody>
            {students.map((student, idx) => {
              const stt = (page - 1) * pageLimit + idx + 1;
              const hasCandidate = candidateByStudentCodeMap.has(student.studentCode);
              const hasKstnYear = typeof student.currentKstnYear === 'number';
              const evalChip = getStudentEvaluationChipMeta(student.evaluationStatus);
              const dobLabel = formatStudentDate(student.dateOfBirth);
              const isMenuOpen = openMenuId === student.id;
              const isRowHovered = hoveredRowId === student.id;
              const isSuppressed = suppressedRowId === student.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              return (
                <tr
                  key={student.id}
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
                    if (!shouldIgnoreCardActivation(event)) {
                      onInspect(student);
                    }
                  }}
                  onKeyDown={(event) =>
                    handleInteractiveCardKeyDown(event, () => onInspect(student))
                  }
                  className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                >
                  <td className="px-4 py-3 text-center font-medium text-slate-500 tabular-nums dark:text-neutral-400">
                    {stt}
                  </td>

                  <td className="px-4 py-3 font-mono font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onInspect(student);
                      }}
                      className="text-drive-blue cursor-pointer font-mono font-bold hover:underline dark:text-blue-300"
                      title="Xem hồ sơ sinh viên"
                    >
                      {student.studentCode}
                    </button>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <StudentAvatar avatarUrl={student.avatarUrl} name={student.name} size="md" />
                      <div className="min-w-0 flex-1">
                        <p
                          title={student.name}
                          className="group-hover:text-drive-blue truncate leading-5 font-semibold text-slate-900 transition-colors dark:text-neutral-100 dark:group-hover:text-blue-300"
                        >
                          {student.name}
                        </p>
                        {hasKstnYear || evalChip ? (
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            {hasKstnYear ? (
                              <span className="font-medium whitespace-nowrap text-slate-500 dark:text-neutral-400">
                                Năm {student.currentKstnYear}
                              </span>
                            ) : null}
                            {hasKstnYear && evalChip ? (
                              <span
                                aria-hidden="true"
                                className="text-slate-300 dark:text-neutral-600"
                              >
                                ·
                              </span>
                            ) : null}
                            {evalChip ? (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] leading-tight font-medium whitespace-nowrap',
                                  evalChip.badgeClass,
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'size-1.5 shrink-0 rounded-full',
                                    evalChip.dotClass,
                                  )}
                                />
                                <span>{evalChip.label}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </td>

                  <td className="max-w-[240px] px-4 py-3 text-slate-600 dark:text-neutral-300">
                    {student.institutionalEmail ? (
                      <span title={student.institutionalEmail} className="block truncate">
                        {student.institutionalEmail}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic dark:text-neutral-500">
                        Chưa công khai
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-slate-600 tabular-nums dark:text-neutral-300">
                    {student.phone ? (
                      <span>{student.phone}</span>
                    ) : (
                      <span className="text-slate-400 italic dark:text-neutral-500">
                        Chưa công khai
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-slate-600 tabular-nums dark:text-neutral-300">
                    {dobLabel ?? (
                      <span className="text-slate-400 italic dark:text-neutral-500">
                        Chưa công khai
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                    <ProgramClassStudentActions
                      student={student}
                      canManageStudents={canManageStudents}
                      hasCandidate={hasCandidate}
                      hasOtherClasses={hasOtherClasses}
                      isActionsVisible={isActionsVisible}
                      onInspect={onInspect}
                      onEdit={onEdit}
                      onMove={onMove}
                      onRemove={onRemove}
                      onOpenChange={(open) => {
                        if (open) {
                          setOpenMenuId(student.id);
                          setSuppressedRowId(null);
                        } else {
                          setOpenMenuId(null);
                          setSuppressedRowId(student.id);
                        }
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
