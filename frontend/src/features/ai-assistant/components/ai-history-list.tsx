'use client';

import { Check, MessageSquare, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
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
  onStartNew?: () => void;
}

interface DateGroup {
  items: AiConversationSummary[];
  label: string;
}

function groupConversationsByDate(items: AiConversationSummary[]): DateGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOf7Days = startOfToday - 7 * 86_400_000;

  const buckets: Record<string, AiConversationSummary[]> = {
    'Hôm nay': [],
    'Hôm qua': [],
    '7 ngày qua': [],
    'Trước đó': [],
  };

  for (const item of items) {
    const ts = new Date(item.updatedAt).getTime();
    if (ts >= startOfToday) {
      buckets['Hôm nay'].push(item);
    } else if (ts >= startOfYesterday) {
      buckets['Hôm qua'].push(item);
    } else if (ts >= startOf7Days) {
      buckets['7 ngày qua'].push(item);
    } else {
      buckets['Trước đó'].push(item);
    }
  }

  return Object.entries(buckets)
    .filter(([, groupItems]) => groupItems.length > 0)
    .map(([label, groupItems]) => ({ items: groupItems, label }));
}

export function AiHistoryList({
  activeConversationId,
  conversations,
  isDeleting,
  isLoading,
  onDelete,
  onSelect,
  onStartNew,
}: AiHistoryListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const filtered = needle
      ? conversations.filter(
          (c) =>
            c.title.toLowerCase().includes(needle) ||
            c.lastMessagePreview.toLowerCase().includes(needle),
        )
      : conversations;
    return groupConversationsByDate(filtered);
  }, [conversations, searchQuery]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {conversations.length > 0 && (
        <div className="bg-surface shrink-0 border-b border-black/6 px-3.5 py-2.5 dark:border-white/8">
          <div className="bg-surface-2/75 focus-within:border-drive-blue/70 focus-within:bg-surface focus-within:ring-drive-blue/12 flex items-center gap-2 rounded-full border border-black/8 px-3 py-1.5 transition-all focus-within:ring-2 dark:border-white/10">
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

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5">
        {isLoading && (
          <div className="space-y-2 py-2">
            <div className="bg-surface-2 h-16 animate-pulse rounded-2xl" />
            <div className="bg-surface-2 h-16 animate-pulse rounded-2xl" />
            <div className="bg-surface-2 h-16 animate-pulse rounded-2xl" />
          </div>
        )}

        {!isLoading && grouped.length === 0 && (
          <div className="flex flex-col items-center py-12 text-center">
            <span className="bg-surface-2/80 text-fg-subtle mb-3 flex size-11 items-center justify-center rounded-2xl">
              <MessageSquare className="size-5" />
            </span>
            <p className="text-fg text-sm font-semibold">
              {searchQuery.trim()
                ? 'Không tìm thấy hội thoại phù hợp'
                : 'Chưa có lịch sử hội thoại'}
            </p>
            <p className="text-fg-subtle mt-1 max-w-60 text-xs leading-relaxed">
              {searchQuery.trim()
                ? 'Thử nhập từ khóa khác để tìm lại cuộc trò chuyện.'
                : 'Các cuộc hỏi đáp của bạn sẽ được lưu tại đây để dễ dàng tra cứu lại.'}
            </p>
            {!searchQuery.trim() && onStartNew && (
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                onClick={onStartNew}
                className="mt-4"
              >
                <Plus className="size-3.5" />
                <span>Bắt đầu cuộc trò chuyện</span>
              </Button>
            )}
          </div>
        )}

        {grouped.map((group) => (
          <section key={group.label} className="space-y-1.5">
            <p className="text-fg-subtle px-1 text-[11px] font-semibold">{group.label}</p>
            <div className="space-y-1.5">
              {group.items.map((conv) => {
                const isConfirming = pendingDeleteId === conv.conversationId;
                const isActive = conv.conversationId === activeConversationId;
                return (
                  <div
                    key={conv.conversationId}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 transition-colors duration-150',
                      isActive
                        ? 'bg-drive-blue-container/50 ring-drive-blue/20 ring-1'
                        : 'bg-surface-2/50 hover:bg-surface-2',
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
                      <p className="text-fg-subtle mt-1 text-[10px] tabular-nums">
                        {new Date(conv.updatedAt).toLocaleString('vi-VN', {
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                          month: '2-digit',
                        })}{' '}
                        · {conv.messageCount} tin nhắn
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
                            className="text-fg-subtle hover:bg-surface-2 flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors"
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
                          className="text-fg-subtle hover:bg-danger-soft hover:text-danger flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-all disabled:opacity-50 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </SimpleTooltip>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
