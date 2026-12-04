'use client';

import { useEffect } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';

import { useAiAssistantStore } from '../ai-assistant.store';
import { AssistantRobotIcon } from './assistant-robot-icon';

export function AiAssistantLauncher() {
  const { config: systemConfig } = useSystemConfig();
  const assistantConfig = systemConfig?.assistantConfig;
  const isOpen = useAiAssistantStore((state) => state.isOpen);
  const isMinimized = useAiAssistantStore((state) => state.isMinimized);
  const toggleAi = useAiAssistantStore((state) => state.toggleAi);
  const isExpandedOpen = isOpen && !isMinimized;

  const isDisabled = assistantConfig?.enabled === false;

  useEffect(() => {
    if (isDisabled) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyI') {
        event.preventDefault();
        toggleAi();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDisabled, toggleAi]);

  if (isDisabled) {
    return null;
  }

  const assistantName = assistantConfig?.assistantName?.trim() || 'Trợ lý ảo';

  return (
    <SimpleTooltip side="bottom" content={`${assistantName} (Alt+I)`} sideOffset={6}>
      <button
        type="button"
        data-header-icon-btn
        onClick={toggleAi}
        aria-label={isExpandedOpen ? `Đóng ${assistantName}` : `Mở ${assistantName}`}
        aria-pressed={isExpandedOpen}
        className={`group focus-visible:ring-surface-tint/40 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-all duration-200 outline-none focus-visible:ring-2 sm:px-3.5 ${
          isExpandedOpen
            ? 'bg-drive-blue-container text-drive-blue-on-container ring-drive-blue/25 shadow-2xs ring-1'
            : 'text-drive-blue hover:bg-drive-blue-container/45'
        }`}
      >
        <AssistantRobotIcon className="size-5 shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <span className="hidden sm:inline">Trợ lý ảo</span>
      </button>
    </SimpleTooltip>
  );
}
