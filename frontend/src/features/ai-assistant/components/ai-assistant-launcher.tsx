'use client';

import { SimpleTooltip } from '@/components/ui/tooltip';

import { useAiAssistantStore } from '../ai-assistant.store';
import { AssistantRobotIcon } from './assistant-robot-icon';

export function AiAssistantLauncher() {
  const isOpen = useAiAssistantStore((state) => state.isOpen);
  const toggleAi = useAiAssistantStore((state) => state.toggleAi);

  return (
    <SimpleTooltip side="bottom" content="Trợ lý ảo của hệ thống" sideOffset={6}>
      <button
        type="button"
        data-header-icon-btn
        onClick={toggleAi}
        aria-label={isOpen ? 'Đóng Trợ lý ảo KSTN' : 'Mở Trợ lý ảo KSTN'}
        aria-pressed={isOpen}
        className={`focus-visible:ring-surface-tint/40 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 sm:px-3 ${
          isOpen
            ? 'bg-accent-soft text-accent ring-accent/30 shadow-2xs ring-1'
            : 'text-accent hover:bg-surface-3'
        }`}
      >
        <AssistantRobotIcon className="size-5 shrink-0" />
        <span className="hidden sm:inline">Trợ lý ảo</span>
      </button>
    </SimpleTooltip>
  );
}
