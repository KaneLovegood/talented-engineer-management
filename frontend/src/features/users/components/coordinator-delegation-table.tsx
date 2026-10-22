'use client';

import { Edit2, Mail, Trash2, Users } from 'lucide-react';

import { UserAvatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { CoordinatorDelegation } from '../types/users.types';

export type CoordinatorSortField = 'code' | 'name' | 'major' | 'program' | 'status';

interface CoordinatorDelegationTableProps {
  canDeleteCoordinator: boolean;
  canUpdateCoordinator: boolean;
  coordinators: CoordinatorDelegation[];
  hasActiveFilters: boolean;
  isLoading: boolean;
  onAssign: (coordinator: CoordinatorDelegation) => void;
  onResetFilters: () => void;
  onRevoke: (coordinator: CoordinatorDelegation) => void;
  onSort: (field: CoordinatorSortField) => void;
  renderSortIcon: (field: CoordinatorSortField) => React.ReactNode;
  totalCoordinatorsCount: number;
}

export function CoordinatorDelegationTable({
  canDeleteCoordinator,
  canUpdateCoordinator,
  coordinators,
  hasActiveFilters,
  isLoading,
  onAssign,
  onResetFilters,
  onRevoke,
  onSort,
  renderSortIcon,
  totalCoordinatorsCount,
}: CoordinatorDelegationTableProps) {
  const colCount = canUpdateCoordinator || canDeleteCoordinator ? 6 : 5;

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

    return coordinators.map((coordinator) => (
      <tr
        key={coordinator.id}
        className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
      >
        {/* Mã định danh: Font mono tinh gọn, không đóng khung */}
        <td className="px-5 py-4 align-top">
          <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400">
            {coordinator.institutionalCode}
          </span>
        </td>

        {/* Người phụ trách: Avatar + Tên + Email */}
        <td className="px-5 py-4 align-top">
          <div className="flex items-start gap-3">
            <UserAvatar
              name={coordinator.name}
              status={coordinator.status}
              size="md"
              showStatus={true}
            />
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {coordinator.name}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Mail className="size-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="truncate">{coordinator.email}</span>
              </div>
            </div>
          </div>
        </td>

        {/* Ngành trực thuộc: Typography thuần, không đóng khung badge */}
        <td className="px-5 py-4 align-top">
          {coordinator.majorCodes?.length ? (
            <div className="space-y-1">
              {coordinator.majorCodes.map((m) => (
                <div key={m} className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  Ngành {m}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
          )}
        </td>

        {/* Chương trình phụ trách: Layout 2 dòng phẳng, không box màu tím */}
        <td className="px-5 py-4 align-top">
          {coordinator.assignedPrograms.length ? (
            <div className="space-y-2">
              {coordinator.assignedPrograms.map((p) => (
                <div key={p.code} className="leading-snug">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {p.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                    {p.code}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">Chưa phân công</span>
          )}
        </td>

        {/* Bộ tiêu chí ủy quyền: Typography thuần, không box màu xanh */}
        <td className="px-5 py-4 align-top">
          {coordinator.delegatedRuleSets.length ? (
            <div className="space-y-1.5">
              {coordinator.delegatedRuleSets.map((rs) => (
                <div
                  key={rs.id}
                  className="text-xs leading-relaxed font-medium text-slate-800 dark:text-slate-200"
                >
                  {rs.name}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">Chưa ủy quyền</span>
          )}
        </td>

        {/* Thao tác */}
        {(canUpdateCoordinator || canDeleteCoordinator) && (
          <td className="px-5 py-4 text-right align-top">
            <div className="flex items-center justify-end gap-1">
              {canUpdateCoordinator && (
                <button
                  type="button"
                  onClick={() => onAssign(coordinator)}
                  title="Chỉnh sửa phân công"
                  aria-label={`Chỉnh sửa phân công của ${coordinator.name}`}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
          </td>
        )}
      </tr>
    ));
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => onSort('code')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Mã định danh</span>
                  {renderSortIcon('code')}
                </button>
              </th>
              <th scope="col" className="min-w-[240px] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => onSort('name')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Người phụ trách</span>
                  {renderSortIcon('name')}
                </button>
              </th>
              <th scope="col" className="px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => onSort('major')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Ngành trực thuộc</span>
                  {renderSortIcon('major')}
                </button>
              </th>
              <th scope="col" className="min-w-[220px] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => onSort('program')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Chương trình phụ trách</span>
                  {renderSortIcon('program')}
                </button>
              </th>
              <th scope="col" className="min-w-[220px] px-5 py-3.5">
                Bộ tiêu chí ủy quyền
              </th>
              {(canUpdateCoordinator || canDeleteCoordinator) && (
                <th scope="col" className="w-28 px-5 py-3.5 text-right">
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
  );
}
