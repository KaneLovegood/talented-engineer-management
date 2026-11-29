'use client';

import { LayoutGrid, List } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ViewMode = 'list' | 'grid';

export const DRIVE_VIEW_MODE_STORAGE_KEY = 'kstn_drive_view_mode';

const viewModeListeners = new Map<string, Set<() => void>>();

function notifyViewModeListeners(key: string) {
  const listeners = viewModeListeners.get(key);
  if (!listeners) {
    return;
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribeViewMode(key: string, callback: () => void) {
  let listeners = viewModeListeners.get(key);
  if (!listeners) {
    listeners = new Set();
    viewModeListeners.set(key, listeners);
  }
  listeners.add(callback);

  const handleStorage = (e: StorageEvent) => {
    if (e.key === key || e.key === null) {
      callback();
    }
  };
  window.addEventListener('storage', handleStorage);

  return () => {
    const currentListeners = viewModeListeners.get(key);
    if (currentListeners) {
      currentListeners.delete(callback);
      if (currentListeners.size === 0) {
        viewModeListeners.delete(key);
      }
    }
    window.removeEventListener('storage', handleStorage);
  };
}

export function getStoredViewMode(
  key: string = DRIVE_VIEW_MODE_STORAGE_KEY,
  defaultMode: ViewMode = 'list',
): ViewMode {
  if (typeof window === 'undefined') {
    return defaultMode;
  }
  try {
    const val = window.localStorage.getItem(key);
    if (val === 'list' || val === 'grid') {
      return val;
    }
  } catch {
    // Bỏ qua lỗi đọc localStorage
  }
  return defaultMode;
}

export function setStoredViewMode(key: string, mode: ViewMode): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(key, mode);
    notifyViewModeListeners(key);
  } catch {
    // Bỏ qua lỗi ghi localStorage
  }
}

/**
 * Hook duy trì chế độ xem (danh sách / lưới) bền vững qua các tab, trang và phiên làm việc
 */
export function usePersistentViewMode(
  storageKey: string = DRIVE_VIEW_MODE_STORAGE_KEY,
  defaultMode: ViewMode = 'list',
): [ViewMode, (mode: ViewMode) => void] {
  const subscribe = useCallback(
    (callback: () => void) => subscribeViewMode(storageKey, callback),
    [storageKey],
  );

  const getSnapshot = useCallback(
    () => getStoredViewMode(storageKey, defaultMode),
    [storageKey, defaultMode],
  );

  const getServerSnapshot = useCallback(() => defaultMode, [defaultMode]);

  const viewMode = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setViewMode = useCallback(
    (mode: ViewMode) => {
      setStoredViewMode(storageKey, mode);
    },
    [storageKey],
  );

  return [viewMode, setViewMode];
}

interface ViewModeSwitchProps {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
  label: string;
  compact?: boolean;
  className?: string;
}

export function ViewModeSwitch({
  value,
  onChange,
  label,
  compact = false,
  className,
}: ViewModeSwitchProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'bg-drive-surface border-line-strong inline-flex items-center rounded-full border p-0.5 shadow-2xs',
        className,
      )}
    >
      {(['list', 'grid'] as const).map((mode) => {
        const Icon = mode === 'list' ? List : LayoutGrid;
        const title = mode === 'list' ? 'Chế độ danh sách' : 'Chế độ lưới';
        return (
          <Button
            key={mode}
            type="button"
            shape="pill"
            variant="drive-ghost"
            size={compact ? 'icon-sm' : 'icon'}
            title={title}
            aria-label={title}
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
            className={
              value === mode
                ? 'bg-accent-soft text-accent hover:bg-accent-soft hover:text-accent'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg dark:hover:bg-surface-3'
            }
          >
            <Icon className={compact ? 'size-3.5' : 'size-4'} />
          </Button>
        );
      })}
    </div>
  );
}
