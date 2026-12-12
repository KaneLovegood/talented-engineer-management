'use client';

import { Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { SimpleTooltip } from '@/components/ui/tooltip';

import { getWorkspaceIcon, hasActiveDraftForTab } from '../lib/route-meta';
import { syncCurrentWindowHrefToActiveTab } from '../lib/sync-route-query';
import { MAX_WORKSPACE_TABS, type WorkspaceTab } from '../types';
import { useWorkspaceTabsStore } from '../workspace-tabs.store';

interface WorkspaceTabBarProps {
  homeHref: string;
}

export function WorkspaceTabBar({ homeHref }: WorkspaceTabBarProps) {
  const router = useRouter();
  const tabs = useWorkspaceTabsStore((state) => state.tabs);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const drafts = useWorkspaceTabsStore((state) => state.drafts);
  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const activateTab = useWorkspaceTabsStore((state) => state.activateTab);
  const openNewTab = useWorkspaceTabsStore((state) => state.openNewTab);
  const closeTab = useWorkspaceTabsStore((state) => state.closeTab);
  const reorderTab = useWorkspaceTabsStore((state) => state.reorderTab);

  const [pendingCloseTabId, setPendingCloseTabId] = useState<string | null>(null);
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);

  if (!isHydrated || tabs.length === 0) {
    return <div className="hidden min-w-0 flex-1 lg:block" />;
  }

  const isMaxTabs = tabs.length >= MAX_WORKSPACE_TABS;
  const canCloseTabs = tabs.length > 1;
  const draggedIndex = draggedTabId ? tabs.findIndex((tab) => tab.id === draggedTabId) : -1;

  const handleActivate = (tab: WorkspaceTab) => {
    if (tab.id === activeTabId) {
      return;
    }
    syncCurrentWindowHrefToActiveTab();
    const href = activateTab(tab.id);
    if (href) {
      router.push(href);
    }
  };

  const executeCloseTab = (tabId: string) => {
    const { closed, nextHref } = closeTab(tabId);
    if (closed && nextHref) {
      router.push(nextHref);
    }
  };

  const handleRequestClose = (tab: WorkspaceTab) => {
    if (!canCloseTabs) {
      return;
    }
    if (hasActiveDraftForTab(tab, drafts)) {
      setPendingCloseTabId(tab.id);
      return;
    }
    executeCloseTab(tab.id);
  };

  const handleOpenNewTab = () => {
    if (isMaxTabs) {
      return;
    }
    syncCurrentWindowHrefToActiveTab();
    const created = openNewTab(homeHref, { activate: true, insertAfterActive: false });
    if (created) {
      router.push(homeHref);
    }
  };

  const clearDragState = () => {
    setDraggedTabId(null);
    setDragOverTabId(null);
  };

  const pendingCloseTab = pendingCloseTabId
    ? tabs.find((tab) => tab.id === pendingCloseTabId)
    : undefined;

  return (
    <>
      <div
        role="tablist"
        aria-label="Các tab tác vụ đang mở"
        className="hidden h-full min-w-0 flex-1 items-center gap-1 pr-3 pl-4 lg:flex"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
          const nextTab = tabs[index + 1];
          const isDividerHiddenByHover =
            hoveredTabId === tab.id || Boolean(nextTab && hoveredTabId === nextTab.id);
          const showDivider =
            !isActive && Boolean(nextTab) && nextTab.id !== activeTabId && !isDividerHiddenByHover;
          const isDragging = tab.id === draggedTabId;
          const isDropTarget = Boolean(
            draggedTabId && draggedTabId !== tab.id && dragOverTabId === tab.id,
          );
          const dropSide =
            isDropTarget && draggedIndex !== -1 && draggedIndex < index ? 'right' : 'left';
          const hasDraft = hasActiveDraftForTab(tab, drafts);
          const Icon = getWorkspaceIcon(tab.iconKey);
          const displayTitle = tab.customTitle || tab.title;
          const tooltipText = hasDraft ? `${displayTitle} (Đang nhập dở)` : displayTitle;

          return (
            <div
              key={tab.id}
              className="animate-in fade-in-0 slide-in-from-left-2 relative flex max-w-[220px] min-w-[84px] flex-1 items-center duration-200 motion-reduce:animate-none"
            >
              {isDropTarget ? (
                <span
                  aria-hidden="true"
                  className={`bg-accent pointer-events-none absolute top-1.5 bottom-1.5 z-30 w-0.5 rounded-full ${
                    dropSide === 'left' ? '-left-0.5' : '-right-0.5'
                  }`}
                />
              ) : null}

              <SimpleTooltip side="bottom" content={tooltipText} sideOffset={8}>
                <div
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={0}
                  draggable={tabs.length > 1}
                  onDragStart={(event) => {
                    setDraggedTabId(tab.id);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', tab.id);
                  }}
                  onDragOver={(event) => {
                    if (!draggedTabId || draggedTabId === tab.id) {
                      return;
                    }
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    if (dragOverTabId !== tab.id) {
                      setDragOverTabId(tab.id);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const sourceId = draggedTabId || event.dataTransfer.getData('text/plain');
                    if (sourceId && sourceId !== tab.id) {
                      reorderTab(sourceId, tab.id);
                    }
                    clearDragState();
                  }}
                  onDragEnd={clearDragState}
                  onMouseEnter={() => setHoveredTabId(tab.id)}
                  onMouseLeave={() => setHoveredTabId((prev) => (prev === tab.id ? null : prev))}
                  onClick={() => handleActivate(tab)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleActivate(tab);
                    } else if (event.altKey && event.key === 'ArrowLeft' && index > 0) {
                      event.preventDefault();
                      reorderTab(tab.id, tabs[index - 1].id);
                    } else if (
                      event.altKey &&
                      event.key === 'ArrowRight' &&
                      index < tabs.length - 1
                    ) {
                      event.preventDefault();
                      reorderTab(tab.id, tabs[index + 1].id);
                    }
                  }}
                  onAuxClick={(event) => {
                    if (event.button === 1 && canCloseTabs) {
                      event.preventDefault();
                      handleRequestClose(tab);
                    }
                  }}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--theme-sheet-bg, var(--color-bg))',
                          color: 'var(--color-accent)',
                        }
                      : undefined
                  }
                  className={`group focus-visible:ring-surface-tint/40 relative flex h-9 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs transition-[background-color,color,box-shadow,transform] duration-150 ease-out outline-none select-none focus-visible:ring-2 motion-reduce:transition-none ${
                    tabs.length > 1 ? 'active:cursor-grabbing' : ''
                  } ${isDragging ? 'scale-[0.97] opacity-40' : ''} ${
                    isActive
                      ? 'ring-accent/18 font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_-1px_rgba(15,23,42,0.04)] ring-1 dark:shadow-[0_1px_4px_rgba(0,0,0,0.35)]'
                      : 'text-fg-muted hover:text-fg font-medium hover:bg-(--theme-sidebar-hover)'
                  }`}
                >
                  <Icon
                    aria-hidden="true"
                    className={`size-3.5 shrink-0 transition-colors duration-150 ${
                      isActive ? 'text-accent' : 'text-fg-subtle group-hover:text-accent/80'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate">{displayTitle}</span>

                  {hasDraft ? (
                    <span
                      aria-label="Đang nhập dở"
                      className="size-1.5 shrink-0 rounded-full bg-amber-500"
                    />
                  ) : null}

                  {canCloseTabs ? (
                    <button
                      type="button"
                      aria-label={`Đóng tab ${displayTitle}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleRequestClose(tab);
                      }}
                      className={`focus-visible:ring-surface-tint/40 -mr-1 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full transition-colors outline-none ${
                        isActive
                          ? 'text-fg-muted hover:text-fg hover:bg-slate-200/70 dark:hover:bg-white/15'
                          : 'opacity-55 group-hover:opacity-100 hover:bg-slate-400/20 dark:hover:bg-white/15'
                      }`}
                    >
                      <X aria-hidden="true" className="size-3" />
                    </button>
                  ) : null}
                </div>
              </SimpleTooltip>

              {nextTab && nextTab.id !== activeTabId ? (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1/2 -right-0.5 h-4 w-px -translate-y-1/2 bg-slate-400/30 transition-opacity duration-150 dark:bg-white/15 ${
                    showDivider ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ) : null}
            </div>
          );
        })}

        <SimpleTooltip
          side="bottom"
          content={isMaxTabs ? `Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở` : 'Mở tab mới'}
          sideOffset={8}
        >
          <button
            type="button"
            disabled={isMaxTabs}
            aria-label="Mở tab mới"
            onClick={handleOpenNewTab}
            className="text-fg-muted hover:text-accent focus-visible:ring-surface-tint/40 ml-0.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-150 outline-none hover:bg-(--theme-sidebar-hover) focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </SimpleTooltip>
      </div>

      <ConfirmationModal
        isOpen={Boolean(pendingCloseTab)}
        onClose={() => setPendingCloseTabId(null)}
        onConfirm={() => {
          if (pendingCloseTab) {
            const targetId = pendingCloseTab.id;
            setPendingCloseTabId(null);
            executeCloseTab(targetId);
          }
        }}
        variant="warning"
        title="Đóng tab đang nhập dở?"
        description="Dữ liệu chưa lưu trong tab này sẽ bị xóa nếu bạn đóng tab."
        confirmText="Đóng tab"
        cancelText="Giữ lại"
      />
    </>
  );
}
