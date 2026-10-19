'use client';

import {
  ArrowUpDown,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Edit,
  ExternalLink,
  Eye,
  MoreVertical,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleStatusAction } from '@/features/admission-cycles/components/admission-cycle-status-action';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import {
  type AdmissionCycle,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { formatDateTime } from '@/lib/utils';

export type CycleSortField = 'code' | 'name' | 'type' | 'cohort' | 'deadline' | 'status';

interface AdmissionCyclesTableProps {
  canUpdatePermission: boolean;
  cycles: AdmissionCycle[];
  hasActiveFilters: boolean;
  isFetching?: boolean;
  isLoading: boolean;
  onPageChange: (newPage: number) => void;
  onResetFilters: () => void;
  onSort: (field: CycleSortField) => void;
  page: number;
  pageSize: number;
  programMap: Map<string, ProgramSummary>;
  sortDirection: 'asc' | 'desc';
  sortField: CycleSortField;
  totalPages: number;
}

export function AdmissionCyclesTable({
  canUpdatePermission,
  cycles,
  hasActiveFilters,
  isFetching,
  isLoading,
  onPageChange,
  onResetFilters,
  onSort,
  page,
  pageSize,
  programMap,
  sortDirection,
  sortField,
  totalPages,
}: AdmissionCyclesTableProps) {
  const router = useRouter();

  const renderSortIcon = (field: CycleSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
        isFetching ? 'opacity-90' : 'opacity-100'
      }`}
    >
      {isFetching && (
        <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 text-center">
                STT
              </th>
              <th
                scope="col"
                onClick={() => onSort('code')}
                className="group min-w-[150px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Mã chương trình {renderSortIcon('code')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('name')}
                className="group min-w-[220px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Tên đợt {renderSortIcon('name')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('type')}
                className="group min-w-[140px] cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Loại đợt {renderSortIcon('type')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('cohort')}
                className="group w-32 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Khóa {renderSortIcon('cohort')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('deadline')}
                className="group w-40 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Hạn nhận hồ sơ {renderSortIcon('deadline')}
              </th>
              <th
                scope="col"
                onClick={() => onSort('status')}
                className="group w-36 cursor-pointer px-4 py-3 select-none hover:bg-slate-100/70"
              >
                Trạng thái {renderSortIcon('status')}
              </th>
              <th scope="col" className="w-36 px-4 py-3 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && cycles.length === 0 ? (
              <TableRowsSkeleton columns={8} rows={pageSize} />
            ) : cycles.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
                      <CalendarDays aria-hidden="true" className="size-6" />
                    </span>
                    <h2 className="mt-4 text-base font-semibold text-slate-900">
                      {hasActiveFilters
                        ? 'Không có đợt xét duyệt phù hợp'
                        : 'Chưa có đợt xét duyệt nào'}
                    </h2>
                    <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
                      {hasActiveFilters
                        ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                        : 'Chủ nhiệm ngành hoặc Người phụ trách KSTN có thể nhấn "Tạo đợt xét duyệt" để tạo đợt mới.'}
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="text-accent mt-3 inline-flex cursor-pointer items-center text-xs font-semibold hover:underline"
                      >
                        Xóa bộ lọc
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              cycles.map((cycle, index) => {
                const program = programMap.get(cycle.programId);
                const isSupplementary = cycle.roundNumber > 1;
                const canEditCycle = canUpdatePermission && cycle.status === 'DRAFT';
                const cohortLabel = program?.entryCohortCode
                  ? program.entryCohortCode.startsWith('K') ||
                    program.entryCohortCode.startsWith('k')
                    ? program.entryCohortCode.toUpperCase()
                    : `K${program.entryCohortCode}`
                  : '—';

                return (
                  <tr key={cycle.id} className="bg-surface transition-colors hover:bg-slate-50/70">
                    {/* STT */}
                    <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                      {(page - 1) * pageSize + index + 1}
                    </td>

                    {/* Mã chương trình */}
                    <td className="px-4 py-3.5">
                      {cycle.programId ? (
                        <Link
                          href={`/dashboard/programs/${cycle.programId}`}
                          className="hover:text-accent inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-900 hover:underline"
                          title="Xem chương trình KSTN"
                        >
                          <span>{program?.code ?? '—'}</span>
                          <ExternalLink className="size-2.5 text-slate-400" />
                        </Link>
                      ) : (
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {program?.code ?? '—'}
                        </span>
                      )}
                    </td>

                    {/* Tên đợt xét duyệt */}
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/dashboard/admission-cycles/${cycle.id}/applications`}
                        className="hover:text-accent font-semibold text-slate-900 transition-colors hover:underline"
                      >
                        {cycle.name}
                      </Link>
                    </td>

                    {/* Loại đợt */}
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">
                        {REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Đợt {cycle.roundNumber} {isSupplementary ? '(Bổ sung)' : ''}
                      </div>
                    </td>

                    {/* Khóa / Năm học */}
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-slate-900">{cohortLabel}</span>
                      <div className="text-[11px] text-slate-500">{cycle.academicYear}</div>
                    </td>

                    {/* Hạn nhận hồ sơ */}
                    <td className="px-4 py-3.5">
                      <div className="text-xs font-medium text-slate-700">
                        {formatDateTime(cycle.applicationEndAt)}
                      </div>
                    </td>

                    {/* Trạng thái */}
                    <td className="px-4 py-3.5">
                      <AdmissionCycleStatusBadge
                        status={cycle.status}
                        intakePaused={cycle.intakePaused}
                        variant="dot"
                      />
                    </td>

                    {/* Thao tác */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canEditCycle && (
                          <Link
                            href={`/dashboard/admission-cycles/${cycle.id}/edit`}
                            title="Chỉnh sửa đợt xét duyệt"
                            aria-label={`Chỉnh sửa đợt ${cycle.name}`}
                            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                          >
                            <Edit className="size-4" />
                          </Link>
                        )}
                        {canUpdatePermission && <AdmissionCycleStatusAction cycle={cycle} />}
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            type="button"
                            title="Thao tác khác"
                            aria-label={`Thao tác khác cho đợt ${cycle.name}`}
                            className="hover:text-accent data-[popup-open]:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 data-[popup-open]:bg-slate-100"
                          >
                            <MoreVertical className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
                            <DropdownMenuItem
                              onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}`)}
                            >
                              <Eye className="size-4 text-slate-500" aria-hidden="true" />
                              <span>Xem chi tiết đợt</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(`/dashboard/admission-cycles/${cycle.id}/applications`)
                              }
                            >
                              <Users className="size-4 text-slate-500" aria-hidden="true" />
                              <span>Xem danh sách hồ sơ</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          variant="bordered"
        />
      )}
    </div>
  );
}
