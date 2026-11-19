'use client';

import { Trash2 } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

import type { AiConversationSummary } from '../types';

interface AiHistoryListProps {
  activeConversationId: string | null;
  conversations: AiConversationSummary[];
  isDeleting: boolean;
  isLoading: boolean;
  onDelete: (conversationId: string) => void;
  onSelect: (conversationId: string) => void;
}

export function AiHistoryList({
  activeConversationId,
  conversations,
  isDeleting,
  isLoading,
  onDelete,
  onSelect,
}: AiHistoryListProps) {
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3.5">
      {isLoading && <p className="text-fg-muted py-6 text-center text-xs">Đang tải lịch sử...</p>}

      {!isLoading && conversations.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-fg text-sm font-medium">Chưa có lịch sử hội thoại</p>
          <p className="text-fg-subtle mt-1 text-xs">
            Đặt câu hỏi đầu tiên để Trợ lý ảo KSTN hỗ trợ bạn.
          </p>
        </div>
      )}

      {conversations.map((conv) => (
        <div
          key={conv.conversationId}
          className={cn(
            'border-line/70 flex items-center justify-between gap-2 rounded-2xl border p-3 transition-colors',
            conv.conversationId === activeConversationId
              ? 'bg-drive-blue-container/40 border-drive-blue/30'
              : 'bg-surface hover:bg-surface-2',
          )}
        >
          <button
            type="button"
            onClick={() => onSelect(conv.conversationId)}
            className="min-w-0 flex-1 cursor-pointer text-left outline-none"
          >
            <p className="text-fg truncate text-xs font-semibold">{conv.title}</p>
            <p className="text-fg-muted mt-0.5 truncate text-[11px]">{conv.lastMessagePreview}</p>
            <p className="text-fg-subtle mt-1 text-[10px]">
              {new Date(conv.updatedAt).toLocaleString('vi-VN', {
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                month: '2-digit',
              })}{' '}
              · {conv.messageCount} tin
            </p>
          </button>

          <SimpleTooltip side="left" content="Xóa hội thoại">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onDelete(conv.conversationId)}
              aria-label={`Xóa hội thoại ${conv.title}`}
              className="text-fg-subtle hover:bg-surface-3 hover:text-danger flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-50"
            >
              <Trash2 className="size-3.5" />
            </button>
          </SimpleTooltip>
        </div>
      ))}
    </div>
  );
}
