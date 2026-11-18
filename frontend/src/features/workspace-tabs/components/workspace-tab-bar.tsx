'use client';

import { Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { SimpleTooltip } from '@/components/ui/tooltip';

import { getWorkspaceIcon, hasActiveDraftForTab } from '../lib/route-meta';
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

  if (!isHydrated || tabs.length === 0) {
    return <div className="hidden min-w-0 flex-1 lg:block" />;
  }

  const isMaxTabs = tabs.length >= MAX_WORKSPACE_TABS;
  const canCloseTabs = tabs.length > 1;
  const draggedIndex = draggedTabId ? tabs.findIndex((tab) => tab.id === draggedTabId) : -1;

  const handleActivate = (tab: WorkspaceTab) => {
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
        className="hidden h-full min-w-0 flex-1 items-end gap-1.5 overflow-visible pr-3 pb-1.5 pl-6 lg:flex"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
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
            <div key={tab.id} className="relative flex max-w-[220px] min-w-[68px] flex-1 items-end">
              {isDropTarget ? (
                <span
                  aria-hidden="true"
                  className={`bg-accent pointer-events-none absolute top-1.5 bottom-1.5 z-30 w-0.5 rounded-full ${
                    dropSide === 'left' ? '-left-1' : '-right-1'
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
                  className={`group focus-visible:ring-surface-tint/40 relative flex h-10 w-full cursor-pointer items-center rounded-xl outline-none select-none ${
                    tabs.length > 1 ? 'active:cursor-grabbing' : ''
                  } ${isDragging ? 'scale-[0.97] opacity-40' : ''} ${
                    isActive ? 'z-20' : 'z-10 hover:z-20'
                  }`}
                >
                  {/* GPU-composited card surface (no height reflow) */}
                  <span
                    aria-hidden="true"
                    style={
                      isActive
                        ? { backgroundColor: 'var(--theme-sheet-bg, var(--color-bg))' }
                        : undefined
                    }
                    className={`pointer-events-none absolute inset-0 origin-bottom rounded-xl border transition-[transform,background-color,border-color,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isActive
                        ? 'border-line/60 group-hover:border-accent/45 -translate-y-1 scale-y-100 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.14)]'
                        : 'translate-y-0 scale-y-[0.8] border-transparent bg-[color-mix(in_srgb,var(--theme-sidebar-hover)_60%,transparent)] group-hover:-translate-y-1 group-hover:scale-y-100 group-hover:bg-(--theme-sheet-bg,var(--color-bg)) group-hover:shadow-sm'
                    }`}
                  />

                  {/* Content layer moves linearly without scaling text/icons */}
                  <span
                    style={isActive ? { color: 'var(--color-accent)' } : undefined}
                    className={`relative z-10 flex w-full min-w-0 items-center gap-1.5 px-2.5 text-xs transition-[transform,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isActive
                        ? '-translate-y-1 font-semibold'
                        : 'text-fg-muted group-hover:text-fg translate-y-1 font-medium group-hover:-translate-y-1'
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`size-3.5 shrink-0 transition-colors duration-200 ${
                        isActive ? 'text-accent' : 'text-fg-subtle group-hover:text-accent/80'
                      }`}
                    />
                    <span className="min-w-0 flex-1 truncate">{displayTitle}</span>

                    {hasDraft ? (
                      <span
                        aria-label="Đang nhập dở"
                        className="size-2 shrink-0 rounded-full bg-amber-500"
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
                        className={`focus-visible:ring-surface-tint/40 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full transition-colors outline-none hover:bg-slate-400/20 ${
                          isActive
                            ? 'opacity-80 hover:opacity-100'
                            : 'opacity-45 group-hover:opacity-100'
                        }`}
                      >
                        <X aria-hidden="true" className="size-3" />
                      </button>
                    ) : null}
                  </span>
                </div>
              </SimpleTooltip>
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
            className="text-fg-muted hover:text-accent focus-visible:ring-surface-tint/40 mb-0.5 ml-0.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-all duration-150 outline-none hover:-translate-y-0.5 hover:bg-(--theme-sidebar-hover) focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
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
