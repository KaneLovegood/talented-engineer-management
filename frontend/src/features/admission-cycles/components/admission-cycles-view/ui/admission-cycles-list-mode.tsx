'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit,
  ExternalLink,
  Eye,
  Pause,
  Play,
  PlusCircle,
  StopCircle,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { clearCycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { getReviewCycleTypeLabel } from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime } from '@/lib/utils';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import {
  type CycleSortField,
  formatCohortLabel,
  getCycleStatusMeta,
  getSortTooltip,
} from '../lib/admission-cycles-view-constants';
import { AdmissionCyclesActionMenu } from './admission-cycles-action-menu';

interface AdmissionCyclesListModeProps {
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesListMode({ vm }: AdmissionCyclesListModeProps) {
  const router = useRouter();
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  const {
    canUpdatePermission,
    cycles,
    handleSort,
    hasDeletePermission,
    intakePausedMutation,
    isBusy,
    programMap,
    setIsDeleteModalOpen,
    setStatusTargetModal,
    setTargetCycle,
    sortDirection,
    sortField,
  } = vm;

  const renderSortIndicator = (field: CycleSortField) => {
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
    <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex">
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <table
          aria-label="Danh sách đợt xét tuyển"
          className="w-full min-w-[920px] table-fixed border-collapse text-left text-sm"
        >
          {/* Header màu sắc tuân thủ cấu hình giao diện của người dùng (table-header-brand) */}
          <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold select-none sm:text-sm">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('name')}
                  title={getSortTooltip('name', 'tên đợt', sortField, sortDirection)}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Tên đợt</span>
                  {renderSortIndicator('name')}
                </button>
              </th>

              <th scope="col" className="w-[220px] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('code')}
                  title={getSortTooltip('code', 'mã chương trình', sortField, sortDirection)}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Chương trình</span>
                  {renderSortIndicator('code')}
                </button>
              </th>

              <th scope="col" className="w-[160px] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('type')}
                  title={getSortTooltip('type', 'loại đợt', sortField, sortDirection)}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Loại đợt</span>
                  {renderSortIndicator('type')}
                </button>
              </th>

              <th scope="col" className="w-[165px] px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('deadline')}
                  title={getSortTooltip('deadline', 'hạn nhận hồ sơ', sortField, sortDirection)}
                  className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                >
                  <span>Hạn nhận hồ sơ</span>
                  {renderSortIndicator('deadline')}
                </button>
              </th>

              <th scope="col" className="w-[212px] px-4 py-2.5 text-right font-semibold">
                Thao tác
              </th>
            </tr>
          </thead>
          {/* Danh sách hàng dữ liệu với hover phẳng chuẩn Google Drive */}
          <tbody className="w-full">
            {cycles.map((cycle) => {
              const program = programMap.get(cycle.programId);
              const isSupplementary = cycle.roundNumber > 1;
              const cohortLabel = formatCohortLabel(program?.entryCohortCode);
              const statusMeta = getCycleStatusMeta(cycle.status, cycle.intakePaused);
              const detailHref = `/dashboard/admission-cycles/${cycle.id}`;
              const isMenuOpen = openMenuId === cycle.id;
              const isRowHovered = hoveredRowId === cycle.id;
              const isSuppressed = suppressedRowId === cycle.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

              const isDraft = cycle.status === 'DRAFT';
              const isInProgress = cycle.status === 'IN_PROGRESS';
              const isEnded = cycle.status === 'ENDED' || cycle.status === 'PUBLISHED';
              const isEditLocked = Boolean(cycle.pausedForRuleSetEditVersionId);
              const pauseActionDisabled = isBusy || (Boolean(cycle.intakePaused) && isEditLocked);
              const startTooltip = isEditLocked
                ? 'Bộ tiêu chí đang được chỉnh sửa — hoàn tất trước khi bắt đầu đợt'
                : 'Bắt đầu đợt (Đang diễn ra)';
              const pauseTooltip = !cycle.intakePaused
                ? 'Tạm dừng nhận hồ sơ'
                : isEditLocked
                  ? 'Bộ tiêu chí đang được chỉnh sửa — không thể mở lại lúc này'
                  : 'Tiếp tục nhận hồ sơ';
              const formattedDeadline = formatDateTime(cycle.applicationEndAt);
              const deadlineParts = formattedDeadline.includes(' ')
                ? formattedDeadline.split(' ')
                : ['', formattedDeadline];
              const deadlineTime = deadlineParts[0];
              const deadlineDate = deadlineParts[1];

              return (
                <tr
                  key={cycle.id}
                  tabIndex={0}
                  onMouseEnter={() => {
                    setHoveredRowId(cycle.id);
                    if (suppressedRowId === cycle.id) {
                      setSuppressedRowId(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredRowId((prev) => (prev === cycle.id ? null : prev));
                    setSuppressedRowId((prev) => (prev === cycle.id ? null : prev));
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
                    clearCycleApplicationsReturnState(cycle.id);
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
                      clearCycleApplicationsReturnState(cycle.id);
                      router.push(detailHref);
                    }
                  }}
                  className="group min-h-14 cursor-pointer border-b border-slate-200 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                >
                  {/* Cột 1: Tên đợt xét tuyển kèm chấm trạng thái */}
                  <td className="px-4 py-2.5">
                    <div className="flex items-start gap-2.5">
                      <div className="pt-1.5">
                        <SimpleTooltip content={statusMeta.label}>
                          <span
                            className={`size-2 shrink-0 rounded-full ${statusMeta.dotClass} block`}
                            aria-label={statusMeta.label}
                          />
                        </SimpleTooltip>
                      </div>

                      <div className="min-w-0 flex-1">
                        <SimpleTooltip side="top" align="start" content={cycle.name}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {cycle.name}
                          </div>
                        </SimpleTooltip>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {cycle.quota ? `Chỉ tiêu: ${cycle.quota} sinh viên` : 'Chưa đặt chỉ tiêu'}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Cột 2: Chương trình & mã */}
                  <td className="px-4 py-2.5">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={
                        <div className="flex flex-col gap-0.5 text-left">
                          <span className="font-semibold text-white">{program?.code ?? '—'}</span>
                          {program?.majorName && (
                            <span className="text-xs text-slate-300">{program.majorName}</span>
                          )}
                          {cohortLabel && (
                            <span className="text-xs text-slate-300">
                              Khóa {cohortLabel}
                              {cycle.academicYear ? ` • ${cycle.academicYear}` : ''}
                            </span>
                          )}
                        </div>
                      }
                    >
                      <div className="inline-block max-w-full">
                        {cycle.programId ? (
                          <Link
                            href={`/dashboard/programs/${cycle.programId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="group-hover:text-accent inline-flex max-w-full items-center gap-1 text-xs font-semibold text-slate-900 hover:underline sm:text-sm dark:text-neutral-100"
                          >
                            <span className="truncate">{program?.code ?? '—'}</span>
                            <ExternalLink className="size-2.5 shrink-0 text-slate-400" />
                          </Link>
                        ) : (
                          <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                            {program?.code ?? '—'}
                          </div>
                        )}
                        {program?.majorName && (
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {program.majorName}
                          </div>
                        )}
                      </div>
                    </SimpleTooltip>
                  </td>

                  {/* Cột 3: Loại đợt & vòng */}
                  <td className="px-4 py-2.5">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`${getReviewCycleTypeLabel(cycle.type)} • Đợt ${cycle.roundNumber}${isSupplementary ? ' (Bổ sung)' : ''}`}
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {getReviewCycleTypeLabel(cycle.type)}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          Đợt {cycle.roundNumber} {isSupplementary ? '(Bổ sung)' : ''}
                        </div>
                      </div>
                    </SimpleTooltip>
                  </td>

                  {/* Cột 4: Hạn nhận hồ sơ */}
                  <td className="px-4 py-2.5">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`Hạn nhận hồ sơ: ${formattedDeadline}`}
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                          {deadlineDate || formattedDeadline}
                        </div>
                        {deadlineDate && (
                          <div className="truncate text-xs text-slate-500 tabular-nums dark:text-neutral-400">
                            {deadlineTime}
                          </div>
                        )}
                      </div>
                    </SimpleTooltip>
                  </td>

                  {/* Cột 5: Thao tác - Nút 3 chấm luôn hiện, nút thao tác nhanh hiện khi hover */}
                  <td
                    className="px-4 py-2.5 text-right"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-0.5 pr-1">
                      <div
                        className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                          isActionsVisible
                            ? 'pointer-events-auto opacity-100'
                            : 'pointer-events-none opacity-0'
                        }`}
                      >
                        {/* Xem chi tiết đợt */}
                        <SimpleTooltip content="Xem chi tiết đợt">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              clearCycleApplicationsReturnState(cycle.id);
                              router.push(`/dashboard/admission-cycles/${cycle.id}`);
                            }}
                            aria-label="Xem chi tiết đợt"
                            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                          >
                            <Eye className="size-4" />
                          </button>
                        </SimpleTooltip>

                        {/* Chỉnh sửa thông tin (nếu DRAFT) */}
                        {canUpdatePermission && isDraft && (
                          <SimpleTooltip content="Chỉnh sửa đợt">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                router.push(`/dashboard/admission-cycles/${cycle.id}/edit`);
                              }}
                              aria-label="Chỉnh sửa đợt"
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              <Edit className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {/* Bắt đầu đợt (nếu DRAFT) */}
                        {canUpdatePermission && isDraft && (
                          <SimpleTooltip content={startTooltip}>
                            <button
                              type="button"
                              disabled={isBusy || isEditLocked}
                              onClick={(event) => {
                                event.stopPropagation();
                                setTargetCycle(cycle);
                                setStatusTargetModal('IN_PROGRESS');
                              }}
                              aria-label="Bắt đầu đợt"
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-45 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400"
                            >
                              <Play className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {/* Tạm dừng / Tiếp tục nhận hồ sơ (nếu IN_PROGRESS) */}
                        {canUpdatePermission && isInProgress && (
                          <SimpleTooltip content={pauseTooltip}>
                            <button
                              type="button"
                              disabled={pauseActionDisabled}
                              onClick={(event) => {
                                event.stopPropagation();
                                intakePausedMutation.mutate({
                                  cycleId: cycle.id,
                                  paused: !cycle.intakePaused,
                                });
                              }}
                              aria-label={
                                cycle.intakePaused ? 'Tiếp tục nhận hồ sơ' : 'Tạm dừng nhận hồ sơ'
                              }
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                            >
                              {cycle.intakePaused ? (
                                <Play className="size-4 text-blue-600 hover:text-blue-700" />
                              ) : (
                                <Pause className="size-4 text-amber-600 hover:text-amber-700" />
                              )}
                            </button>
                          </SimpleTooltip>
                        )}

                        {/* Kết thúc đợt (nếu IN_PROGRESS) */}
                        {canUpdatePermission && isInProgress && (
                          <SimpleTooltip content="Kết thúc đợt">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(event) => {
                                event.stopPropagation();
                                setTargetCycle(cycle);
                                setStatusTargetModal('ENDED');
                              }}
                              aria-label="Kết thúc đợt"
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <StopCircle className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}

                        {/* Tạo đợt xét bổ sung (nếu đã kết thúc và thuộc loại PROMOTION / COMPLETION) */}
                        {canUpdatePermission &&
                          isEnded &&
                          (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION') && (
                            <SimpleTooltip content="Tạo đợt xét bổ sung">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  router.push(
                                    `/dashboard/admission-cycles/new?programId=${cycle.programId}&sourceCycleId=${cycle.id}&type=${cycle.type}`,
                                  );
                                }}
                                aria-label="Tạo đợt xét bổ sung"
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/60 dark:hover:text-blue-400"
                              >
                                <PlusCircle className="size-4" />
                              </button>
                            </SimpleTooltip>
                          )}

                        {/* Xóa đợt xét tuyển (nếu DRAFT hoặc đã kết thúc) */}
                        {canUpdatePermission && hasDeletePermission && (isDraft || isEnded) && (
                          <SimpleTooltip content="Xóa đợt xét tuyển">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(event) => {
                                event.stopPropagation();
                                setTargetCycle(cycle);
                                setIsDeleteModalOpen(true);
                              }}
                              aria-label="Xóa đợt xét tuyển"
                              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </SimpleTooltip>
                        )}
                      </div>

                      {/* Menu 3 chấm luôn luôn hiển thị */}
                      <AdmissionCyclesActionMenu
                        cycle={cycle}
                        isOpen={isMenuOpen}
                        onOpenChange={(open) => {
                          if (open) {
                            setOpenMenuId(cycle.id);
                            setSuppressedRowId(null);
                          } else {
                            setOpenMenuId(null);
                            setSuppressedRowId(cycle.id);
                          }
                        }}
                        vm={vm}
                      />
                    </div>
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
