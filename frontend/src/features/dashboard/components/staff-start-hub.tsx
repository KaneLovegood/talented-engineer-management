'use client';

import { Palette, Pencil } from 'lucide-react';
import dynamic from 'next/dynamic';

import { DriveSheetMain } from '@/components/ui/drive-surface';

import { useStaffStartHub } from './staff-start-hub/hooks/use-staff-start-hub';
import { StartHubCommandBar } from './staff-start-hub/ui/start-hub-command-bar';
import { StartHubGreeting } from './staff-start-hub/ui/start-hub-greeting';
import { StartHubHighlights } from './staff-start-hub/ui/start-hub-highlights';
import { StartHubShortcutGrid } from './staff-start-hub/ui/start-hub-shortcut-grid';
import { StartHubTopBar } from './staff-start-hub/ui/start-hub-top-bar';

const StartHubSearchResults = dynamic(() =>
  import('./staff-start-hub/ui/start-hub-search-results').then((m) => m.StartHubSearchResults),
);

const StartHubCustomizeHost = dynamic(
  () =>
    import('./staff-start-hub/ui/start-hub-customize-host').then((m) => m.StartHubCustomizeHost),
  { ssr: false },
);

/** Chrome-clean staff home page shown on /dashboard and new workspace tabs. */
export function StaffStartHub() {
  const hub = useStaffStartHub();

  const isSearching = hub.query.trim().length > 0;
  const activeOptionId =
    isSearching && hub.searchEntries.length > 0 ? `start-hub-opt-${hub.selectedIndex}` : undefined;

  return (
    <>
      <DriveSheetMain
        scrollClassName="flex flex-col"
        footer={
          <div className="flex w-full items-center justify-center px-4 pt-3 pb-2 sm:justify-end sm:px-6 lg:px-6 lg:pt-1 lg:pb-4">
            <button
              type="button"
              onClick={() => hub.openCustomize('appearance')}
              className="bg-accent-soft text-accent hover:bg-accent-soft/80 focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-xs font-semibold shadow-xs transition-all focus-visible:outline-2 active:scale-[0.98]"
            >
              <Palette aria-hidden="true" className="size-3.5 sm:hidden" />
              <Pencil aria-hidden="true" className="hidden size-3.5 sm:inline-block" />
              <span>Tùy chỉnh trang chủ</span>
            </button>
          </div>
        }
      >
        <div className="flex min-h-full w-full flex-1 flex-col px-4 pt-2 pb-2 sm:px-6 sm:pt-3 lg:px-8 lg:py-0">
          {/* Quiet Chrome Top-Right Bar */}
          <StartHubTopBar
            allModules={hub.allModules}
            shortcutBadges={hub.shortcutBadges}
            unreadCount={hub.unreadCount}
            canAccessCalendar={hub.canAccessCalendar}
            canAccessNotifications={hub.canAccessNotifications}
            onSelectModule={hub.handleSelectModule}
            onOpenCustomize={hub.openCustomize}
          />

          {/* Centered Chrome Focal Workspace */}
          <div className="mx-auto my-auto flex w-full max-w-[780px] flex-col items-center py-4 sm:py-6 lg:py-3">
            <StartHubGreeting
              dateLabel={hub.dateLabel}
              timeLabel={hub.timeLabel}
              greeting={hub.greeting}
              displayName={hub.displayName}
            />

            <div className="mt-5 w-full sm:mt-6">
              <StartHubCommandBar
                inputRef={hub.searchInputRef}
                query={hub.query}
                isSearching={isSearching}
                hasResults={hub.searchEntries.length > 0}
                activeOptionId={activeOptionId}
                quickActions={hub.quickActions}
                canUseAi={hub.canUseAi}
                assistantName={hub.assistantName}
                onQueryChange={hub.handleQueryChange}
                onKeyDown={hub.handleSearchKeyDown}
                onSelectQuickAction={hub.handleSelectQuickAction}
                onAskAi={() => hub.handleAskAi()}
              />
            </div>

            {isSearching ? (
              <StartHubSearchResults
                query={hub.query}
                isSearchingRemote={hub.isSearchingRemote}
                searchEntries={hub.searchEntries}
                selectedIndex={hub.selectedIndex}
                fallbackModules={hub.shortcutModules}
                canUseAi={hub.canUseAi}
                assistantName={hub.assistantName}
                onSelectedIndexChange={hub.setSelectedIndex}
                onSelectSearchEntry={hub.handleSelectSearchEntry}
                onClearSearch={() => hub.handleQueryChange('')}
                onAskAi={() => hub.handleAskAi()}
              />
            ) : (
              <div className="mt-5 flex w-full flex-col sm:mt-4">
                {/* On mobile (< sm): circular shortcuts come FIRST for 1-thumb access;
                    on tablet/desktop (sm+): 2 soft highlight cards sit directly below Omnibox like Chrome. */}
                <StartHubHighlights
                  cards={hub.highlightCards}
                  onSelect={hub.handleSelectHighlight}
                  className="order-2 mt-6 sm:order-1 sm:mt-0"
                />

                <StartHubShortcutGrid
                  shortcuts={hub.shortcutModules}
                  shortcutBadges={hub.shortcutBadges}
                  quickActions={hub.quickActions}
                  canAddMore={hub.pinnedShortcutIds.length < hub.maxShortcuts}
                  onSelectModule={hub.handleSelectModule}
                  onRemoveShortcut={hub.handleTogglePinnedShortcut}
                  onOpenShortcutsCustomize={() => hub.openCustomize('shortcuts')}
                  onSelectQuickAction={hub.handleSelectQuickAction}
                  className="order-1 sm:order-2 sm:mt-6"
                />
              </div>
            )}
          </div>
        </div>
      </DriveSheetMain>

      {hub.customizeTab !== null ? (
        <StartHubCustomizeHost
          userId={hub.userId}
          activeTab={hub.customizeTab}
          onTabChange={hub.openCustomize}
          onClose={hub.closeCustomize}
          canAccessAppearance={hub.canAccessAppearance}
          allModules={hub.allModules}
          pinnedShortcutIds={hub.pinnedShortcutIds}
          maxShortcuts={hub.maxShortcuts}
          isCustomShortcuts={hub.isCustomShortcuts}
          onToggleShortcut={hub.handleTogglePinnedShortcut}
          onResetShortcuts={hub.handleResetShortcuts}
          onSelectModule={hub.handleSelectModule}
        />
      ) : null}
    </>
  );
}
