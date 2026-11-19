'use client';

import {
  ArrowUpDown,
  Building2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import React, { useRef } from 'react';

import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

import type { Lecturer } from '../types/departments.types';

export type LecturerSortField = 'code' | 'name' | 'email' | 'faculty' | 'major' | 'role' | 'status';

interface FacultyLecturersTableProps {
  canUpdateAccountPermissions: boolean;
  canUpdateCoordinator: boolean;
  coordinatorsById: Map<string, CoordinatorDelegation>;
  getRoleLabel: (roleCode: string) => string;
  hasActionColumn: boolean;
  isFetching: boolean;
  isLoading: boolean;
  onAssignCoordinator: (coordinator: CoordinatorDelegation) => void;
  onEditRole: (lecturer: Lecturer) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSort: (field: LecturerSortField) => void;
  page: number;
  pageSize: number;
  pagination?: {
    total: number;
    totalPages: number;
  };
  sortDirection: 'asc' | 'desc';
  sortField: LecturerSortField;
  sortedLecturers: Lecturer[];
}

export function FacultyLecturersTable({
  canUpdateAccountPermissions,
  canUpdateCoordinator,
  coordinatorsById,
  getRoleLabel,
  hasActionColumn,
  isFetching,
  isLoading,
  onAssignCoordinator,
  onEditRole,
  onPageChange,
  onPageSizeChange,
  onSort,
  page,
  pageSize,
  pagination,
  sortDirection,
  sortField,
  sortedLecturers,
}: FacultyLecturersTableProps) {
  const tableScrollerRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startScrollLeft: number;
  } | null>(null);

  const renderSortIcon = (field: LecturerSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="text-fg-subtle group-hover:text-fg-muted ml-1 inline size-3" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  return (
    <div className="border-line bg-surface relative overflow-hidden rounded-2xl border">
      <div
        ref={tableScrollerRef}
        className="cursor-grab touch-pan-x overflow-x-auto active:cursor-grabbing"
        role="region"
        aria-label="Bảng cán bộ, giảng viên. Kéo để xem các cột bên phải."
        tabIndex={0}
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            (event.target as HTMLElement).closest('button, a, input, select, th')
          ) {
            return;
          }
          dragStateRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startScrollLeft: event.currentTarget.scrollLeft,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const drag = dragStateRef.current;
          if (!drag || drag.pointerId !== event.pointerId) {
            return;
          }
          if (Math.abs(event.clientX - drag.startX) > 3) {
            event.preventDefault();
            event.currentTarget.style.userSelect = 'none';
            event.currentTarget.scrollLeft = drag.startScrollLeft - (event.clientX - drag.startX);
          }
        }}
        onPointerUp={(event) => {
          if (dragStateRef.current?.pointerId === event.pointerId) {
            dragStateRef.current = null;
            event.currentTarget.style.userSelect = '';
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => {
          dragStateRef.current = null;
          if (tableScrollerRef.current) {
            tableScrollerRef.current.style.userSelect = '';
          }
        }}
        onKeyDown={(event) => {
          if (
            tableScrollerRef.current &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
          ) {
            event.preventDefault();
            tableScrollerRef.current.scrollLeft += event.key === 'ArrowRight' ? 96 : -96;
          }
        }}
      >
        <table
          aria-busy={isFetching}
          className="w-full min-w-[1080px] border-collapse text-left text-[13px]"
        >
          <thead className="table-header-brand border-line bg-surface-2 text-fg-muted border-b text-xs font-semibold">
            <tr>
              <th className="w-12 px-4 py-2.5 text-center">STT</th>
              <th
                scope="col"
                onClick={() => onSort('code')}
                className="hover:bg-surface-3 group w-36 cursor-pointer px-4 py-2.5 select-none"
              >
                Mã Giảng Viên {renderSortIcon('code')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('name')}
                className="hover:bg-surface-3 group min-w-44 cursor-pointer px-4 py-2.5 select-none"
              >
                Họ và Tên {renderSortIcon('name')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('email')}
                className="hover:bg-surface-3 group min-w-52 cursor-pointer px-4 py-2.5 select-none"
              >
                Email {renderSortIcon('email')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('major')}
                className="hover:bg-surface-3 group min-w-40 cursor-pointer px-4 py-2.5 text-left select-none"
              >
                Đơn vị {renderSortIcon('major')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('role')}
                className="hover:bg-surface-3 group min-w-52 cursor-pointer px-4 py-2.5 select-none"
              >
                Vai trò hệ thống {renderSortIcon('role')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('status')}
                className="hover:bg-surface-3 group w-32 cursor-pointer px-4 py-2.5 text-center whitespace-nowrap select-none"
              >
                Trạng thái {renderSortIcon('status')}
              </th>
              {hasActionColumn && (
                <th className="w-24 min-w-[96px] px-4 py-2.5 text-right whitespace-nowrap">
                  Thao tác
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {isLoading ? (
              <TableRowsSkeleton columns={hasActionColumn ? 8 : 7} rows={6} />
            ) : sortedLecturers.length === 0 ? (
              <tr>
                <td
                  colSpan={hasActionColumn ? 8 : 7}
                  className="text-fg-muted py-12 text-center text-sm"
                >
                  Không tìm thấy cán bộ, giảng viên nào phù hợp
                </td>
              </tr>
            ) : (
              sortedLecturers.map((lec, idx) => (
                <tr key={lec.id} className="hover:bg-surface-2 transition-colors">
                  <td className="text-fg-muted px-4 py-3.5 text-center text-xs tabular-nums">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="text-fg px-4 py-3.5 font-mono text-xs font-semibold">
                    {lec.institutionalCode || '-'}
                  </td>
                  <td className="text-fg px-4 py-3.5 text-[13px] font-semibold">{lec.name}</td>
                  <td className="text-fg-muted px-4 py-3.5 text-[13px]">{lec.email || '-'}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex min-w-32 items-center gap-3 text-xs">
                      <span
                        className="text-fg-muted inline-flex min-w-12 items-center gap-1.5"
                        title={`Khoa: ${lec.facultyCodes.join(', ') || 'Chưa gán'}`}
                      >
                        <Building2
                          className="text-fg-subtle size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-fg truncate font-mono font-medium">
                          <span className="sr-only">Khoa </span>
                          {lec.facultyCodes.length > 0 ? lec.facultyCodes.join(', ') : '—'}
                        </span>
                      </span>
                      <span className="bg-line h-4 w-px shrink-0" aria-hidden="true" />
                      <span
                        className="text-fg-muted inline-flex min-w-12 items-center gap-1.5"
                        title={`Ngành: ${lec.majorCodes.join(', ') || 'Chưa gán'}`}
                      >
                        <GraduationCap
                          className="text-fg-subtle size-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-fg truncate font-mono font-medium">
                          <span className="sr-only">Ngành </span>
                          {lec.majorCodes.length > 0 ? lec.majorCodes.join(', ') : '—'}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className="border-line bg-surface-2/70 text-fg inline-flex max-w-56 items-center gap-2 rounded-lg border px-2 py-1 text-xs font-medium"
                      title={getRoleLabel(lec.role)}
                    >
                      <span className="bg-accent-soft text-accent grid size-6 shrink-0 place-items-center rounded-md">
                        <ShieldCheck className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{getRoleLabel(lec.role)}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    {lec.status === 'ACTIVE' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300">
                        <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                        Hoạt động
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-rose-700 dark:border-rose-800/40 dark:bg-rose-950/30 dark:text-rose-300">
                        <span className="size-1.5 shrink-0 rounded-full bg-rose-500" />
                        Đã khóa
                      </span>
                    )}
                  </td>
                  {(canUpdateAccountPermissions || canUpdateCoordinator) && (
                    <td className="w-24 min-w-[96px] px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {canUpdateCoordinator && lec.role === 'KSTN_PROGRAM_COORDINATOR' && (
                          <SimpleTooltip
                            content={`Phân công chương trình & tiêu chí (${lec.name})`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const coordinator = coordinatorsById.get(lec.id);
                                if (coordinator) {
                                  onAssignCoordinator(coordinator);
                                }
                              }}
                              disabled={!coordinatorsById.has(lec.id)}
                              title={`Phân công chương trình cho ${lec.name}`}
                              aria-label={`Phân công chương trình cho ${lec.name}`}
                              className="text-fg-muted hover:text-accent hover:bg-accent-soft focus-visible:ring-accent/40 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-35"
                            >
                              <SlidersHorizontal className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        )}
                        {canUpdateAccountPermissions && (
                          <SimpleTooltip content={`Phân quyền trực tiếp (${lec.name})`}>
                            <button
                              type="button"
                              onClick={() => onEditRole(lec)}
                              title={`Phân quyền trực tiếp cho ${lec.name}`}
                              aria-label={`Phân quyền trực tiếp cho ${lec.name}`}
                              className="text-fg-muted hover:text-accent hover:bg-accent-soft focus-visible:ring-accent/40 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
                            >
                              <ShieldCheck className="size-4" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemLabel="cán bộ, giảng viên"
          pageSize={pageSize}
          pageSizeOptions={[5, 10]}
          onPageSizeChange={onPageSizeChange}
          onPageChange={onPageChange}
          className="border-line border-t px-4 py-3"
        />
      )}
    </div>
  );
}
