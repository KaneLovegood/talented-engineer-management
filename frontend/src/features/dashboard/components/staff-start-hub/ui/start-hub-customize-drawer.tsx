'use client';

import {
  ArrowUpRight,
  Check,
  LayoutGrid,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { AppearanceQuickPalette } from '@/features/system-config/components/tabs/appearance-quick-palette';
import type { PaletteMode } from '@/features/system-config/lib/appearance-palette';
import type { AppearanceTheme } from '@/features/system-config/types/appearance-theme.types';
import { cn } from '@/lib/utils';

import type { CustomizeDrawerTab } from '../hooks/use-staff-start-hub';
import type { AppearanceSaveStatus } from '../hooks/use-start-hub-appearance';
import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubCustomizeDrawerProps {
  activeTab: CustomizeDrawerTab | null;
  onTabChange: (tab: CustomizeDrawerTab) => void;
  onClose: () => void;
  // Appearance state
  theme: AppearanceTheme;
  currentMode: PaletteMode;
  saveStatus: AppearanceSaveStatus;
  isResettingTheme: boolean;
  canAccessAppearance: boolean;
  onThemeChange: (theme: AppearanceTheme) => void;
  onModeChange: (mode: PaletteMode) => void;
  onResetTheme: () => void;
  onRetryThemeSave: () => void;
  // Shortcuts state
  allModules: StartHubItem[];
  pinnedShortcutIds: readonly string[];
  maxShortcuts: number;
  isCustomShortcuts: boolean;
  onToggleShortcut: (moduleId: string) => void;
  onResetShortcuts: () => void;
  onSelectModule: (mod: StartHubItem, inNewTab: boolean) => void;
}

export function StartHubCustomizeDrawer({
  activeTab,
  onTabChange,
  onClose,
  theme,
  currentMode,
  saveStatus,
  isResettingTheme,
  canAccessAppearance,
  onThemeChange,
  onModeChange,
  onResetTheme,
  onRetryThemeSave,
  allModules,
  pinnedShortcutIds,
  maxShortcuts,
  isCustomShortcuts,
  onToggleShortcut,
  onResetShortcuts,
  onSelectModule,
}: StartHubCustomizeDrawerProps) {
  const isOpen = activeTab !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const pinnedSet = new Set(pinnedShortcutIds);
  const atLimit = pinnedShortcutIds.length >= maxShortcuts;

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="Tùy chỉnh trang chủ"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="animate-in fade-in fixed inset-0 bg-slate-900/30 backdrop-blur-[1px] duration-150"
      />

      <aside className="border-line bg-surface animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-right-4 fixed inset-x-0 bottom-0 flex max-h-[86dvh] flex-col rounded-t-[28px] border-t shadow-2xl duration-200 sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[392px] sm:max-w-[calc(100vw-1.5rem)] sm:rounded-[24px] sm:border">
        {/* Mobile bottom-sheet handle */}
        <div aria-hidden="true" className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <span className="bg-line-strong/70 h-1 w-10 rounded-full" />
        </div>

        {/* Header */}
        <div className="border-line flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <h2 className="font-heading text-fg text-base font-semibold">Tùy chỉnh trang chủ</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng tùy chỉnh"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent grid size-9 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2"
          >
            <X aria-hidden="true" className="size-4.5" />
          </button>
        </div>

        {/* 2-Tab Segmented Switcher */}
        <div className="px-5 pt-3.5">
          <div
            role="tablist"
            aria-label="Mục tùy chỉnh"
            className="bg-surface-2 grid grid-cols-2 rounded-full p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'appearance'}
              onClick={() => onTabChange('appearance')}
              className={cn(
                'focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all focus-visible:outline-2',
                activeTab === 'appearance'
                  ? 'bg-surface text-accent shadow-2xs'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              <Palette aria-hidden="true" className="size-3.5" />
              <span>Màu sắc</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'shortcuts'}
              onClick={() => onTabChange('shortcuts')}
              className={cn(
                'focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all focus-visible:outline-2',
                activeTab === 'shortcuts'
                  ? 'bg-surface text-accent shadow-2xs'
                  : 'text-fg-muted hover:text-fg',
              )}
            >
              <LayoutGrid aria-hidden="true" className="size-3.5" />
              <span>
                Lối tắt ({pinnedShortcutIds.length}/{maxShortcuts})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {activeTab === 'appearance' ? (
            <div className="space-y-5">
              {/* Save status + Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  role="status"
                  aria-live="polite"
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                    saveStatus === 'error'
                      ? 'bg-danger-soft text-danger'
                      : saveStatus === 'saved'
                        ? 'bg-ok-soft text-ok'
                        : saveStatus === 'saving'
                          ? 'bg-warn-soft text-warn'
                          : 'bg-surface-2 text-fg-muted',
                  )}
                >
                  {saveStatus === 'saving'
                    ? 'Đang lưu màu…'
                    : saveStatus === 'saved'
                      ? 'Đã lưu cho tài khoản'
                      : saveStatus === 'error'
                        ? 'Chưa lưu được'
                        : 'Áp dụng riêng cho bạn'}
                </span>

                <div className="flex items-center gap-1.5">
                  {saveStatus === 'error' ? (
                    <Button
                      type="button"
                      variant="drive-primary"
                      shape="pill"
                      size="xs"
                      onClick={onRetryThemeSave}
                    >
                      Thử lại
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="xs"
                    disabled={isResettingTheme}
                    onClick={onResetTheme}
                  >
                    <RotateCcw aria-hidden="true" className="size-3" />
                    <span>Mặc định</span>
                  </Button>
                </div>
              </div>

              {/* Light / Dark Mode Switch */}
              <div className="space-y-2">
                <p className="text-fg text-xs font-semibold">Chế độ hiển thị</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={currentMode === 'light'}
                    onClick={() => onModeChange('light')}
                    className={cn(
                      'focus-visible:outline-accent flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-colors focus-visible:outline-2',
                      currentMode === 'light'
                        ? 'border-accent bg-accent-soft/75 text-accent'
                        : 'border-line bg-surface-2/60 text-fg-muted hover:bg-surface-2 hover:text-fg',
                    )}
                  >
                    <Sun aria-hidden="true" className="size-4" />
                    <span>Giao diện sáng</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={currentMode === 'dark'}
                    onClick={() => onModeChange('dark')}
                    className={cn(
                      'focus-visible:outline-accent flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-colors focus-visible:outline-2',
                      currentMode === 'dark'
                        ? 'border-accent bg-accent-soft/75 text-accent'
                        : 'border-line bg-surface-2/60 text-fg-muted hover:bg-surface-2 hover:text-fg',
                    )}
                  >
                    <Moon aria-hidden="true" className="size-4" />
                    <span>Giao diện tối</span>
                  </button>
                </div>
              </div>

              {/* 15 Chrome Color Palettes + Custom Pipette */}
              <div className="space-y-2.5">
                <div>
                  <p className="text-fg text-xs font-semibold">Bảng màu chủ đề</p>
                  <p className="text-fg-muted mt-0.5 text-xs">
                    Chọn bảng màu chuẩn Chrome hoặc tự chọn màu bất kỳ.
                  </p>
                </div>
                <AppearanceQuickPalette
                  theme={theme}
                  onChange={onThemeChange}
                  columnsClassName="grid-cols-5 gap-2 sm:grid-cols-4 sm:gap-2.5"
                />
              </div>

              {canAccessAppearance ? (
                <div className="border-line border-t pt-3.5">
                  <Link
                    href="/dashboard/system-config/appearance"
                    onClick={onClose}
                    className="text-accent hover:bg-accent-soft/50 focus-visible:outline-accent flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2"
                  >
                    <span>Tùy chỉnh nâng cao (font chữ, cỡ chữ, chi tiết)</span>
                    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                  </Link>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-fg-muted text-xs">
                  Chọn tối đa {maxShortcuts} lối tắt hiển thị trên trang chủ.
                </p>
                {isCustomShortcuts ? (
                  <button
                    type="button"
                    onClick={onResetShortcuts}
                    className="text-accent hover:bg-accent-soft/60 focus-visible:outline-accent inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2"
                  >
                    <RotateCcw aria-hidden="true" className="size-3" />
                    <span>Mặc định</span>
                  </button>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                {allModules.map((mod) => {
                  const Icon = mod.icon;
                  const isPinned = pinnedSet.has(mod.id);
                  const disabledAdd = !isPinned && atLimit;

                  return (
                    <div
                      key={mod.id}
                      className={cn(
                        'flex items-center gap-2 rounded-2xl border p-2 transition-colors',
                        isPinned
                          ? 'border-accent/35 bg-accent-soft/35'
                          : 'border-line bg-surface hover:bg-surface-2/60',
                      )}
                    >
                      <button
                        type="button"
                        disabled={disabledAdd}
                        aria-pressed={isPinned}
                        onClick={() => onToggleShortcut(mod.id)}
                        className="focus-visible:outline-accent flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-left transition-opacity focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span
                          className={cn(
                            'grid size-9 shrink-0 place-items-center rounded-full',
                            isPinned ? 'bg-accent text-accent-on' : 'bg-surface-2 text-accent',
                          )}
                        >
                          <Icon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-fg block truncate text-[13px] font-medium">
                            {mod.title}
                          </span>
                          <span className="text-fg-muted block truncate text-xs">
                            {mod.description}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            'grid size-7 shrink-0 place-items-center rounded-full text-xs',
                            isPinned ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-fg-muted',
                          )}
                        >
                          {isPinned ? (
                            <Check className="size-3.5 stroke-[2.5]" />
                          ) : (
                            <Plus className="size-3.5" />
                          )}
                        </span>
                      </button>

                      <button
                        type="button"
                        title={`Mở ${mod.title}`}
                        aria-label={`Mở ${mod.title}`}
                        onClick={(event) => {
                          onClose();
                          onSelectModule(mod, event.ctrlKey || event.metaKey);
                        }}
                        className="text-fg-muted hover:bg-surface-2 hover:text-accent focus-visible:outline-accent grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2"
                      >
                        <ArrowUpRight aria-hidden="true" className="size-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
