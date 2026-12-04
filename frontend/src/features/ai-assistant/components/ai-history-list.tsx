'use client';

import { Check, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    if (!needle) {
      return conversations;
    }
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(needle) ||
        c.lastMessagePreview.toLowerCase().includes(needle),
    );
  }, [conversations, searchQuery]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {conversations.length > 3 && (
        <div className="border-line/60 shrink-0 border-b px-3.5 py-2.5">
          <div className="border-line bg-surface-2/60 focus-within:border-drive-blue focus-within:bg-surface flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors">
            <Search className="text-fg-subtle size-3.5 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm cuộc trò chuyện..."
              aria-label="Tìm kiếm lịch sử hội thoại"
              className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3.5">
        {isLoading && <p className="text-fg-muted py-6 text-center text-xs">Đang tải lịch sử...</p>}

        {!isLoading && filtered.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-fg text-sm font-medium">
              {searchQuery.trim()
                ? 'Không tìm thấy hội thoại phù hợp'
                : 'Chưa có lịch sử hội thoại'}
            </p>
            <p className="text-fg-subtle mt-1 text-xs">
              {searchQuery.trim()
                ? 'Thử nhập từ khóa khác.'
                : 'Đặt câu hỏi đầu tiên để Trợ lý ảo KSTN hỗ trợ bạn.'}
            </p>
          </div>
        )}

        {filtered.map((conv) => {
          const isConfirming = pendingDeleteId === conv.conversationId;
          return (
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
                <p className="text-fg-muted mt-0.5 truncate text-[11px]">
                  {conv.lastMessagePreview}
                </p>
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

              {isConfirming ? (
                <div className="flex shrink-0 items-center gap-1">
                  <SimpleTooltip side="left" content="Xác nhận xóa">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => {
                        setPendingDeleteId(null);
                        onDelete(conv.conversationId);
                      }}
                      aria-label="Xác nhận xóa hội thoại"
                      className="bg-danger flex size-7 cursor-pointer items-center justify-center rounded-full text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <Check className="size-3.5" />
                    </button>
                  </SimpleTooltip>
                  <SimpleTooltip side="left" content="Hủy">
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      aria-label="Hủy xóa hội thoại"
                      className="text-fg-subtle hover:bg-surface-3 flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
                    >
                      <X className="size-3.5" />
                    </button>
                  </SimpleTooltip>
                </div>
              ) : (
                <SimpleTooltip side="left" content="Xóa hội thoại">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setPendingDeleteId(conv.conversationId)}
                    aria-label={`Xóa hội thoại ${conv.title}`}
                    className="text-fg-subtle hover:bg-surface-3 hover:text-danger flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </SimpleTooltip>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
