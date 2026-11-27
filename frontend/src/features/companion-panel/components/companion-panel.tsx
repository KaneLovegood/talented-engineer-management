'use client';

import { useEffect } from 'react';

import { closeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { ChatPanel } from '@/features/chat/components/chat-panel';
import { useChatRealtime, useConversations } from '@/features/chat/use-chat';
import { CompanionDrawer } from '@/features/companion-panel/components/companion-drawer';
import { CompanionMobileRail } from '@/features/companion-panel/components/companion-mobile-rail';
import { CompanionRail } from '@/features/companion-panel/components/companion-rail';
import { CompanionRevealButton } from '@/features/companion-panel/components/companion-reveal-button';
import { getCompanionWidth } from '@/features/companion-panel/lib/companion-width';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

// Panel components (lazy or imported)
import { CalendarPanel } from './panels/calendar-panel';
import { NotesPanel } from './panels/notes-panel';
import { TasksPanel } from './panels/tasks-panel';

const TOOL_TITLES: Record<CompanionTool, string> = {
  calendar: 'Lịch',
  notes: 'Ghi chú',
  tasks: 'Nhiệm vụ',
  contacts: 'Tin nhắn',
  messages: 'Tin nhắn',
};

export function CompanionPanel() {
  useChatRealtime();
  const { data: conversations = [] } = useConversations();
  const unreadMessagesCount = conversations.reduce((sum, item) => sum + item.unreadCount, 0);
  const activeTool = useCompanionPanelStore((state) => state.activeTool);
  const isRailHidden = useCompanionPanelStore((state) => state.isRailHidden);
  const openTool = useCompanionPanelStore((state) => state.openTool);
  const activateTool = useCompanionPanelStore((state) => state.activateTool);
  const closeDrawer = useCompanionPanelStore((state) => state.closeDrawer);
  const toggleRail = useCompanionPanelStore((state) => state.toggleRail);

  // Sync --companion-width CSS variable
  useEffect(() => {
    const width = getCompanionWidth({ isRailHidden, activeTool });
    document.documentElement.style.setProperty('--companion-width', width);

    return () => {
      document.documentElement.style.setProperty('--companion-width', '0px');
    };
  }, [isRailHidden, activeTool]);

  // Global keyboard shortcuts (Alt+A to toggle rail, Esc to close drawer)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.altKey && (e.code === 'KeyA' || e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        toggleRail();
      } else if (e.key === 'Escape' && activeTool) {
        e.preventDefault();
        closeDrawer();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleRail, closeDrawer, activeTool]);

  return (
    <>
      <div className="hidden lg:block" data-appearance-companion>
        {isRailHidden ? (
          <CompanionRevealButton onReveal={toggleRail} unreadCount={unreadMessagesCount} />
        ) : (
          <CompanionRail
            activeTool={activeTool}
            onSelect={(tool) => {
              closeAiAssistant();
              openTool(tool);
            }}
            onHide={toggleRail}
            unreadMessagesCount={unreadMessagesCount}
          />
        )}
      </div>

      <CompanionMobileRail
        activeTool={isRailHidden ? null : activeTool}
        onSelect={(tool) => {
          closeAiAssistant();
          activateTool(tool);
        }}
        unreadMessagesCount={unreadMessagesCount}
      />

      {activeTool && !isRailHidden && (
        <CompanionDrawer
          activeTool={activeTool}
          title={TOOL_TITLES[activeTool]}
          onClose={closeDrawer}
          onSelectTool={(tool) => {
            closeAiAssistant();
            activateTool(tool);
          }}
          unreadMessagesCount={unreadMessagesCount}
        >
          {activeTool === 'calendar' && <CalendarPanel />}
          {activeTool === 'notes' && <NotesPanel />}
          {activeTool === 'tasks' && <TasksPanel />}
          {(activeTool === 'messages' || activeTool === 'contacts') && <ChatPanel />}
        </CompanionDrawer>
      )}
    </>
  );
}
