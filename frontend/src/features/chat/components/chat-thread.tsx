'use client';

import { ArrowLeft, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getApiErrorMessage } from '@/lib/api-error';

import { useChatStore } from '../chat.store';
import type { ChatPeer } from '../types';
import { useChatThread } from '../use-chat';

export function ChatThread({ peer, onBack }: { peer: ChatPeer; onBack: () => void }) {
  const { query, send, read, userId } = useChatThread(peer.id);
  const connection = useChatStore((state) => state.connection);
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState<{ content: string; clientMessageId: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const acknowledged = useRef<string | null>(null);
  const sending = useRef(false);
  const messages = [...(query.data?.pages ?? [])].reverse().flatMap((page) => page.messages);
  const latest = query.data?.pages[0]?.messages.at(-1);
  const latestId = latest?.id;
  const recipient = query.data?.pages[0]?.peer ?? peer;
  const canSend = recipient.canMessage && query.isSuccess;
  const markRead = read.mutate;

  useEffect(() => {
    if (!latestId) {
      return;
    }
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [latestId]);

  useEffect(() => {
    const unread = query.data?.pages[0]?.messages.some(
      (message) => message.recipientId === userId && !message.readAt,
    );
    const acknowledge = () => {
      if (
        !unread ||
        !latest ||
        document.visibilityState !== 'visible' ||
        acknowledged.current === latest.id
      ) {
        return;
      }
      acknowledged.current = latest.id;
      markRead(latest.id, {
        onError: () => {
          acknowledged.current = null;
        },
      });
    };
    acknowledge();
    document.addEventListener('visibilitychange', acknowledge);
    return () => document.removeEventListener('visibilitychange', acknowledge);
  }, [latest, query.data, markRead, userId]);

  const submit = async (retry = false) => {
    if (sending.current || send.isPending || !canSend) {
      return;
    }
    const input =
      failed && (retry || failed.content === draft.trim())
        ? failed
        : { content: draft.trim(), clientMessageId: crypto.randomUUID() };
    if (!input.content) {
      return;
    }
    sending.current = true;
    setError(null);
    try {
      await send.mutateAsync(input);
      setDraft('');
      setFailed(null);
      bottomRef.current?.scrollIntoView({ block: 'nearest' });
    } catch (cause) {
      setFailed(input);
      setError(
        getApiErrorMessage(cause, { fallback: 'Không gửi được tin nhắn. Vui lòng thử lại.' }),
      );
    } finally {
      sending.current = false;
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const loadEarlier = async () => {
    const container = scrollRef.current;
    const oldHeight = container?.scrollHeight ?? 0;
    await query.fetchNextPage();
    requestAnimationFrame(() => {
      if (container) {
        container.scrollTop += container.scrollHeight - oldHeight;
      }
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line flex items-center gap-2 border-b p-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label="Quay lại hội thoại"
          onClick={onBack}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div className="min-w-0">
          <h3 className="text-fg truncate text-sm font-semibold">{recipient.name}</h3>
          <p className="text-fg-muted truncate text-xs">{recipient.email}</p>
        </div>
      </div>
      {connection !== 'connected' && (
        <p role="status" className="text-fg-muted bg-surface-2 px-4 py-2 text-xs">
          {connection === 'connecting'
            ? 'Đang kết nối…'
            : 'Đang kết nối lại. Tin nhắn sẽ tự đồng bộ.'}
        </p>
      )}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
      >
        {query.hasNextPage && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            disabled={query.isFetchingNextPage}
            onClick={() => void loadEarlier()}
          >
            Tin nhắn trước đó
          </Button>
        )}
        {query.isLoading && (
          <p role="status" className="text-fg-muted text-center text-sm">
            Đang tải hội thoại…
          </p>
        )}
        {query.isError && (
          <div role="alert" className="space-y-2 text-sm">
            <p>Không tải được hội thoại.</p>
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              Thử lại
            </Button>
          </div>
        )}
        {query.isSuccess && messages.length === 0 && (
          <p className="text-fg-muted py-8 text-center text-sm">
            Gửi lời chào để bắt đầu trao đổi với {peer.name}.
          </p>
        )}
        <div
          role="log"
          aria-label={`Tin nhắn với ${peer.name}`}
          aria-live="polite"
          aria-relevant="additions"
          className="space-y-3"
        >
          {messages.map((message) => {
            const own = message.senderId === userId;
            return (
              <div
                key={message.id}
                className={`flex flex-col ${own ? 'items-end' : 'items-start'}`}
              >
                <p
                  className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm wrap-anywhere whitespace-pre-wrap ${own ? 'bg-accent-soft text-fg' : 'bg-surface-2 text-fg'}`}
                >
                  {message.content}
                </p>
                <p className="text-fg-subtle mt-1 text-[11px]">
                  <time
                    dateTime={message.createdAt}
                    title={new Date(message.createdAt).toLocaleString('vi-VN')}
                  >
                    {new Date(message.createdAt).toLocaleString('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                  {own && ` · ${message.readAt ? 'Đã đọc' : 'Đã gửi'}`}
                </p>
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="border-line shrink-0 space-y-2 border-t p-3"
      >
        {!recipient.canMessage && (
          <p className="text-fg-muted text-xs">
            Không thể gửi thêm: tài khoản đã ngừng hoạt động hoặc phân công chương trình đã thay
            đổi.
          </p>
        )}
        {error && (
          <div role="alert" className="text-danger text-xs">
            <p>{error}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={send.isPending || !canSend}
              onClick={() => void submit(true)}
            >
              Gửi lại
            </Button>
          </div>
        )}
        <label htmlFor="chat-message" className="text-fg block text-xs font-medium">
          Tin nhắn
        </label>
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            id="chat-message"
            aria-busy={send.isPending}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setFailed(null);
              setError(null);
            }}
            maxLength={4000}
            rows={2}
            disabled={!canSend}
            readOnly={send.isPending}
            placeholder="Nhập tin nhắn…"
            className="border-line text-fg focus-visible:ring-accent min-h-10 min-w-0 flex-1 resize-none rounded-xl border p-2 text-sm outline-none focus-visible:ring-2 disabled:opacity-60"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void submit();
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            className="size-10"
            aria-label="Gửi tin nhắn"
            disabled={!canSend || !draft.trim() || send.isPending}
          >
            <Send className="size-4" />
          </Button>
        </div>
        <p className="text-fg-subtle text-[11px]">Enter để gửi · Shift+Enter để xuống dòng</p>
      </form>
    </div>
  );
}
