'use client';

import {
  CheckCircle2,
  Eye,
  KeyRound,
  LoaderCircle,
  Lock,
  MoreVertical,
  Pencil,
  Shield,
} from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { User } from '@/features/users/types/users.types';

interface UsersActionMenuProps {
  canModify: boolean;
  canReadRole: boolean;
  isCurrentUser: boolean;
  isOpen?: boolean;
  isStatusPending: boolean;
  onEdit: (user: User) => void;
  onManagePermissions: (user: User) => void;
  onOpenChange?: (open: boolean) => void;
  onRequestResetPassword: (user: User) => void;
  onRequestStatusToggle: (user: User, nextStatus: 'ACTIVE' | 'DISABLED') => void;
  onViewPermissions: (user: User) => void;
  user: User;
}

export function UsersActionMenu({
  canModify,
  canReadRole,
  isCurrentUser,
  isOpen,
  isStatusPending,
  onEdit,
  onManagePermissions,
  onOpenChange,
  onRequestResetPassword,
  onRequestStatusToggle,
  onViewPermissions,
  user,
}: UsersActionMenuProps) {
  if (!canModify && !canReadRole) {
    return null;
  }

  const isLocked = user.status === 'DISABLED';

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <SimpleTooltip content="Thao tác khác">
        <DropdownMenuTrigger
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (isOpen) {
              (event.currentTarget as HTMLElement)?.blur();
            }
          }}
          aria-label={`Tùy chọn cho tài khoản ${user.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
      >
        {canModify && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onEdit(user);
            }}
          >
            <Pencil className="size-4 text-slate-500" aria-hidden="true" />
            <span>Chỉnh sửa tài khoản</span>
          </DropdownMenuItem>
        )}

        {canReadRole && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onViewPermissions(user);
            }}
          >
            <Eye className="size-4 text-slate-500" aria-hidden="true" />
            <span>Xem quyền hiệu lực</span>
          </DropdownMenuItem>
        )}

        {canModify && canReadRole && user.role !== 'SYSTEM_ADMINISTRATOR' && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onManagePermissions(user);
            }}
          >
            <Shield className="size-4 text-slate-500" aria-hidden="true" />
            <span>Chỉnh quyền riêng</span>
          </DropdownMenuItem>
        )}

        {canModify && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onRequestResetPassword(user);
            }}
          >
            <KeyRound className="size-4 text-slate-500" aria-hidden="true" />
            <span>Cấp lại mật khẩu</span>
          </DropdownMenuItem>
        )}

        {canModify && (
          <>
            <DropdownMenuSeparator />
            {isLocked ? (
              <DropdownMenuItem
                disabled={isStatusPending}
                title="Mở khóa để tài khoản có thể đăng nhập trở lại"
                onClick={(event) => {
                  event.stopPropagation();
                  onRequestStatusToggle(user, 'ACTIVE');
                }}
              >
                {isStatusPending ? (
                  <LoaderCircle className="size-4 animate-spin text-slate-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                )}
                <span>Mở khóa tài khoản</span>
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                destructive
                disabled={isStatusPending || isCurrentUser}
                title={
                  isCurrentUser
                    ? 'Không thể tự khóa tài khoản đang đăng nhập'
                    : 'Khóa tài khoản và thu hồi phiên đăng nhập'
                }
                onClick={(event) => {
                  event.stopPropagation();
                  onRequestStatusToggle(user, 'DISABLED');
                }}
              >
                {isStatusPending ? (
                  <LoaderCircle className="size-4 animate-spin text-slate-400" aria-hidden="true" />
                ) : (
                  <Lock className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
                )}
                <span>Khóa tài khoản</span>
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
