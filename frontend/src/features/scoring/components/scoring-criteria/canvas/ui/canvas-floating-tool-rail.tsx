'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import type { MobileDocumentLayoutMode } from '@/components/ui/a4-mobile-viewport';
import {
  MaterialAddIcon,
  MaterialAutoAwesomeIcon,
  MaterialCloseIcon,
  MaterialDescriptionIcon,
  MaterialLinkIcon,
  MaterialSmartphoneIcon,
  MaterialTuneIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CanvasSidebarTab } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { cn } from '@/lib/utils';

export interface CanvasFloatingToolRailProps {
  activeTab: CanvasSidebarTab;
  children: ReactNode;
  criteriaMode: boolean;
  isOpen: boolean;
  mobileLayout?: {
    isCompact: boolean;
    layoutMode: MobileDocumentLayoutMode;
    onToggleLayoutMode: () => void;
  };
  onClose: () => void;
  onToggleTab: (tab: CanvasSidebarTab) => void;
  unassignedCriteriaCount?: number;
}

/**
 * Thanh công cụ & ngăn chỉnh sửa gắn cạnh phải (desktop) và thanh đáy cố định (điện thoại):
 * - Không chồng nhiều thanh nổi lên nội dung tờ đơn.
 * - Tự thích ứng nền sáng / tối theo cài đặt người dùng.
 */
