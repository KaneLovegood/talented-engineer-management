'use client';

import { Lock, RotateCcw, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface PermissionMatrixSaveBarProps {
  canEditCurrentRole: boolean;
  dirtyCount: number;
  isDirty: boolean;
  isPending: boolean;
  onReset: () => void;
  onSave: () => void;
  roleName?: string;
}

export function PermissionMatrixSaveBar({
  isDirty,
  dirtyCount,
  roleName,
  isPending,
  canEditCurrentRole,
  onReset,
  onSave,
}: PermissionMatrixSaveBarProps) {
  if (!isDirty || !canEditCurrentRole) {
    return null;
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-5 border-line bg-surface/95 ring-accent/20 fixed bottom-6 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 items-center justify-between gap-4 rounded-2xl border p-3.5 shadow-2xl ring-1 backdrop-blur-md duration-200 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="bg-accent-soft/50 text-accent grid size-8.5 shrink-0 place-items-center rounded-xl">
          <Lock className="size-4.5" />
        </div>
        <div className="min-w-0">
          <p className="text-fg text-xs leading-tight font-bold">
            Có thay đổi chưa lưu ({dirtyCount} quyền được chọn)
          </p>
          <p className="text-fg-muted truncate text-[11px]">
            Cho vai trò: <strong className="text-fg font-semibold">{roleName}</strong>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onReset}
          disabled={isPending}
          className="border-line bg-surface text-fg hover:bg-surface-2 gap-1.5 rounded-xl px-3 text-xs font-semibold"
        >
          <RotateCcw className="size-3.5" />
          <span>Hoàn tác</span>
        </Button>

        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={isPending}
          className="bg-accent hover:bg-accent-strong text-accent-on gap-1.5 rounded-xl px-4 text-xs font-semibold shadow-xs"
        >
          <Save className="size-3.5" />
          <span>{isPending ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
        </Button>
      </div>
    </div>
  );
}
