'use client';

import { DriveSheetMain } from '@/components/ui/drive-surface';

import { useStaffStartHub } from './staff-start-hub/hooks/use-staff-start-hub';
import { StartHubCommandBar } from './staff-start-hub/ui/start-hub-command-bar';
import { StartHubGreeting } from './staff-start-hub/ui/start-hub-greeting';
import { StartHubStream } from './staff-start-hub/ui/start-hub-stream';

/** Monolith Minimal start hub for staff, shown on dashboard home and new workspace tabs. */
export function StaffStartHub() {
  const hub = useStaffStartHub();

  const isSearching = hub.query.trim().length > 0;
  const activeOptionId =
    isSearching && hub.searchEntries.length > 0 ? `start-hub-opt-${hub.selectedIndex}` : undefined;

  return (
    <DriveSheetMain
      scrollClassName="flex flex-col"
      backdrop={
        <div className="flex h-full w-full items-start justify-center px-6 pt-16 lg:items-center lg:pt-0">
          <img
            src="/iuh.svg"
            alt=""
            draggable={false}
            className="h-auto w-[260px] opacity-[0.065] saturate-[0.65] sm:w-[340px] lg:w-[440px] lg:-translate-y-4 dark:opacity-[0.08] dark:brightness-150 dark:saturate-[0.45]"
          />
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-center px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:pt-16">
        <StartHubGreeting
          dateLabel={hub.dateLabel}
          timeLabel={hub.timeLabel}
          greeting={hub.greeting}
          displayName={hub.displayName}
          activeCyclesSummary={hub.activeCyclesSummary}
        />

        <div className="mt-7 w-full">
          <StartHubCommandBar
            inputRef={hub.searchInputRef}
            query={hub.query}
            isSearching={isSearching}
            hasResults={hub.searchEntries.length > 0}
            activeOptionId={activeOptionId}
            quickActions={hub.quickActions}
            onQueryChange={hub.handleQueryChange}
            onKeyDown={hub.handleSearchKeyDown}
            onSelectQuickAction={hub.handleSelectQuickAction}
          />
        </div>

        <StartHubStream
          query={hub.query}
          isSearchingRemote={hub.isSearchingRemote}
          searchEntries={hub.searchEntries}
          selectedIndex={hub.selectedIndex}
          activeTab={hub.activeTab}
          resumeEntries={hub.resumeEntries}
          dockModules={hub.dockModules}
          allModules={hub.allModules}
          modulesExpanded={hub.modulesExpanded}
          feedItems={hub.feedItems}
          hasAnyNotifications={hub.hasAnyNotifications}
          unreadCount={hub.unreadCount}
          unreadOnly={hub.unreadOnly}
          onTabChange={hub.setActiveTab}
          onSelectedIndexChange={hub.setSelectedIndex}
          onSelectSearchEntry={hub.handleSelectSearchEntry}
          onClearSearch={() => hub.handleQueryChange('')}
          onSelectResume={hub.handleSelectResume}
          onToggleModulesExpanded={hub.handleToggleModulesExpanded}
          onToggleUnreadOnly={hub.handleToggleUnreadOnly}
          onSelectNotification={hub.handleSelectNotification}
        />
      </div>
    </DriveSheetMain>
  );
}
