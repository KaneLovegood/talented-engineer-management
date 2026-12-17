'use client';

import { Lock, RotateCcw, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { DirtyRoleSummary } from '../hooks/use-permission-matrix-state';

interface PermissionMatrixSaveBarProps {
  canSaveChanges: boolean;
  dirtyRoles: DirtyRoleSummary[];
  isDirty: boolean;
  isPending: boolean;
  onReset: () => void;
  onSave: () => void;
}

export function PermissionMatrixSaveBar({
  canSaveChanges,
  dirtyRoles,
  isDirty,
  isPending,
  onReset,
  onSave,
}: PermissionMatrixSaveBarProps) {
  if (!isDirty || !canSaveChanges || dirtyRoles.length === 0) {
    return null;
  }

  const isMultiple = dirtyRoles.length > 1;
  const singleRole = dirtyRoles[0];
  const roleNamesSummary = dirtyRoles.map((r) => r.roleName).join(', ');

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center transition-[left,right] duration-200 sm:inset-x-4 sm:bottom-6 lg:right-[calc(var(--companion-width,3.5rem)+0.875rem)] lg:bottom-8 lg:left-(--sidebar-width) lg:px-4">
      <div
        role="region"
        aria-label="Lưu thay đổi phân quyền"
        className="animate-in fade-in slide-in-from-bottom-5 border-line bg-surface/95 ring-accent/20 pointer-events-auto flex w-full flex-col gap-2.5 rounded-t-2xl border-t px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-2xl ring-1 backdrop-blur-md duration-200 sm:max-w-2xl sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:rounded-2xl sm:border sm:px-5 sm:py-3.5"
      >
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="bg-accent-soft/50 text-accent grid size-8 shrink-0 place-items-center rounded-xl sm:size-8.5">
            <Lock className="size-4 sm:size-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-fg text-xs leading-tight font-bold">
              {isMultiple
                ? `Có thay đổi chưa lưu ở ${dirtyRoles.length} vai trò`
                : `Có thay đổi chưa lưu (${singleRole.permissionCount} quyền được chọn)`}
            </p>
            <p title={roleNamesSummary} className="text-fg-muted truncate text-[11px]">
              {isMultiple ? (
                <>
                  Gồm: <strong className="text-fg font-semibold">{roleNamesSummary}</strong>
                </>
              ) : (
                <>
                  Cho vai trò:{' '}
                  <strong className="text-fg font-semibold">{singleRole.roleName}</strong>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-[auto_1fr] items-center gap-2 sm:flex sm:shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            disabled={isPending}
            className="border-line bg-surface text-fg hover:bg-surface-2 h-11 gap-1.5 rounded-xl px-3.5 text-xs font-semibold sm:h-9 sm:px-3"
          >
            <RotateCcw className="size-3.5" />
            <span>Hoàn tác</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={onSave}
            disabled={isPending}
            className="bg-accent hover:bg-accent-strong text-accent-on h-11 gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs sm:h-9"
          >
            <Save className="size-3.5" />
            <span>
              {isPending
                ? 'Đang lưu...'
                : isMultiple
                  ? `Lưu tất cả (${dirtyRoles.length})`
                  : 'Lưu thay đổi'}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
