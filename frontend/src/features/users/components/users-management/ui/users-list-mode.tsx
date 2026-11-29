'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Eye,
  LoaderCircle,
  Lock,
  Pencil,
} from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import type { User } from '@/features/users/types/users.types';

import type { UsersManagementViewModel } from '../hooks/use-users-management-view';
import {
  formatUserScopeDisplay,
  getUserSortTooltip,
  getUserStatusMeta,
  type UserSortField,
} from '../lib/users-view-constants';
import { UsersActionMenu } from './users-action-menu';

interface UsersListModeProps {
  vm: UsersManagementViewModel;
}

export function UsersListMode({ vm }: UsersListModeProps) {
  const [hoveredRowId, setHoveredRowId] = React.useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = React.useState<string | null>(null);

  const {
    canModifyUser,
    canReadRole,
    currentUserId,
    facultyNameMap,
    handleSort,
    majorNameMap,
    roleLabelMap,
    setEditingUser,
    setPermissionOverridesUser,
    setResetPasswordTarget,
    setStatusConfirmTarget,
    setViewingEffectiveUser,
    sortDirection,
    sortField,
    sortedItems,
    statusConfirmTarget,
    statusMutation,
  } = vm;

  const renderSortIndicator = (field: UserSortField) => {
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

  const renderStatusQuickAction = (
    item: User,
    isLocked: boolean,
    isCurrentUser: boolean,
    isStatusTargetPending: boolean,
  ) => {
    if (!isLocked && isCurrentUser) {
      return (
        <SimpleTooltip content="Không thể tự khóa tài khoản đang đăng nhập">
          <span
            role="button"
            tabIndex={0}
            aria-disabled="true"
            aria-label="Không thể tự khóa tài khoản đang đăng nhập"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            className="inline-flex cursor-not-allowed items-center justify-center"
          >
            <span className="pointer-events-none flex size-8 items-center justify-center rounded-full text-slate-400 opacity-40 dark:text-neutral-500">
              <Lock className="size-4" aria-hidden="true" />
            </span>
          </span>
        </SimpleTooltip>
      );
    }

    if (!isLocked) {
      return (
        <SimpleTooltip content="Khóa tài khoản">
          <button
            type="button"
            disabled={statusMutation.isPending}
            onClick={(event) => {
              event.stopPropagation();
              setStatusConfirmTarget({ nextStatus: 'DISABLED', user: item });
            }}
            aria-label={`Khóa tài khoản ${item.name}`}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
          >
            {isStatusTargetPending ? (
              <LoaderCircle className="size-4 animate-spin text-slate-400" aria-hidden="true" />
            ) : (
              <Lock className="size-4" aria-hidden="true" />
            )}
          </button>
        </SimpleTooltip>
      );
    }

    return (
      <SimpleTooltip content="Mở khóa tài khoản">
        <button
          type="button"
          disabled={statusMutation.isPending}
          onClick={(event) => {
            event.stopPropagation();
            setStatusConfirmTarget({ nextStatus: 'ACTIVE', user: item });
          }}
          aria-label={`Mở khóa tài khoản ${item.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700 active:bg-emerald-100 disabled:opacity-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
        >
          {isStatusTargetPending ? (
            <LoaderCircle className="size-4 animate-spin text-slate-400" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="size-4" aria-hidden="true" />
          )}
        </button>
      </SimpleTooltip>
    );
  };

  return (
    <div
      className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl sm:flex"
      role="table"
      aria-label="Danh sách tài khoản"
    >
      <div className="min-h-0 w-full flex-1 overflow-auto overscroll-contain">
        <div className="min-w-[760px]">
          <div
            role="row"
            className="table-header-brand sticky top-0 z-10 grid grid-cols-[minmax(0,2.2fr)_minmax(108px,0.95fr)_minmax(0,1.35fr)_minmax(0,1.45fr)_156px] items-center gap-4 border-b px-4 py-2.5 text-xs font-semibold select-none sm:px-5 sm:text-sm"
          >
            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('name')}
                title={getUserSortTooltip('name', 'tên người dùng', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Người dùng</span>
                {renderSortIndicator('name')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('code')}
                title={getUserSortTooltip('code', 'mã định danh', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Mã định danh</span>
                {renderSortIndicator('code')}
              </button>
            </div>

            <div role="columnheader">
              <button
                type="button"
                onClick={() => handleSort('role')}
                title={getUserSortTooltip('role', 'vai trò', sortField, sortDirection)}
                className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none hover:bg-slate-200/60 sm:text-sm dark:hover:bg-neutral-800"
              >
                <span>Vai trò</span>
                {renderSortIndicator('role')}
              </button>
            </div>

            <div role="columnheader">
              <span>Phạm vi gán</span>
            </div>

            <div role="columnheader" className="flex items-center justify-end">
              <span>Thao tác</span>
            </div>
          </div>

          <div className="w-full">
            {sortedItems.map((item) => {
              const canModify = canModifyUser(item);
              const isInteractive = canModify || canReadRole;
              const isLocked = item.status === 'DISABLED';
              const isCurrentUser = currentUserId === item.id;
              const statusMeta = getUserStatusMeta(item.status);
              const roleLabel = roleLabelMap[item.role] ?? ROLE_LABELS[item.role] ?? item.role;
              const scope = formatUserScopeDisplay(item, facultyNameMap, majorNameMap);

              const isMenuOpen = openMenuId === item.id;
              const isRowHovered = hoveredRowId === item.id;
              const isSuppressed = suppressedRowId === item.id;
              const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;
              const isStatusTargetPending =
                statusMutation.isPending && statusConfirmTarget?.user.id === item.id;

              const activateRow = () => {
                if (canModify) {
                  setEditingUser(item);
                } else if (canReadRole) {
                  setViewingEffectiveUser(item);
                }
              };

              return (
                <div
                  key={item.id}
                  role="row"
                  tabIndex={isInteractive ? 0 : undefined}
                  onMouseEnter={() => {
                    setHoveredRowId(item.id);
                    if (suppressedRowId === item.id) {
                      setSuppressedRowId(null);
                    }
                  }}
                  onMouseLeave={() => {
                    setHoveredRowId((prev) => (prev === item.id ? null : prev));
                    setSuppressedRowId((prev) => (prev === item.id ? null : prev));
                  }}
                  onClick={(event) => {
                    if (!isInteractive) {
                      return;
                    }
                    const target = event.target as HTMLElement;
                    if (
                      target.closest(
                        'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                      )
                    ) {
                      return;
                    }
                    activateRow();
                  }}
                  onKeyDown={(event) => {
                    if (!isInteractive || event.key !== 'Enter') {
                      return;
                    }
                    const target = event.target as HTMLElement;
                    if (
                      target.closest(
                        'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                      )
                    ) {
                      return;
                    }
                    activateRow();
                  }}
                  className={`group focus-visible:ring-accent/40 grid min-h-12 grid-cols-[minmax(0,2.2fr)_minmax(108px,0.95fr)_minmax(0,1.35fr)_minmax(0,1.45fr)_156px] items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 outline-none select-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset sm:px-5 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70 ${
                    isInteractive ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Cột 1: Người dùng (chấm trạng thái + tên + email) */}
                  <div role="cell" className="min-w-0 pr-2">
                    <div className="flex items-start gap-2">
                      <div className="pt-1">
                        <SimpleTooltip content={statusMeta.label}>
                          <span
                            className={`block size-2 shrink-0 rounded-full ${statusMeta.dotClass}`}
                            aria-label={statusMeta.label}
                          />
                        </SimpleTooltip>
                      </div>

                      <div className="min-w-0 flex-1">
                        <SimpleTooltip side="top" align="start" content={item.name}>
                          <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                            {item.name}
                          </div>
                        </SimpleTooltip>

                        <SimpleTooltip side="top" align="start" content={item.email}>
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            {item.email}
                          </div>
                        </SimpleTooltip>
                      </div>
                    </div>
                  </div>

                  {/* Cột 2: Mã định danh */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`Mã định danh: ${item.institutionalCode}`}
                    >
                      <span className="block truncate font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                        {item.institutionalCode}
                      </span>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 3: Vai trò & Trạng thái */}
                  <div role="cell" className="min-w-0">
                    <SimpleTooltip
                      side="top"
                      align="start"
                      content={`${roleLabel} • ${statusMeta.label}`}
                    >
                      <div className="inline-block max-w-full">
                        <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                          {roleLabel}
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                          {statusMeta.label}
                        </div>
                      </div>
                    </SimpleTooltip>
                  </div>

                  {/* Cột 4: Phạm vi gán */}
                  <div role="cell" className="min-w-0">
                    {scope.isUniversityWide ? (
                      <span className="block truncate text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
                        Toàn trường
                      </span>
                    ) : (
                      <SimpleTooltip
                        side="top"
                        align="start"
                        content={
                          <div className="flex flex-col gap-0.5 text-left">
                            {scope.tooltipItems.map((label, index) => (
                              <span
                                key={`${item.id}-scope-${index}`}
                                className={
                                  index === 0
                                    ? 'font-semibold text-white'
                                    : 'text-xs text-slate-300'
                                }
                              >
                                {label}
                              </span>
                            ))}
                          </div>
                        }
                      >
                        <div className="inline-block max-w-full">
                          <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                            {scope.primary}
                          </div>
                          {scope.secondary && (
                            <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                              {scope.secondary}
                            </div>
                          )}
                        </div>
                      </SimpleTooltip>
                    )}
                  </div>

                  {/* Cột 5: Thao tác - Nút 3 chấm luôn hiện, thao tác nhanh hiện khi hover */}
                  <div role="cell" className="flex items-center justify-end">
                    {!canModify && !canReadRole ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <div
                          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                            isActionsVisible
                              ? 'pointer-events-auto opacity-100'
                              : 'pointer-events-none opacity-0'
                          }`}
                        >
                          {canReadRole && (
                            <SimpleTooltip content="Xem quyền hiệu lực">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setViewingEffectiveUser(item);
                                }}
                                aria-label={`Xem quyền hiệu lực của ${item.name}`}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <Eye className="size-4" aria-hidden="true" />
                              </button>
                            </SimpleTooltip>
                          )}

                          {canModify && (
                            <SimpleTooltip content="Chỉnh sửa tài khoản">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setEditingUser(item);
                                }}
                                aria-label={`Chỉnh sửa tài khoản ${item.name}`}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <Pencil className="size-4" aria-hidden="true" />
                              </button>
                            </SimpleTooltip>
                          )}

                          {canModify &&
                            renderStatusQuickAction(
                              item,
                              isLocked,
                              isCurrentUser,
                              isStatusTargetPending,
                            )}
                        </div>

                        <UsersActionMenu
                          canModify={canModify}
                          canReadRole={canReadRole}
                          isCurrentUser={isCurrentUser}
                          isOpen={isMenuOpen}
                          isStatusPending={isStatusTargetPending}
                          onEdit={setEditingUser}
                          onManagePermissions={setPermissionOverridesUser}
                          onOpenChange={(open) => {
                            if (open) {
                              setOpenMenuId(item.id);
                              setSuppressedRowId(null);
                            } else {
                              setOpenMenuId(null);
                              setSuppressedRowId(item.id);
                            }
                          }}
                          onRequestResetPassword={setResetPasswordTarget}
                          onRequestStatusToggle={(targetUser, nextStatus) =>
                            setStatusConfirmTarget({ nextStatus, user: targetUser })
                          }
                          onViewPermissions={setViewingEffectiveUser}
                          user={item}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
