'use client';

import { DriveSheetMain } from '@/components/ui/drive-surface';

import { useStaffStartHub } from './staff-start-hub/hooks/use-staff-start-hub';
import { StartHubContextPanels } from './staff-start-hub/ui/start-hub-context-panels';
import { StartHubDock } from './staff-start-hub/ui/start-hub-dock';
import { StartHubGreeting } from './staff-start-hub/ui/start-hub-greeting';
import { StartHubSpotlight } from './staff-start-hub/ui/start-hub-spotlight';

/** Centered Command Spotlight start hub for staff, shown on dashboard home and new workspace tabs. */
export function StaffStartHub() {
  const hub = useStaffStartHub();

  return (
    <DriveSheetMain scrollClassName="flex flex-col">
      <div className="m-auto flex w-full max-w-[760px] flex-col items-center gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <StartHubGreeting
          dateLabel={hub.dateLabel}
          timeLabel={hub.timeLabel}
          greeting={hub.greeting}
          displayName={hub.displayName}
          activeCyclesSummary={hub.activeCyclesSummary}
        />

        <StartHubSpotlight
          inputRef={hub.searchInputRef}
          query={hub.query}
          scope={hub.scope}
          openTabCount={hub.openTabCount}
          createActionCount={hub.createActionCount}
          entries={hub.spotlightEntries}
          selectedIndex={hub.selectedIndex}
          onQueryChange={hub.handleQueryChange}
          onScopeChange={hub.handleScopeChange}
          onSelectedIndexChange={hub.setSelectedIndex}
          onKeyDown={hub.handleSpotlightKeyDown}
          onSelectEntry={hub.handleSelectSpotlight}
        />

        <StartHubContextPanels
          resumeEntries={hub.resumeEntries}
          isFreshSession={hub.isFreshSession}
          feedItems={hub.feedItems}
          feedFilter={hub.feedFilter}
          unreadCount={hub.unreadCount}
          onFeedFilterChange={hub.setFeedFilter}
          onSelectResume={hub.handleSelectResume}
          onSelectNotification={hub.handleSelectNotification}
        />

        <StartHubDock dockModules={hub.dockModules} allModules={hub.allModules} />
      </div>
    </DriveSheetMain>
  );
}