export function CanvasFloatingToolRail({
  activeTab,
  children,
  criteriaMode,
  isOpen,
  mobileLayout,
  onClose,
  onToggleTab,
  unassignedCriteriaCount = 0,
}: CanvasFloatingToolRailProps) {
  const showUnassignedBadge = criteriaMode && unassignedCriteriaCount > 0;

  const railButtons: ReadonlyArray<{
    activeClass: string;
    badge?: number;
    icon: typeof MaterialAddIcon;
    key: CanvasSidebarTab;
    label: string;
    mobileLabel: string;
  }> = [
    {
      activeClass: 'bg-drive-blue-container text-drive-blue-on-container',
      icon: MaterialAddIcon,
      key: 'BLOCKS',
      label: 'Thêm mục mới',
      mobileLabel: 'Thêm',
    },
    {
      activeClass: 'bg-ok-soft text-ok',
      badge: showUnassignedBadge ? unassignedCriteriaCount : undefined,
      icon: criteriaMode ? MaterialLinkIcon : MaterialAutoAwesomeIcon,
      key: 'VARIABLES',
      label: criteriaMode ? 'Gán tiêu chí' : 'Biến tự động',
      mobileLabel: criteriaMode ? 'Tiêu chí' : 'Biến',
    },
    {
      activeClass: 'bg-warn-soft text-warn',
      icon: MaterialTuneIcon,
      key: 'STYLE',
      label: 'Định dạng mục',
      mobileLabel: 'Định dạng',
    },
  ];

  const activeMeta =
    activeTab === 'BLOCKS'
      ? {
          icon: MaterialAddIcon,
          iconClass: 'text-drive-blue',
          title: 'Thêm mục mới',
        }
      : activeTab === 'VARIABLES'
        ? {
            icon: criteriaMode ? MaterialLinkIcon : MaterialAutoAwesomeIcon,
            iconClass: 'text-ok',
            title: criteriaMode ? 'Gán tiêu chí' : 'Biến tự động',
          }
        : {
            icon: MaterialTuneIcon,
            iconClass: 'text-warn',
            title: 'Định dạng mục',
          };
  const ActiveHeaderIcon = activeMeta.icon;

  const focusedPanelInner = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-line/70 flex h-13 shrink-0 items-center justify-between gap-2 border-b px-4 select-none">
        <div className="flex min-w-0 items-center gap-2.5">
          <ActiveHeaderIcon className={cn('size-4.5 shrink-0', activeMeta.iconClass)} />
          <h3 className="text-fg truncate text-[13.5px] font-semibold tracking-[-0.01em]">
            {activeMeta.title}
          </h3>
          {activeTab === 'VARIABLES' && showUnassignedBadge ? (
            <span className="bg-warn-soft text-warn inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums">
              Còn {unassignedCriteriaCount}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng công cụ"
          title="Đóng (Esc)"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          <MaterialCloseIcon className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3.5">{children}</div>
    </div>
  );

  const mobileSheet =
    typeof document !== 'undefined' && isOpen
      ? createPortal(
          <div
            className="fixed inset-0 z-[145] flex items-end bg-black/40 backdrop-blur-[1px] md:hidden dark:bg-black/60 print:hidden"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                onClose();
              }
            }}
          >
            <section
              data-canvas-floating-window="true"
              aria-label={activeMeta.title}
              className="border-line/80 bg-drive-surface text-fg flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-[24px] border-t pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span aria-hidden="true" className="bg-line-strong/70 h-1 w-10 rounded-full" />
              </div>
              {focusedPanelInner}
            </section>
          </div>,
          document.body,
        )
      : null;

  const showLayoutToggleOnMobile = Boolean(mobileLayout?.isCompact);
  const isMobileReflow = mobileLayout?.layoutMode === 'mobile';

  return (
    <>
      {/* Desktop: Ngăn menu & thanh 3 nút gắn cố định cạnh phải khung toàn màn hình */}
      <div className="hidden shrink-0 md:flex print:hidden">
        {isOpen ? (
          <aside
            data-canvas-floating-window="true"
            aria-label={activeMeta.title}
            className="border-line/70 bg-drive-surface text-fg flex w-[320px] shrink-0 flex-col border-l xl:w-[344px]"
          >
            {focusedPanelInner}
          </aside>
        ) : null}

        <div
          role="toolbar"
          aria-label="Thanh công cụ chỉnh sửa mẫu đơn"
          className="border-line/70 bg-drive-surface flex w-14 shrink-0 flex-col items-center gap-2 border-l py-3.5 select-none"
        >
          {railButtons.map(({ activeClass, badge, icon: Icon, key, label }) => {
            const isSelected = isOpen && activeTab === key;
            return (
              <SimpleTooltip key={key} content={label} side="left">
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={isSelected}
                  onClick={() => onToggleTab(key)}
                  className={cn(
                    'focus-visible:ring-accent/40 relative flex size-10 cursor-pointer items-center justify-center rounded-xl transition-colors duration-150 outline-none focus-visible:ring-2 active:scale-95',
                    isSelected ? activeClass : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                  )}
                >
                  <Icon className="size-5" />
                  {badge !== undefined ? (
                    <span className="bg-warn text-warn-on absolute -top-0.5 -right-0.5 inline-flex min-w-4.5 items-center justify-center rounded-full px-1 py-px text-[9.5px] leading-tight font-bold tabular-nums shadow-xs">
                      {badge}
                    </span>
                  ) : null}
                </button>
              </SimpleTooltip>
            );
          })}
        </div>
      </div>

      {/* Mobile: Thanh công cụ đáy cố định đồng nhất (không đè lên tờ đơn) */}
      <nav
        aria-label="Công cụ chỉnh sửa mẫu đơn"
        className={cn(
          'border-line/70 bg-drive-surface text-fg grid shrink-0 gap-1 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] select-none md:hidden print:hidden',
          showLayoutToggleOnMobile ? 'grid-cols-4' : 'grid-cols-3',
        )}
      >
        {railButtons.map(({ activeClass, badge, icon: Icon, key, mobileLabel }) => {
          const isSelected = isOpen && activeTab === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggleTab(key)}
              className={cn(
                'focus-visible:ring-accent/40 relative flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 active:scale-95',
                isSelected ? activeClass : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
              )}
            >
              <span className="relative">
                <Icon className="size-5" />
                {badge !== undefined ? (
                  <span className="bg-warn text-warn-on absolute -top-1.5 -right-2.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] leading-tight font-bold tabular-nums">
                    {badge}
                  </span>
                ) : null}
              </span>
              <span className="truncate">{mobileLabel}</span>
            </button>
          );
        })}

        {showLayoutToggleOnMobile && mobileLayout ? (
          <button
            type="button"
            onClick={mobileLayout.onToggleLayoutMode}
            aria-label={
              isMobileReflow ? 'Chuyển sang bố cục in khổ A4' : 'Chuyển sang chế độ đọc di động'
            }
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 active:scale-95"
          >
            {isMobileReflow ? (
              <MaterialDescriptionIcon className="text-drive-blue size-5" />
            ) : (
              <MaterialSmartphoneIcon className="text-drive-blue size-5" />
            )}
            <span className="truncate">{isMobileReflow ? 'Khổ A4' : 'Di động'}</span>
          </button>
        ) : null}
      </nav>

      {mobileSheet}
    </>
  );
}
