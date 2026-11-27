'use client';

import { type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

import {
  MaterialAutoAwesomeIcon,
  MaterialCloseIcon,
  MaterialLinkIcon,
  MaterialTuneIcon,
} from '@/components/ui/material-icons';
import type { CanvasDrawerTab } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { cn } from '@/lib/utils';

interface CanvasInspectorDrawerProps {
  activeTab: CanvasDrawerTab;
  children: ReactNode;
  criteriaMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  onTabChange: (tab: CanvasDrawerTab) => void;
  unassignedCriteriaCount?: number;
}

/**
 * Bảng công cụ mở theo nhu cầu (đóng mặc định để tờ A4 rộng tối đa):
 * - Desktop (`lg+`): Thẻ nổi cạnh tờ A4 không có backdrop (kéo-thả mượt trực tiếp lên giấy).
 * - Mobile (`< lg`): Bottom sheet portal trượt lên.
 * Chỉ gồm 2 tab trọng tâm: `Tiêu chí` (hoặc `Biến tự động`) và `Tùy chỉnh`.
 */
export function CanvasInspectorDrawer({
  activeTab,
  children,
  criteriaMode,
  isOpen,
  onClose,
  onTabChange,
  unassignedCriteriaCount = 0,
}: CanvasInspectorDrawerProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (
        document.querySelector(
          '[role="menu"], [role="dialog"][aria-modal="true"]:not([data-canvas-drawer="true"])',
        )
      ) {
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const tabs: ReadonlyArray<{
    activeClass: string;
    badge?: number;
    icon: typeof MaterialLinkIcon;
    iconClass: string;
    key: CanvasDrawerTab;
    label: string;
  }> = [
    {
      activeClass: 'bg-[#E6F4EA] text-[#1E8E3E] dark:bg-[#34A853]/20 dark:text-[#81C995]',
      badge: criteriaMode && unassignedCriteriaCount > 0 ? unassignedCriteriaCount : undefined,
      icon: criteriaMode ? MaterialLinkIcon : MaterialAutoAwesomeIcon,
      iconClass: 'text-[#34A853] dark:text-[#81C995]',
      key: 'VARIABLES',
      label: criteriaMode ? 'Tiêu chí' : 'Biến tự động',
    },
    {
      activeClass: 'bg-[#FEF7E0] text-[#B06000] dark:bg-[#FBBC04]/20 dark:text-[#FDD663]',
      icon: MaterialTuneIcon,
      iconClass: 'text-[#FBBC04] dark:text-[#FDD663]',
      key: 'STYLE',
      label: 'Tùy chỉnh',
    },
  ];

  const drawerInner = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-line/70 flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
        <div
          role="tablist"
          aria-label="Ngăn công cụ mẫu đơn"
          className="bg-surface-2 grid flex-1 grid-cols-2 gap-0.5 rounded-full p-0.5 text-xs"
        >
          {tabs.map(({ activeClass, badge, icon: Icon, iconClass, key, label }) => {
            const isSelected = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onTabChange(key)}
                className={cn(
                  'focus-visible:ring-accent/40 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2',
                  isSelected
                    ? cn(activeClass, 'shadow-2xs')
                    : 'text-fg-muted hover:text-fg font-medium',
                )}
              >
                <Icon className={cn('size-3.5 shrink-0', iconClass)} />
                <span>{label}</span>
                {badge !== undefined ? (
                  <span className="inline-flex min-w-4.5 items-center justify-center rounded-full bg-amber-500/20 px-1.5 py-px text-[10px] font-bold text-amber-800 tabular-nums dark:bg-amber-400/25 dark:text-amber-200">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng công cụ"
          title="Đóng (Esc)"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors outline-none focus-visible:ring-2"
        >
          <MaterialCloseIcon className="size-4" />
        </button>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {children}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop docked floating card beside A4 canvas */}
      <aside
        aria-label="Bảng công cụ mẫu đơn"
        className="border-line/85 bg-drive-surface hidden w-[336px] shrink-0 overflow-hidden rounded-2xl border shadow-[0_8px_28px_rgba(15,23,42,0.08)] lg:sticky lg:top-3 lg:flex lg:max-h-[calc(var(--drive-sheet-scroll-h,calc(100dvh_-_6rem))_-_1.75rem)] lg:flex-col print:hidden dark:shadow-[0_8px_28px_rgba(0,0,0,0.4)]"
      >
        {drawerInner}
      </aside>

      {/* Mobile / compact bottom sheet */}
      {typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[110] flex items-end bg-slate-950/45 backdrop-blur-[1px] lg:hidden print:hidden"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  onClose();
                }
              }}
            >
              <section
                role="dialog"
                aria-modal="true"
                data-canvas-drawer="true"
                aria-label="Bảng công cụ mẫu đơn"
                className="border-line/85 bg-drive-surface flex max-h-[78dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t shadow-2xl"
              >
                <div className="flex justify-center pt-2 pb-0.5">
                  <span aria-hidden="true" className="bg-line-strong h-1 w-10 rounded-full" />
                </div>
                {drawerInner}
              </section>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
