'use client';

import { Building2, Shield, User as UserIcon } from 'lucide-react';

import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';

import type { UsersManagementViewModel } from '../hooks/use-users-management-view';
import { formatUserScopeDisplay, getUserStatusMeta } from '../lib/users-view-constants';
import { UsersActionMenu } from './users-action-menu';

interface UsersGridModeProps {
  vm: UsersManagementViewModel;
}

export function UsersGridMode({ vm }: UsersGridModeProps) {
  const {
    canModifyUser,
    canReadRole,
    currentUserId,
    facultyNameMap,
    majorNameMap,
    roleLabelMap,
    setEditingUser,
    setPermissionOverridesUser,
    setResetPasswordTarget,
    setStatusConfirmTarget,
    setViewingEffectiveUser,
    sortedItems,
    statusConfirmTarget,
    statusMutation,
    viewMode,
  } = vm;

  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {sortedItems.map((item) => {
          const canModify = canModifyUser(item);
          const isInteractive = canModify || canReadRole;
          const isCurrentUser = currentUserId === item.id;
          const statusMeta = getUserStatusMeta(item.status);
          const roleLabel = roleLabelMap[item.role] ?? ROLE_LABELS[item.role] ?? item.role;
          const scope = formatUserScopeDisplay(item, facultyNameMap, majorNameMap);
          const isStatusTargetPending =
            statusMutation.isPending && statusConfirmTarget?.user.id === item.id;

          const activateCard = () => {
            if (canModify) {
              setEditingUser(item);
            } else if (canReadRole) {
              setViewingEffectiveUser(item);
            }
          };

          return (
            <div
              key={item.id}
              tabIndex={isInteractive ? 0 : undefined}
              role={isInteractive ? 'button' : undefined}
              onClick={(event) => {
                if (!isInteractive) {
                  return;
                }
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                activateCard();
              }}
              onKeyDown={(event) => {
                if (!isInteractive || event.key !== 'Enter') {
                  return;
                }
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                activateCard();
              }}
              className={`group bg-drive-card hover:bg-drive-card-hover focus-visible:ring-accent/40 flex flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 ${
                isInteractive ? 'cursor-pointer' : ''
              }`}
            >
              <div>
                {/* Header thẻ: Icon + Mã định danh + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <UserIcon className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-neutral-400">
                      {item.institutionalCode}
                    </span>
                  </div>

                  {(canModify || canReadRole) && (
                    <div className="-mr-1 shrink-0">
                      <UsersActionMenu
                        canModify={canModify}
                        canReadRole={canReadRole}
                        isCurrentUser={isCurrentUser}
                        isStatusPending={isStatusTargetPending}
                        onEdit={setEditingUser}
                        onManagePermissions={setPermissionOverridesUser}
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

                {/* Họ tên & Email */}
                <div className="mt-3">
                  <h3
                    title={item.name}
                    className="group-hover:text-accent truncate text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {item.name}
                  </h3>
                  <p
                    title={item.email}
                    className="mt-0.5 truncate text-xs text-slate-500 dark:text-neutral-400"
                  >
                    {item.email}
                  </p>
                </div>

                {/* Vai trò & Phạm vi gán */}
                <div className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <Shield className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span className="truncate">{roleLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span title={scope.tooltipItems.join(', ')} className="truncate">
                      {scope.summary}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chân thẻ chuẩn Google Drive: Chấm trạng thái tinh gọn */}
              <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-neutral-300">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
