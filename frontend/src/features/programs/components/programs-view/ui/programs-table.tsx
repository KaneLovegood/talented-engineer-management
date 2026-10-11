'use client';

import {
  CalendarPlus,
  Edit,
  Eye,
  LoaderCircle,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Pagination } from '@/components/ui/pagination';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';
import { notification } from '@/lib/notification';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { ITEMS_PER_PAGE, formatCohortLabel } from '../lib/programs-view-constants';

export function ProgramsTable({ vm }: { vm: ProgramsViewModel }) {
  const {
    canCreateCycle,
    canDeleteProgram,
    canEditProgram,
    page,
    programs,
    router,
    setPage,
    statusMutation,
    totalPages,
  } = vm;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-[13px] font-medium tracking-[0.03em] text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 text-center">
                STT
              </th>
              <th scope="col" className="w-36 px-4 py-3">
                Mã
              </th>
              <th scope="col" className="min-w-[200px] px-4 py-3">
                Tên chương trình
              </th>
              <th scope="col" className="min-w-[180px] px-4 py-3">
                Ngành
              </th>
              <th scope="col" className="w-32 px-4 py-3">
                Khóa
              </th>
              <th scope="col" className="w-32 px-4 py-3">
                Trạng thái
              </th>
              <th scope="col" className="w-36 px-4 py-3 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {programs.map((program, index) => {
              const isActive = program.status === 'ACTIVE';
              const cohortLabel = formatCohortLabel(program.entryCohortCode);

              return (
                <tr key={program.id} className="bg-surface">
                  {/* STT */}
                  <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                    {(page - 1) * ITEMS_PER_PAGE + index + 1}
                  </td>

                  {/* Program Code (Clean Mono Text) */}
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {program.code}
                    </span>
                  </td>

                  {/* Program Name */}
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/dashboard/programs/${program.id}`}
                      className="hover:text-accent font-semibold text-slate-900 transition-colors hover:underline"
                    >
                      {program.name}
                    </Link>
                    {program.description && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                        {program.description}
                      </p>
                    )}
                  </td>

                  {/* Faculty & Major (Clean Hierarchy) */}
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

                  {/* Status (Minimal Dot Variant) */}
                  <td className="px-4 py-3.5">
                    <ProgramStatusBadge status={program.status} variant="dot" />
                  </td>

                  {/* Actions (Xem nhanh + menu 3 chấm) */}
                  <td className="px-4 py-3.5 text-right">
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
                                disabled={statusMutation.isPending}
                                title={
                                  isActive
                                    ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                                    : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
                                }
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: program.id,
                                    status: isActive ? 'INACTIVE' : 'ACTIVE',
                                  })
                                }
                              >
                                {statusMutation.isPending ? (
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
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={(newPage) => setPage(newPage)}
          variant="bordered"
        />
      )}
    </div>
  );
}
