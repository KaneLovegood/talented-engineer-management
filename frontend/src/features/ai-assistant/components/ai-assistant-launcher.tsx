'use client';

import { Sparkles } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';

import { useAiAssistantStore } from '../ai-assistant.store';

export function AiAssistantLauncher() {
  const isOpen = useAiAssistantStore((state) => state.isOpen);
  const toggleAi = useAiAssistantStore((state) => state.toggleAi);

  return (
    <SimpleTooltip side="bottom" content="Trợ lý AI hỗ trợ (Miễn phí)" sideOffset={6}>
      <button
        type="button"
        data-header-icon-btn
        onClick={toggleAi}
        aria-label={isOpen ? 'Đóng Trợ lý AI KSTN' : 'Mở Trợ lý AI KSTN'}
        aria-pressed={isOpen}
        className={`focus-visible:ring-surface-tint/40 flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 sm:px-3 ${
          isOpen
            ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
            : 'text-drive-blue hover:bg-surface-3'
        }`}
      >
        <Sparkles aria-hidden="true" className="size-[17px] shrink-0" />
        <span className="hidden sm:inline">Hỏi AI</span>
      </button>
    </SimpleTooltip>
  );
}
