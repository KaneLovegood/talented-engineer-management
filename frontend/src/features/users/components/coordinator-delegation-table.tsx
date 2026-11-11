'use client';

import { Edit2, Mail, Trash2, Users } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import { getMajorDisplayName } from '../lib/major-display';
import type { CoordinatorDelegation, UserStatus } from '../types/users.types';
import { CoordinatorProgramsModal } from './coordinator-programs-modal';

export type CoordinatorSortField = 'code' | 'name' | 'major' | 'program' | 'status';

interface CoordinatorDelegationTableProps {
  canDeleteCoordinator: boolean;
  canUpdateCoordinator: boolean;
  coordinators: CoordinatorDelegation[];
  hasActiveFilters: boolean;
  isLoading: boolean;
  majors?: Array<{ code: string; name: string }>;
  onAssign: (coordinator: CoordinatorDelegation) => void;
  onResetFilters: () => void;
  onRevoke: (coordinator: CoordinatorDelegation) => void;
  onSort: (field: CoordinatorSortField) => void;
  renderSortIcon: (field: CoordinatorSortField) => React.ReactNode;
  totalCoordinatorsCount: number;
}

function getCoordinatorStatusMeta(status?: UserStatus) {
  switch (status) {
    case 'ACTIVE':
      return {
        className: 'bg-emerald-500',
        label: 'Hoạt động',
      };
    case 'BUSY':
      return {
        className: 'bg-rose-500',
        label: 'Đang bận',
      };
    case 'DISABLED':
    default:
      return {
        className: 'bg-slate-400',
        label: 'Ngưng hoạt động',
      };
  }
}

export function CoordinatorDelegationTable({
  canDeleteCoordinator,
  canUpdateCoordinator,
  coordinators,
  hasActiveFilters,
  isLoading,
  majors,
  onAssign,
  onResetFilters,
  onRevoke,
  onSort,
  renderSortIcon,
  totalCoordinatorsCount,
}: CoordinatorDelegationTableProps) {
  const [viewingProgramsCoordinator, setViewingProgramsCoordinator] =
    useState<CoordinatorDelegation | null>(null);

  const hasActions = canUpdateCoordinator || canDeleteCoordinator;
  const colCount = hasActions ? 5 : 4;

  const renderTableBody = () => {
    if (isLoading) {
      return <TableRowsSkeleton columns={colCount} rows={6} />;
    }

    if (coordinators.length === 0) {
      return (
        <tr>
          <td colSpan={colCount} className="p-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Users aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              {totalCoordinatorsCount > 0
                ? 'Không tìm thấy người phụ trách phù hợp'
                : 'Chưa có người phụ trách nào'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-500 dark:text-slate-400">
              {totalCoordinatorsCount > 0
                ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                : 'Hiện tại chưa có người phụ trách nào được phân công trong ngành/khoa của bạn.'}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                onClick={onResetFilters}
                className="mt-4 h-8 gap-1.5 text-xs font-semibold"
              >
                Xóa bộ lọc
              </Button>
            )}
          </td>
        </tr>
      );
    }

    return coordinators.map((coordinator) => {
      const statusMeta = getCoordinatorStatusMeta(coordinator.status);

      return (
        <tr
          key={coordinator.id}
          className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
        >
          {/* Mã định danh */}
          <td className="min-w-[220px] px-5 py-4 align-top whitespace-nowrap">
            <span className="font-mono text-sm font-medium text-slate-700 dark:text-slate-300">
              {coordinator.institutionalCode}
            </span>
          </td>

          {/* Người phụ trách: Tên (kèm dấu chấm trạng thái) + Email */}
          <td className="min-w-[240px] px-5 py-4 align-top">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${statusMeta.className}`}
                  title={statusMeta.label}
                  aria-label={statusMeta.label}
                />
                <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {coordinator.name}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Mail className="size-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="truncate">{coordinator.email}</span>
              </div>
            </div>
          </td>

          {/* Ngành trực thuộc */}
          <td className="min-w-[190px] px-5 py-4 align-top">
            {coordinator.majorCodes?.length ? (
              <div className="space-y-1">
                {coordinator.majorCodes.map((m) => (
                  <div key={m} className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {getMajorDisplayName(m, majors)}
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-sm text-slate-400 dark:text-slate-500">—</span>
            )}
          </td>

          {/* Chương trình phụ trách: Nút dạng link Xem có bong bóng số đặt ở giữa cột */}
          <td className="min-w-[180px] px-5 py-4 text-center align-top whitespace-nowrap">
            <button
              type="button"
              onClick={() => setViewingProgramsCoordinator(coordinator)}
              title={`Xem ${coordinator.assignedPrograms.length} chương trình phụ trách`}
              className="group/link text-accent relative inline-flex cursor-pointer items-center text-sm font-semibold hover:underline focus:outline-none"
            >
              <span>Xem</span>
              <span className="absolute -top-1.5 -right-3 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] leading-none font-bold text-white shadow-2xs">
                {coordinator.assignedPrograms.length}
              </span>
            </button>
          </td>

          {/* Thao tác */}
          {hasActions && (
            <td className="w-24 min-w-[90px] px-5 py-4 text-right align-top whitespace-nowrap">
              <div className="flex items-center justify-end gap-1">
                {canUpdateCoordinator && (
                  <button
                    type="button"
                    onClick={() => onAssign(coordinator)}
                    title="Chỉnh sửa phân công"
                    aria-label={`Chỉnh sửa phân công của ${coordinator.name}`}
                    className="grid size-8.5 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <Edit2 className="size-4" />
                  </button>
                )}
                {canDeleteCoordinator && (
                  <button
                    type="button"
                    onClick={() => onRevoke(coordinator)}
                    title="Hủy phân công"
                    aria-label={`Hủy phân công của ${coordinator.name}`}
                    className="grid size-8.5 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            </td>
          )}
        </tr>
      );
    });
  };

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-sm">
            <thead className="table-header-brand border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <tr>
                <th scope="col" className="min-w-[220px] px-5 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('code')}
                    className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Mã định danh</span>
                    {renderSortIcon('code')}
                  </button>
                </th>
                <th scope="col" className="min-w-[240px] px-5 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('name')}
                    className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Người phụ trách</span>
                    {renderSortIcon('name')}
                  </button>
                </th>
                <th scope="col" className="min-w-[190px] px-5 py-3.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('major')}
                    className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Ngành</span>
                    {renderSortIcon('major')}
                  </button>
                </th>
                <th scope="col" className="min-w-[180px] px-5 py-3.5 text-center whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onSort('program')}
                    className="group inline-flex items-center justify-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    <span>Chương trình phụ trách</span>
                    {renderSortIcon('program')}
                  </button>
                </th>
                {hasActions && (
                  <th
                    scope="col"
                    className="w-24 min-w-[90px] px-5 py-3.5 text-right whitespace-nowrap"
                  >
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {renderTableBody()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal hiển thị danh sách chương trình phụ trách */}
      <CoordinatorProgramsModal
        coordinator={viewingProgramsCoordinator}
        isOpen={Boolean(viewingProgramsCoordinator)}
        onClose={() => setViewingProgramsCoordinator(null)}
        onAssign={onAssign}
        canAssign={canUpdateCoordinator}
      />
    </>
  );
}
