'use client';

import { MessageCircle } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { closeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';

import { toggleChat } from '../chat.store';
import { useConversations } from '../use-chat';

export function ChatLauncher() {
  const { data = [] } = useConversations();
  const unread = data.reduce((sum, conversation) => sum + conversation.unreadCount, 0);
  return (
    <SimpleTooltip content="Tin nhắn" side="bottom">
      <button
        type="button"
        onClick={() => {
          closeAiAssistant();
          toggleChat();
        }}
        aria-label={unread ? `Tin nhắn, ${unread} chưa đọc` : 'Tin nhắn'}
        className="text-fg-muted hover:bg-surface-3 focus-visible:ring-accent relative grid size-9 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2"
      >
        <MessageCircle className="size-[18px]" />
        {unread > 0 && (
          <span className="bg-danger absolute -top-1 -right-1 rounded-full px-1 text-[10px] font-semibold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
    </SimpleTooltip>
  );
}
