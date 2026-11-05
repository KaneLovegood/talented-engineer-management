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
  currentPermissionCount: number;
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
  currentPermissionCount,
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
    <section className="border-line bg-surface space-y-4 rounded-xl border p-4.5 shadow-xs">
      {/* Top Bar: Title, Badges, Members & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-fg text-base font-bold tracking-tight sm:text-lg">
              {roleDetail.name}
            </h1>

            {scopeBadge && (
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${scopeBadge.className}`}
              >
                Phạm vi: {scopeBadge.label}
              </span>
            )}

            {roleDetail.isSystem && (
              <span className="bg-surface-2 text-fg-subtle border-line inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold">
                Vai trò hệ thống
              </span>
            )}

            <span className="bg-accent-soft/40 text-accent inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums">
              {currentPermissionCount} quyền kích hoạt
            </span>
          </div>

          <p className="text-fg-muted text-xs leading-relaxed">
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
      <div className="border-line flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Presets */}
        {canEditCurrentRole ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-fg-subtle mr-1 text-xs font-medium">Mẫu quyền:</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('VIEWER')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-7 gap-1 rounded-lg px-2 text-xs font-semibold"
            >
              <Eye className="text-fg-subtle size-3" />
              <span>Chỉ xem</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('EDITOR')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-7 gap-1 rounded-lg px-2 text-xs font-semibold"
            >
              <FileEdit className="text-fg-subtle size-3" />
              <span>Biên tập</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('MANAGER')}
              className="border-line bg-surface text-fg hover:bg-surface-2 h-7 gap-1 rounded-lg px-2 text-xs font-semibold"
            >
              <FolderLock className="text-fg-subtle size-3" />
              <span>Quản lý</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onApplyPreset('FULL_ACCESS')}
              className="border-accent/40 bg-accent-soft/30 text-accent hover:bg-accent-soft/50 h-7 gap-1 rounded-lg px-2 text-xs font-semibold"
            >
              <Sparkles className="size-3" />
              <span>Toàn quyền</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onApplyPreset('CLEAR')}
              className="text-danger hover:bg-danger-soft/40 h-7 gap-1 rounded-lg px-2 text-xs font-semibold"
            >
              <RotateCcw className="size-3" />
              <span>Bỏ chọn</span>
            </Button>
          </div>
        ) : (
          <div className="text-fg-subtle text-xs">
            Bảng ma trận quyền hạn trên các module của hệ thống
          </div>
        )}

        {/* Resource Search */}
        <div className="relative sm:w-64">
          <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <input
            type="text"
            value={resourceSearch}
            onChange={(e) => onResourceSearchChange(e.target.value)}
            placeholder="Lọc tài nguyên trong bảng..."
            className="border-line bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-7.5 w-full rounded-lg border pr-7 pl-8 text-xs transition-colors focus:ring-2 focus:outline-none"
          />
          {resourceSearch && (
            <button
              type="button"
              onClick={() => onResourceSearchChange('')}
              className="text-fg-subtle hover:text-fg absolute top-1/2 right-2 -translate-y-1/2 p-0.5"
              aria-label="Xóa bộ lọc tài nguyên"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
