'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarPlus,
  LoaderCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import {
  formatCohortLabel,
  getProgramStatusMeta,
  getSortTooltip,
  type ProgramSortField,
} from '../lib/programs-view-constants';

interface ProgramsListModeProps {
  vm: ProgramsViewModel;
}

export function ProgramsListMode({ vm }: { vm: ProgramsViewModel }) {
  const router = useRouter();
  const {
    canCreateCycle,
    canDeleteProgram,
    canEditProgram,
    handleSort,
    programs,
    sortDirection,
    sortField,
    statusMutation,
  } = vm;

  const renderSortIndicator = (field: ProgramSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="size-3.5 text-slate-400 opacity-0 transition-opacity group-hover/sort:opacity-100" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="text-drive-blue size-4" />
    ) : (
      <ArrowDown className="text-drive-blue size-4" />
    );
  };

  return (
    <div className="hidden sm:block" role="table" aria-label="Danh sách chương trình">
      {/* Header dòng chuẩn Google Drive: Phân bổ tỷ lệ cột hợp lý, không bị khoảng trống lớn */}
      <div
        role="row"
        className="grid grid-cols-[minmax(0,1fr)_260px_130px_160px] items-center gap-4 border-b border-slate-200/80 px-4 py-2 text-sm font-semibold text-slate-800 dark:border-neutral-700 dark:text-neutral-200"
      >
        <div role="columnheader">
          <button
            type="button"
            onClick={() => handleSort('name')}
            title={getSortTooltip('name', 'tên chương trình', sortField, sortDirection)}
            className={`group/sort -ml-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold transition-colors select-none ${
              sortField === 'name'
                ? 'bg-drive-blue-container/40 text-drive-blue'
                : 'text-slate-800 hover:bg-slate-200/70 hover:text-slate-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            <span>Tên chương trình</span>
            {renderSortIndicator('name')}
          </button>
        </div>

        <div role="columnheader">
          <button
            type="button"
            onClick={() => handleSort('major')}
            title={getSortTooltip('major', 'ngành đào tạo', sortField, sortDirection)}
            className={`group/sort -ml-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold transition-colors select-none ${
              sortField === 'major'
                ? 'bg-drive-blue-container/40 text-drive-blue'
                : 'text-slate-800 hover:bg-slate-200/70 hover:text-slate-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            <span>Ngành & Khoa</span>
            {renderSortIndicator('major')}
          </button>
        </div>

        <div role="columnheader">
          <button
            type="button"
            onClick={() => handleSort('cohort')}
            title={getSortTooltip('cohort', 'khóa đào tạo', sortField, sortDirection)}
            className={`group/sort -ml-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold transition-colors select-none ${
              sortField === 'cohort'
                ? 'bg-drive-blue-container/40 text-drive-blue'
                : 'text-slate-800 hover:bg-slate-200/70 hover:text-slate-900 dark:text-neutral-200 dark:hover:bg-neutral-800'
            }`}
          >
            <span>Khóa & Năm</span>
            {renderSortIndicator('cohort')}
          </button>
        </div>

        <div role="columnheader" className="flex items-center justify-end pr-1">
          <span className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
            Thao tác
          </span>
        </div>
      </div>

      {/* Dòng dữ liệu liền mạch chuẩn Google Drive: click dòng để vào chi tiết, hover hiện cụm action icons */}
      <div className="divide-y divide-slate-100 dark:divide-neutral-800">
        {programs.map((program) => {
          const isActive = program.status === 'ACTIVE';
          const cohortLabel = formatCohortLabel(program.entryCohortCode);
          const statusMeta = getProgramStatusMeta(program.status);
          const detailHref = `/dashboard/programs/${program.id}`;

          return (
            <div
              key={program.id}
              role="row"
              tabIndex={0}
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                router.push(detailHref);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  const target = event.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  router.push(detailHref);
                }
              }}
              className="group grid min-h-12 cursor-pointer grid-cols-[minmax(0,1fr)_260px_130px_160px] items-center gap-4 px-4 py-2.5 text-sm text-slate-700 transition-colors select-none hover:bg-slate-100/70 dark:text-neutral-300 dark:hover:bg-neutral-800/60"
            >
              {/* Cột 1: Tên chương trình & mã (mã viết dạng chữ nhỏ ở dưới tên như ngành & khoa, tuân thủ font-size cấu hình giao diện) */}
              <div role="cell" className="min-w-0 pr-2">
                <div className="flex items-start gap-2">
                  <div className="pt-1">
                    <SimpleTooltip content={statusMeta.label}>
                      <span
                        className={`size-2 shrink-0 rounded-full ${statusMeta.dotClass} block`}
                        aria-label={statusMeta.label}
                      />
                    </SimpleTooltip>
                  </div>

                  <div className="min-w-0 flex-1">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={
                        <div className="flex max-w-sm flex-col gap-0.5 text-left">
                          <span className="font-semibold text-white">{program.name}</span>
                          {program.description && (
                            <span className="text-xs leading-relaxed text-slate-300">
                              {program.description}
                            </span>
                          )}
                        </div>
                      }
                    >
                      <div className="group-hover:text-drive-blue truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                        {program.name}
                      </div>
                    </SimpleTooltip>

                    <SimpleTooltip content={`Mã chương trình: ${program.code}`}>
                      <div className="truncate font-mono text-xs text-slate-500 dark:text-neutral-400">
                        {program.code}
                      </div>
                    </SimpleTooltip>
                  </div>
                </div>
              </div>

              {/* Cột 2: Ngành & Khoa (kèm tooltip chuẩn Google Drive, tuân thủ font-size cấu hình giao diện) */}
              <div role="cell" className="min-w-0">
                <SimpleTooltip
                  side="top"
                  align="start"
                  content={
                    <div className="flex flex-col gap-0.5 text-left">
                      <span className="font-semibold text-white">{program.majorName}</span>
                      {program.facultyName && (
                        <span className="text-xs text-slate-300">{program.facultyName}</span>
                      )}
                    </div>
                  }
                >
                  <div className="inline-block max-w-full">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-neutral-100">
                      {program.majorName}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                      {program.facultyName}
                    </div>
                  </div>
                </SimpleTooltip>
              </div>

              {/* Cột 3: Khóa & Năm (kèm tooltip chuẩn Google Drive, tuân thủ font-size cấu hình giao diện) */}
              <div role="cell" className="min-w-0">
                <SimpleTooltip
                  side="top"
                  align="start"
                  content={`Khóa ${cohortLabel}${program.entryYear ? ` • Năm tuyển sinh: ${program.entryYear}` : ''}`}
                >
                  <div className="inline-block">
                    <span className="text-xs font-bold text-slate-900 dark:text-neutral-100">
                      {cohortLabel}
                    </span>
                    {program.entryYear && (
                      <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-neutral-400">
                        • {program.entryYear}
                      </span>
                    )}
                  </div>
                </SimpleTooltip>
              </div>

              {/* Cột 4: Thao tác - Chỉ hiện khi hover dòng dữ liệu chuẩn Google Drive */}
              <div role="cell" className="flex items-center justify-end pr-1">
                <div className="flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100">
                  {/* Chỉnh sửa */}
                  {canEditProgram(program) && (
                    <SimpleTooltip content="Chỉnh sửa chương trình">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(`/dashboard/programs/${program.id}?edit=1`);
                        }}
                        aria-label="Chỉnh sửa chương trình"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        <Pencil className="size-4" />
                      </button>
                    </SimpleTooltip>
                  )}

                  {/* Tạm dừng / Kích hoạt */}
                  {canEditProgram(program) && (
                    <SimpleTooltip
                      content={isActive ? 'Tạm dừng chương trình' : 'Kích hoạt chương trình'}
                    >
                      <button
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={(event) => {
                          event.stopPropagation();
                          statusMutation.mutate({
                            id: program.id,
                            status: isActive ? 'INACTIVE' : 'ACTIVE',
                          });
                        }}
                        aria-label={isActive ? 'Tạm dừng chương trình' : 'Kích hoạt chương trình'}
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        {statusMutation.isPending ? (
                          <LoaderCircle className="size-4 animate-spin text-slate-400" />
                        ) : isActive ? (
                          <PauseCircle className="size-4 text-amber-600 hover:text-amber-700" />
                        ) : (
                          <PlayCircle className="size-4 text-emerald-600 hover:text-emerald-700" />
                        )}
                      </button>
                    </SimpleTooltip>
                  )}

                  {/* Thêm đợt xét duyệt */}
                  {canCreateCycle(program) && isActive && (
                    <SimpleTooltip content="Thêm đợt xét duyệt">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(`/dashboard/admission-cycles/new?programId=${program.id}`);
                        }}
                        aria-label="Thêm đợt xét duyệt"
                        className="text-drive-blue flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        <CalendarPlus className="size-4" />
                      </button>
                    </SimpleTooltip>
                  )}

                  {/* Xóa chương trình */}
                  {canDeleteProgram(program) &&
                    (isActive ? (
                      <SimpleTooltip content="Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.">
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label="Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa."
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                          className="inline-flex cursor-not-allowed items-center justify-center"
                        >
                          <span className="pointer-events-none flex size-8 items-center justify-center rounded-full text-slate-400 opacity-40 dark:text-neutral-500">
                            <Trash2 className="size-4" />
                          </span>
                        </span>
                      </SimpleTooltip>
                    ) : (
                      <SimpleTooltip content="Xóa chương trình">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            router.push(`/dashboard/programs/${program.id}?delete=1`);
                          }}
                          aria-label="Xóa chương trình"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </SimpleTooltip>
                    ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
