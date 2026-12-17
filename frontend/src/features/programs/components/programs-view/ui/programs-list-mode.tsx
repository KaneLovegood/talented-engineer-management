'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarPlus,
  Eye,
  LoaderCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import { DriveList, DriveListHeader, DriveListRow } from '@/components/ui/drive-list';
import { SimpleTooltip } from '@/components/ui/tooltip';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import {
  formatCohortLabel,
  getProgramStatusMeta,
  getSortTooltip,
  type ProgramSortField,
} from '../lib/programs-view-constants';
import { ProgramsActionMenu } from './programs-action-menu';

interface ProgramsListModeProps {
  vm: ProgramsViewModel;
}

export function ProgramsListMode({ vm }: ProgramsListModeProps) {
  const router = useRouter();
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);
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
    <DriveList
      data-tour="program-list"
      className="hidden flex-1 flex-col sm:flex"
      role="table"
      aria-label="Danh sách chương trình"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[740px]">
          {/* Header màu sắc tuân thủ cấu hình giao diện của người dùng */}
          <DriveListHeader
            role="row"
            className="grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(116px,0.9fr)_212px]"
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('name')}
                title={getSortTooltip('name', 'tên chương trình', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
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
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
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
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Khóa</span>
                {renderSortIndicator('cohort')}
              </button>
            </div>

            <div role="columnheader" className="flex items-center justify-end">
              <span>Thao tác</span>
            </div>
          </DriveListHeader>

          {/* Danh sách hàng dữ liệu với vạch phân tách rõ ràng, hover phẳng chuẩn Google Drive */}
          <div className="w-full">
            {programs.map((program) => {
              const isActive = program.status === 'ACTIVE';
              const cohortLabel = formatCohortLabel(program.entryCohortCode);
              const statusMeta = getProgramStatusMeta(program.status);
              const detailHref = `/dashboard/programs/${program.id}`;
              const isMenuOpen = openMenuId === program.id;
              const isRowHovered = hoveredRowId === program.id;
              const isSuppressed = suppressedRowId === program.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              return (
                <DriveListRow
                  key={program.id}
                  role="row"
                  tabIndex={0}
                  onMouseEnter={() => {
                    setHoveredRowId(program.id);
                    if (suppressedRowId === program.id) {
                      setSuppressedRowId(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredRowId((prev) => (prev === program.id ? null : prev));
                    setSuppressedRowId((prev) => (prev === program.id ? null : prev));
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
                  className="grid-cols-[minmax(0,2.2fr)_minmax(0,1.6fr)_minmax(116px,0.9fr)_212px]"
                >
                  {/* Cột 1: Tên chương trình & mã */}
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
                        <SimpleTooltip side="top" align="start" content={program.name}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {program.name}
                          </div>
                        </SimpleTooltip>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <SimpleTooltip content={`Mã chương trình: ${program.code}`}>
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {program.code}
                            </div>
                          </SimpleTooltip>
                        </div>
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
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {program.majorName}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {program.facultyName}
                        </div>
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 3: Khóa (hiện 1 dòng: Khóa - Năm; kèm tooltip chuẩn Google Drive) */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`Khóa ${cohortLabel}${program.entryYear ? ` • Năm tuyển sinh: ${program.entryYear}` : ''}`}
                    >
                      <div className="inline-flex max-w-full min-w-0 items-center overflow-hidden whitespace-nowrap">
                        <span className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {cohortLabel}
                        </span>
                        {program.entryYear && (
                          <span className="ml-1.5 shrink-0 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                            - {program.entryYear}
                          </span>
                        )}
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 4: Thao tác - Nút 3 chấm luôn hiện, các nút thao tác nhanh hiện khi hover */}
                  <div role="cell" className="flex items-center justify-end">
                    <div className="flex shrink-0 items-center gap-0.5">
                      <div
                        className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                          isActionsVisible
                            ? 'pointer-events-auto opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        {/* Xem chi tiết */}
                        <SimpleTooltip content="Xem chi tiết">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              router.push(detailHref);
                            }}
                            aria-label="Xem chi tiết chương trình"
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                          >
                            <Eye className="size-4" />
                          </button>
                        </SimpleTooltip>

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
                              aria-label={
                                isActive ? 'Tạm dừng chương trình' : 'Kích hoạt chương trình'
                              }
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
                        {canCreateCycle(program) &&
                          (isActive ? (
                            <SimpleTooltip content="Thêm đợt xét duyệt">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  router.push(
                                    `/dashboard/admission-cycles/new?programId=${program.id}`,
                                  );
                                }}
                                aria-label="Thêm đợt xét duyệt"
                                className="text-accent flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <CalendarPlus className="size-4" />
                              </button>
                            </SimpleTooltip>
                          ) : (
                            <SimpleTooltip content="Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt">
                              <span
                                role="button"
                                tabIndex={0}
                                aria-disabled="true"
                                aria-label="Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt"
                                onClick={(event) => event.stopPropagation()}
                                onKeyDown={(event) => event.stopPropagation()}
                                className="inline-flex cursor-not-allowed items-center justify-center"
                              >
                                <span className="pointer-events-none flex size-8 items-center justify-center rounded-full text-slate-400 opacity-40 dark:text-neutral-500">
                                  <CalendarPlus className="size-4" />
                                </span>
                              </span>
                            </SimpleTooltip>
                          ))}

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

                      {/* Nút menu 3 chấm: Luôn luôn hiển thị */}
                      <ProgramsActionMenu
                        isActive={isActive}
                        isOpen={isMenuOpen}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenMenuId(program.id);
                            setSuppressedRowId(null);
                          } else {
                            setOpenMenuId(null);
                            setSuppressedRowId(program.id);
                          }
                        }}
                        program={program}
                        vm={vm}
                      />
                    </div>
                  </div>
                </DriveListRow>
              );
            })}
          </div>
        </div>
      </div>
    </DriveList>
  );
}
