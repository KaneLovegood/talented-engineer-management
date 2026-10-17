'use client';

import { BookOpen, CheckSquare, Edit2, Mail, Trash2, Users } from 'lucide-react';

import { UserAvatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('code')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-800"
                >
                  <span>Mã định danh</span>
                  {renderSortIcon('code')}
                </button>
              </th>
              <th scope="col" className="min-w-[220px] px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('name')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-800"
                >
                  <span>Người phụ trách</span>
                  {renderSortIcon('name')}
                </button>
              </th>
              <th scope="col" className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('major')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-800"
                >
                  <span>Ngành trực thuộc</span>
                  {renderSortIcon('major')}
                </button>
              </th>
              <th scope="col" className="px-4 py-3">
                <button
                  type="button"
                  onClick={() => onSort('program')}
                  className="group inline-flex items-center gap-1 font-semibold transition-colors hover:text-slate-800"
                >
                  <span>Chương trình phụ trách</span>
                  {renderSortIcon('program')}
                </button>
              </th>
              <th scope="col" className="px-4 py-3">
                Bộ tiêu chí ủy quyền
              </th>
              {(canUpdateCoordinator || canDeleteCoordinator) && (
                <th scope="col" className="w-36 px-4 py-3 text-right">
                  Thao tác
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <TableRowsSkeleton columns={colCount} rows={6} />
            ) : coordinators.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="p-10 text-center">
                  <span className="bg-accent-soft text-accent mx-auto grid size-12 place-items-center rounded-full">
                    <Users aria-hidden="true" className="size-6" />
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-slate-900">
                    {totalCoordinatorsCount > 0
                      ? 'Không tìm thấy người phụ trách phù hợp'
                      : 'Chưa có người phụ trách nào'}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-500">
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
            ) : (
              coordinators.map((coordinator) => (
                <tr key={coordinator.id} className="bg-surface">
                  {/* Institutional Code */}
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {coordinator.institutionalCode}
                    </span>
                  </td>

                  {/* Coordinator with Avatar */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={coordinator.name}
                        status={coordinator.status}
                        size="md"
                        showStatus={true}
                      />
                      <div>
                        <div className="font-semibold text-slate-900">{coordinator.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <Mail className="size-3 shrink-0 text-slate-400" />
                          <span>{coordinator.email}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Major Codes */}
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      {coordinator.majorCodes?.length ? (
                        coordinator.majorCodes.map((m) => (
                          <Badge
                            key={m}
                            variant="secondary"
                            className="border border-slate-200 bg-slate-100 text-slate-700"
                          >
                            Ngành {m}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">Chưa gán ngành</span>
                      )}
                    </div>
                  </td>

                  {/* Assigned Programs */}
                  <td className="px-4 py-3.5">
                    <div className="flex max-w-xs flex-wrap gap-1.5">
                      {coordinator.assignedPrograms.length ? (
                        coordinator.assignedPrograms.map((p) => (
                          <span
                            key={p.code}
                            className="inline-flex items-center gap-1 rounded-md border border-purple-200/60 bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700"
                          >
                            <BookOpen className="size-3 shrink-0 text-purple-500" />
                            <span>{p.name}</span>
                            <span className="font-mono text-[10px] text-purple-600">
                              ({p.code})
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          Chưa phân công chương trình
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Delegated Criteria Sets */}
                  <td className="px-4 py-3.5">
                    <div className="flex max-w-xs flex-wrap gap-1.5">
                      {coordinator.delegatedRuleSets.length ? (
                        coordinator.delegatedRuleSets.map((rs) => (
                          <span
                            key={rs.id}
                            className="text-accent inline-flex items-center gap-1 rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-1 text-xs font-medium"
                          >
                            <CheckSquare className="text-accent size-3 shrink-0" />
                            <span>{rs.name}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400 italic">
                          Chưa ủy quyền tiêu chí riêng
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Actions (Update & Delete) */}
                  {(canUpdateCoordinator || canDeleteCoordinator) && (
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canUpdateCoordinator && (
                          <button
                            type="button"
                            onClick={() => onAssign(coordinator)}
                            title="Chỉnh sửa phân công chương trình & tiêu chí"
                            aria-label={`Chỉnh sửa phân công của ${coordinator.name}`}
                            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                          >
                            <Edit2 className="size-4" />
                          </button>
                        )}
                        {canDeleteCoordinator && (
                          <button
                            type="button"
                            onClick={() => onRevoke(coordinator)}
                            title="Hủy phân công người phụ trách"
                            aria-label={`Hủy phân công của ${coordinator.name}`}
                            className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                          >
                            <Trash2 className="size-4" />
                          </button>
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
    </div>
  );
}
