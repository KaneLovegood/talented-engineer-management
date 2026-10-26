'use client';

import {
  ArrowUpDown,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Edit,
  Eye,
  GraduationCap,
  LoaderCircle,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { notification } from '@/lib/notification';

export type ProgramSortField = 'code' | 'name' | 'major' | 'cohort' | 'status';

export interface ProgramsTableProps {
  canCreateCycle: (program: ProgramSummary) => boolean;
  canCreateProgram: boolean;
  canDeleteProgram: (program: ProgramSummary) => boolean;
  canEditProgram: (program: ProgramSummary) => boolean;
  emptyStateTitle: string;
  isFetching?: boolean;
  isFilterActive: boolean;
  isLoading: boolean;
  isStatusPending?: boolean;
  onPageChange: (newPage: number) => void;
  onResetFilters: () => void;
  onSort: (field: ProgramSortField) => void;
  onStatusChange: (variables: { id: string; status: 'ACTIVE' | 'INACTIVE' }) => void;
  page: number;
  pageSize: number;
  programs: ProgramSummary[];
  sortDirection: 'asc' | 'desc';
  sortField: ProgramSortField;
  totalPages: number;
}

function getProgramStatusMeta(status: ProgramSummary['status']) {
  switch (status) {
    case 'ACTIVE':
      return {
        className: 'bg-emerald-500',
        label: 'Đang hoạt động',
      };
    case 'DRAFT':
      return {
        className: 'bg-amber-500',
        label: 'Bản nháp',
      };
    case 'INACTIVE':
    default:
      return {
        className: 'bg-slate-400',
        label: 'Ngừng hoạt động',
      };
  }
}

export function ProgramsTable({
  canCreateCycle,
  canCreateProgram,
  canDeleteProgram,
  canEditProgram,
  emptyStateTitle,
  isFetching,
  isFilterActive,
  isLoading,
  isStatusPending,
  onPageChange,
  onResetFilters,
  onSort,
  onStatusChange,
  page,
  pageSize,
  programs,
  sortDirection,
  sortField,
  totalPages,
}: ProgramsTableProps) {
  const router = useRouter();

  const renderSortIcon = (field: ProgramSortField) => {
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
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3.5 text-center">
                STT
              </th>
              <th
                scope="col"
                onClick={() => onSort('code')}
                className="group w-36 cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70"
              >
                <button
                  type="button"
                  className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900"
                >
                  <span>Mã</span>
                  {renderSortIcon('code')}
                </button>
              </th>
              <th
                scope="col"
                onClick={() => onSort('name')}
                className="group min-w-[220px] cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70"
              >
                <button
                  type="button"
                  className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900"
                >
                  <span>Tên chương trình</span>
                  {renderSortIcon('name')}
                </button>
              </th>
              <th
                scope="col"
                onClick={() => onSort('major')}
                className="group min-w-[180px] cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70"
              >
                <button
                  type="button"
                  className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900"
                >
                  <span>Ngành</span>
                  {renderSortIcon('major')}
                </button>
              </th>
              <th
                scope="col"
                onClick={() => onSort('cohort')}
                className="group w-32 cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70"
              >
                <button
                  type="button"
                  className="group inline-flex items-center gap-1.5 font-semibold tracking-wider uppercase transition-colors hover:text-slate-900"
                >
                  <span>Khóa</span>
                  {renderSortIcon('cohort')}
                </button>
              </th>
              <th scope="col" className="w-32 px-4 py-3.5 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && programs.length === 0 ? (
              <TableRowsSkeleton columns={6} rows={pageSize} />
            ) : programs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center p-6 text-center">
                    <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
                      <GraduationCap aria-hidden="true" className="size-6" />
                    </span>
                    <h2 className="font-heading mt-4 text-base font-semibold text-slate-900">
                      {isFilterActive ? 'Không có chương trình phù hợp' : emptyStateTitle}
                    </h2>
                    <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
                      {isFilterActive
                        ? 'Thử thay đổi từ khóa hoặc bộ lọc để tìm kiếm lại.'
                        : 'Bắt đầu bằng cách thêm chương trình đào tạo KSTN đầu tiên.'}
                    </p>
                    {isFilterActive ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={onResetFilters}
                        className="mt-4 h-9 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="size-3.5" />
                        Xóa bộ lọc
                      </Button>
                    ) : canCreateProgram ? (
                      <div className="mt-4">
                        <Button
                          nativeButton={false}
                          render={<Link href="/dashboard/programs/new" />}
                          className="bg-accent hover:bg-accent-strong text-white"
                        >
                          <Plus className="mr-1.5 size-4" /> Thêm chương trình ngay
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              programs.map((program, index) => {
                const isActive = program.status === 'ACTIVE';
                const cohortLabel =
                  program.entryCohortCode.startsWith('K') || program.entryCohortCode.startsWith('k')
                    ? program.entryCohortCode.toUpperCase()
                    : `K${program.entryCohortCode}`;
                const statusMeta = getProgramStatusMeta(program.status);

                return (
                  <tr
                    key={program.id}
                    onClick={() => router.push(`/dashboard/programs/${program.id}`)}
                    className="bg-surface cursor-pointer transition-colors hover:bg-slate-100/80"
                  >
                    {/* STT */}
                    <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                      {(page - 1) * pageSize + index + 1}
                    </td>

                    {/* Program Code */}
                    <td className="px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {program.code}
                      </span>
                    </td>

                    {/* Program Name with Status Dot */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`size-1.5 shrink-0 rounded-full ${statusMeta.className}`}
                          title={statusMeta.label}
                          aria-label={statusMeta.label}
                        />
                        <Link
                          href={`/dashboard/programs/${program.id}`}
                          className="hover:text-accent font-semibold text-slate-900 transition-colors hover:underline"
                        >
                          {program.name}
                        </Link>
                      </div>
                      {program.description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                          {program.description}
                        </p>
                      )}
                    </td>

                    {/* Faculty & Major */}
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">{program.majorName}</div>
                      <div className="text-[11px] text-slate-500">{program.facultyName}</div>
                    </td>

                    {/* Cohort & Academic Year */}
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-slate-900">{cohortLabel}</span>
                      {program.entryYear && (
                        <div className="text-[11px] text-slate-500">{program.entryYear}</div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/dashboard/programs/${program.id}`}
                          title="Xem chi tiết chương trình"
                          aria-label={`Xem chi tiết chương trình ${program.name}`}
                          className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                        >
                          <Eye className="size-4" />
                        </Link>
                        {(canEditProgram(program) ||
                          canCreateCycle(program) ||
                          canDeleteProgram(program)) && (
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              type="button"
                              onClick={(e) => e.stopPropagation()}
                              title="Thao tác khác"
                              aria-label={`Thao tác khác với chương trình ${program.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 data-[state=open]:bg-slate-100"
                            >
                              <MoreVertical className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="bottom" align="end" className="w-56">
                              <DropdownMenuItem
                                onClick={() => router.push(`/dashboard/programs/${program.id}`)}
                              >
                                <Eye className="size-4 text-slate-500" aria-hidden="true" />
                                <span>Xem chi tiết</span>
                              </DropdownMenuItem>
                              {canEditProgram(program) && (
                                <DropdownMenuItem
                                  title="Chỉnh sửa thông tin, mã chương trình, năm học hoặc cán bộ phụ trách"
                                  onClick={() =>
                                    router.push(`/dashboard/programs/${program.id}?edit=1`)
                                  }
                                >
                                  <Edit className="size-4 text-slate-500" aria-hidden="true" />
                                  <span>Chỉnh sửa chương trình</span>
                                </DropdownMenuItem>
                              )}
                              {canEditProgram(program) && (
                                <DropdownMenuItem
                                  disabled={isStatusPending}
                                  title={
                                    isActive
                                      ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                                      : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
                                  }
                                  onClick={() =>
                                    onStatusChange({
                                      id: program.id,
                                      status: isActive ? 'INACTIVE' : 'ACTIVE',
                                    })
                                  }
                                >
                                  {isStatusPending ? (
                                    <>
                                      <LoaderCircle
                                        className="size-4 animate-spin text-slate-400"
                                        aria-hidden="true"
                                      />
                                      <span>Đang cập nhật...</span>
                                    </>
                                  ) : isActive ? (
                                    <>
                                      <PauseCircle
                                        className="size-4 text-amber-600"
                                        aria-hidden="true"
                                      />
                                      <span>Tạm dừng chương trình</span>
                                    </>
                                  ) : (
                                    <>
                                      <PlayCircle
                                        className="size-4 text-emerald-600"
                                        aria-hidden="true"
                                      />
                                      <span>Kích hoạt chương trình</span>
                                    </>
                                  )}
                                </DropdownMenuItem>
                              )}
                              {canCreateCycle(program) && (
                                <DropdownMenuItem
                                  disabled={!isActive}
                                  title={
                                    isActive
                                      ? 'Tạo đợt xét tuyển hoặc đánh giá mới cho chương trình này'
                                      : 'Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt'
                                  }
                                  onClick={() =>
                                    router.push(
                                      `/dashboard/admission-cycles/new?programId=${program.id}`,
                                    )
                                  }
                                >
                                  <CalendarPlus
                                    className="text-primary size-4"
                                    aria-hidden="true"
                                  />
                                  <span>Thêm đợt xét duyệt</span>
                                </DropdownMenuItem>
                              )}
                              {canDeleteProgram(program) && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    destructive
                                    disabled={isActive}
                                    title={
                                      isActive
                                        ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
                                        : 'Xóa vĩnh viễn chương trình và toàn bộ dữ liệu liên quan'
                                    }
                                    onClick={() => {
                                      if (isActive) {
                                        notification.warning(
                                          'Hãy ngừng hoạt động chương trình trước khi xóa.',
                                        );
                                        return;
                                      }
                                      router.push(`/dashboard/programs/${program.id}?delete=1`);
                                    }}
                                  >
                                    <Trash2
                                      className="size-4 shrink-0 text-rose-600"
                                      aria-hidden="true"
                                    />
                                    <span>Xóa chương trình</span>
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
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
