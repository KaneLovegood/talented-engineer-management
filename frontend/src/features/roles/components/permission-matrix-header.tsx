'use client';

import {
  Copy,
  Edit2,
  Eye,
  FileEdit,
  FolderLock,
  MoreVertical,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import type { RoleDetail } from '../types/roles.types';
import { getRoleScopeBadge } from './permission-matrix-meta';

interface PermissionMatrixHeaderProps {
  canCreateRole: boolean;
  canDeleteRole: boolean;
  canEditCurrentRole: boolean;
  isOwnRole: boolean;
  isSystemAdmin: boolean;
  onApplyPreset: (preset: 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS' | 'CLEAR') => void;
  onCloneRole: () => void;
  onDeleteRole: () => void;
  onEditRole: () => void;
  onOpenMembers: () => void;
  onResourceSearchChange: (value: string) => void;
  resourceSearch: string;
  roleDetail?: RoleDetail | null;
}

export function PermissionMatrixHeader({
  roleDetail,
  isOwnRole,
  isSystemAdmin,
  canEditCurrentRole,
  canCreateRole,
  canDeleteRole,
  onOpenMembers,
  onEditRole,
  onCloneRole,
  onDeleteRole,
  onApplyPreset,
  resourceSearch,
  onResourceSearchChange,
}: PermissionMatrixHeaderProps) {
  if (!roleDetail) {
    return null;
  }

  const scopeBadge = getRoleScopeBadge(roleDetail.scopeType);
  const canShowActionsMenu =
    canEditCurrentRole || canCreateRole || (canDeleteRole && !roleDetail.isSystem && !isOwnRole);

  return (
    <section className="border-line bg-surface space-y-3 rounded-2xl border p-3.5 shadow-2xs sm:p-4">
      {/* Top Bar (Desktop: title/members/actions live here; Mobile: pinned in MobileRoleSwitcher) */}
      <div className="hidden flex-col gap-3 lg:flex lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-fg text-base font-bold tracking-tight sm:text-lg">
            {roleDetail.name}
          </h2>

          {scopeBadge && (
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${scopeBadge.className}`}
            >
              Phạm vi: {scopeBadge.label}
            </span>
          )}
          <p className="text-fg-muted min-w-0 truncate text-xs leading-relaxed">
            {roleDetail.description || 'Chưa có mô tả cụ thể cho vai trò này.'}
          </p>
        </div>

        {/* Right side: Member count pill & Role options dropdown */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenMembers}
            className="border-line bg-surface-2 text-fg hover:bg-surface-3 hover:text-accent focus-visible:ring-accent inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label={`Xem danh sách ${roleDetail.userCount} thành viên của vai trò ${roleDetail.name}`}
          >
            <Users className="text-fg-subtle size-3.5" />
            <span className="font-bold tabular-nums">{roleDetail.userCount}</span>
            <span>thành viên</span>
          </button>

          {canShowActionsMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                aria-label="Tùy chọn vai trò"
                className="border-line text-fg-muted hover:text-fg hover:bg-surface-2 focus-visible:ring-accent grid size-8 place-items-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {canEditCurrentRole && (
                  <DropdownMenuItem onClick={onEditRole}>
                    <Edit2 className="text-fg-subtle size-3.5" />
                    <span>Chỉnh sửa thông tin</span>
                  </DropdownMenuItem>
                )}
                {canCreateRole && (
                  <DropdownMenuItem onClick={onCloneRole}>
                    <Copy className="text-accent size-3.5" />
                    <span className="text-accent font-semibold">Nhân bản vai trò</span>
                  </DropdownMenuItem>
                )}
                {canDeleteRole && !roleDetail.isSystem && !isOwnRole && (
                  <DropdownMenuItem destructive onClick={onDeleteRole}>
                    <Trash2 className="size-3.5" />
                    <span>Xóa vai trò</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Mobile role description (compact context under sticky switcher) */}
      {roleDetail.description && (
        <p className="text-fg-muted text-xs leading-relaxed lg:hidden">{roleDetail.description}</p>
      )}

      {/* Info Banners for Own Role / View Only */}
      {isOwnRole && !isSystemAdmin && (
        <div className="bg-warn-soft/60 border-warn/30 text-warn-on flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
          <ShieldCheck className="text-warn size-4 shrink-0" />
          <span>
            <strong>Vai trò hiện tại của bạn:</strong> Bạn chỉ có quyền xem, không thể tự sửa quyền
            hạn của chính mình để đảm bảo an toàn hệ thống.
          </span>
        </div>
      )}

      {!canEditCurrentRole && !isOwnRole && (
        <div className="bg-surface-2 border-line text-fg-muted flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
          <Eye className="text-fg-subtle size-4 shrink-0" />
          <span>Chế độ chỉ xem: Tài khoản của bạn không có quyền cập nhật ma trận phân quyền.</span>
        </div>
      )}

      {/* Bottom Controls: Presets & In-Table Resource Search */}
      <div className="lg:border-line flex min-w-0 flex-col gap-2.5 lg:border-t lg:pt-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Resource Search (on mobile placed first or cleanly reachable; desktop keeps right alignment) */}
        <div className="relative shrink-0 xl:order-2 xl:w-56">
          <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 sm:size-3.5" />
          <input
            type="text"
            value={resourceSearch}
            onChange={(e) => onResourceSearchChange(e.target.value)}
            placeholder="Lọc tài nguyên (VD: Sinh viên, Ngành...)"
            aria-label="Lọc tài nguyên trong bảng"
            className="border-line bg-bg sm:bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-10 w-full rounded-full border pr-9 pl-10 text-base shadow-2xs transition-colors focus:ring-2 focus:outline-none sm:h-8.5 sm:pr-7 sm:pl-9 sm:text-xs"
          />
          {resourceSearch && (
            <button
              type="button"
              onClick={() => onResourceSearchChange('')}
              className="text-fg-subtle hover:text-fg absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full sm:size-auto sm:p-0.5"
              aria-label="Xóa bộ lọc tài nguyên"
            >
              <X className="size-4 sm:size-3" />
            </button>
          )}
        </div>

        {/* Presets */}
        {canEditCurrentRole ? (
          <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 xl:order-1 xl:pb-0">
            <span className="text-fg-subtle mr-1 hidden shrink-0 text-xs font-medium sm:inline">
              Mẫu quyền:
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('VIEWER')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap sm:h-7 sm:gap-1 sm:rounded-lg sm:px-2"
            >
              <Eye className="text-fg-subtle size-3.5 sm:size-3" />
              <span>Chỉ xem</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('EDITOR')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap sm:h-7 sm:gap-1 sm:rounded-lg sm:px-2"
            >
              <FileEdit className="text-fg-subtle size-3.5 sm:size-3" />
              <span>Biên tập</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('MANAGER')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap sm:h-7 sm:gap-1 sm:rounded-lg sm:px-2"
            >
              <FolderLock className="text-fg-subtle size-3.5 sm:size-3" />
              <span>Quản lý</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('FULL_ACCESS')}
              className="border-accent/40 bg-accent-soft/30 text-accent hover:bg-accent-soft/50 h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap sm:h-7 sm:gap-1 sm:rounded-lg sm:px-2"
            >
              <Sparkles className="size-3.5 sm:size-3" />
              <span>Toàn quyền</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onApplyPreset('CLEAR')}
              className="text-danger hover:bg-danger-soft/40 h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap sm:h-7 sm:gap-1 sm:rounded-lg sm:px-2"
            >
              <RotateCcw className="size-3.5 sm:size-3" />
              <span>Bỏ chọn</span>
            </Button>
          </div>
        ) : (
          <div className="text-fg-subtle text-xs xl:order-1">
            Bảng ma trận quyền hạn trên các module của hệ thống
          </div>
        )}
      </div>
    </section>
  );
}
