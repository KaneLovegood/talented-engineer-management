'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { closeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { useChatRealtime, useConversations } from '@/features/chat/use-chat';
import { CompanionDrawer } from '@/features/companion-panel/components/companion-drawer';
import { CompanionFullViewMenu } from '@/features/companion-panel/components/companion-full-view-menu';
import { CompanionMobileRail } from '@/features/companion-panel/components/companion-mobile-rail';
import { CompanionRail } from '@/features/companion-panel/components/companion-rail';
import { CompanionRevealButton } from '@/features/companion-panel/components/companion-reveal-button';
import { useWorkflowTaskWatcher } from '@/features/companion-panel/hooks/use-workflow-task-watcher';
import {
  getCompanionFullView,
  subscribeToCompanionFullView,
} from '@/features/companion-panel/lib/companion-full-view';
import { getCompanionWidth } from '@/features/companion-panel/lib/companion-width';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import { useTaskCompletionStore } from '@/features/companion-panel/stores/task-completion.store';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

// Lazy-loaded companion drawer panels (only downloaded when opened)
const CalendarPanel = dynamic(
  () => import('./panels/calendar-panel').then((m) => m.CalendarPanel),
  { ssr: false },
);
const NotesPanel = dynamic(() => import('./panels/notes-panel').then((m) => m.NotesPanel), {
  ssr: false,
});
const TasksPanel = dynamic(() => import('./panels/tasks-panel').then((m) => m.TasksPanel), {
  ssr: false,
});
const ChatPanel = dynamic(
  () => import('@/features/chat/components/chat-panel').then((m) => m.ChatPanel),
  { ssr: false },
);

const TOOL_TITLES: Record<CompanionTool, string> = {
  calendar: 'Lịch',
  notes: 'Ghi chú',
  tasks: 'Nhiệm vụ',
  contacts: 'Tin nhắn',
  messages: 'Tin nhắn',
};

function CompanionToolContent({ tool }: { tool: CompanionTool }) {
  if (tool === 'calendar') {
    return <CalendarPanel />;
  }
  if (tool === 'notes') {
    return <NotesPanel />;
  }
  if (tool === 'tasks') {
    return <TasksPanel />;
  }
  return <ChatPanel />;
}

export function CompanionPanel({ fullViewOnly = false }: { fullViewOnly?: boolean }) {
  useChatRealtime();
  const { data: conversations = [] } = useConversations();
  const unreadMessagesCount = conversations.reduce((sum, item) => sum + item.unreadCount, 0);
  const { actionableTasksCount } = useWorkflowTaskWatcher(!fullViewOnly);
  const tasksPulseAt = useTaskCompletionStore((state) => state.iconPulseAt);
  const activeTool = useCompanionPanelStore((state) => state.activeTool);
  const isRailHidden = useCompanionPanelStore((state) => state.isRailHidden);
  const openTool = useCompanionPanelStore((state) => state.openTool);
  const activateTool = useCompanionPanelStore((state) => state.activateTool);
  const closeDrawer = useCompanionPanelStore((state) => state.closeDrawer);
  const toggleRail = useCompanionPanelStore((state) => state.toggleRail);
  const fullView = useSyncExternalStore(
    subscribeToCompanionFullView,
    getCompanionFullView,
    () => null,
  );

  // Sync --companion-width CSS variable
  useEffect(() => {
    if (fullViewOnly) {
      return;
    }
    const width = fullView ? '0px' : getCompanionWidth({ isRailHidden, activeTool });
    document.documentElement.style.setProperty('--companion-width', width);

    return () => {
      document.documentElement.style.setProperty('--companion-width', '0px');
    };
  }, [isRailHidden, activeTool, fullView, fullViewOnly]);

  // Global keyboard shortcuts (Alt+A to toggle rail, Esc to close drawer)
  useEffect(() => {
    if (fullView || fullViewOnly) {
      return;
    }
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
  }, [toggleRail, closeDrawer, activeTool, fullView, fullViewOnly]);

  if (fullView) {
    return createPortal(
      <FullViewCompanion
        host={fullView}
        unreadCount={unreadMessagesCount}
        pendingTasksCount={actionableTasksCount}
      />,
      fullView,
    );
  }

  if (fullViewOnly) {
    return null;
  }

  return (
    <>
      <div className="hidden lg:block" data-appearance-companion>
        {isRailHidden ? (
          <CompanionRevealButton
            onReveal={toggleRail}
            unreadCount={unreadMessagesCount}
            pendingTasksCount={actionableTasksCount}
          />
        ) : (
          <CompanionRail
            activeTool={activeTool}
            onSelect={(tool) => {
              closeAiAssistant();
              openTool(tool);
            }}
            onHide={toggleRail}
            unreadMessagesCount={unreadMessagesCount}
            pendingTasksCount={actionableTasksCount}
            tasksPulseAt={tasksPulseAt}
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
        pendingTasksCount={actionableTasksCount}
        tasksPulseAt={tasksPulseAt}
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
          pendingTasksCount={actionableTasksCount}
        >
          <CompanionToolContent tool={activeTool} />
        </CompanionDrawer>
      )}
    </>
  );
}

function FullViewCompanion({
  host,
  unreadCount,
  pendingTasksCount,
}: {
  host: HTMLElement;
  unreadCount: number;
  pendingTasksCount: number;
}) {
  const [tool, setTool] = useState<CompanionTool | null>(null);
  const selectTool = (nextTool: CompanionTool) => {
    closeAiAssistant();
    setTool(nextTool);
  };

  return (
    <>
      <CompanionFullViewMenu
        host={host}
        onSelect={selectTool}
        unreadCount={unreadCount}
        pendingTasksCount={pendingTasksCount}
      />
      {tool && (
        <CompanionDrawer
          fullView
          activeTool={tool}
          title={TOOL_TITLES[tool]}
          onClose={() => setTool(null)}
          onSelectTool={selectTool}
          unreadMessagesCount={unreadCount}
          pendingTasksCount={pendingTasksCount}
        >
          <CompanionToolContent tool={tool} />
        </CompanionDrawer>
      )}
    </>
  );
}
