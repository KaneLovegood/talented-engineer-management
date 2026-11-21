'use client';

import {
  ChevronUp,
  FileText,
  Image as ImageIcon,
  Mic,
  Minus,
  Send,
  Smile,
  SquarePen,
  ThumbsUp,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { closeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';

import { useChatStore } from '../chat.store';
import type { ChatPeer } from '../types';
import { useChatContacts, useChatThread, useConversations } from '../use-chat';

export function FloatingChatWidget() {
  const { isOpen, isMinimized, peer, closeChat, minimizeChat, openChat, setPeer } = useChatStore();
  const { data: conversations = [] } = useConversations();
  const unreadTotal = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  // Target conversation to open: prioritize the one with unread messages, then current peer, then most recent
  const latestUnreadConversation = conversations.find((c) => c.unreadCount > 0);
  const targetPeer = latestUnreadConversation?.peer ?? peer ?? conversations[0]?.peer ?? null;

  const handleOpenChat = () => {
    closeAiAssistant();
    openChat(targetPeer);
  };

  // If not open at all, show the floating FAB (with unread badge if any)
  if (!isOpen) {
    return (
      <div className="fixed right-18 bottom-5 z-40 hidden sm:block">
        <SimpleTooltip
          content={
            latestUnreadConversation
              ? `Tin nhắn từ ${latestUnreadConversation.peer.name}`
              : 'Mở tin nhắn'
          }
          side="left"
        >
          <button
            type="button"
            onClick={handleOpenChat}
            aria-label={
              unreadTotal > 0
                ? `Mở tin nhắn ${latestUnreadConversation ? `từ ${latestUnreadConversation.peer.name}` : ''} (${unreadTotal} chưa đọc)`
                : 'Mở tin nhắn'
            }
            className="group relative flex size-12 cursor-pointer items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-800 shadow-xl transition-all hover:scale-105 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <SquarePen className="size-5 transition-transform group-hover:scale-110" />
            {unreadTotal > 0 && (
              <span className="bg-danger absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full px-1 py-0.5 text-[10px] font-bold text-white shadow-xs">
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            )}
          </button>
        </SimpleTooltip>
      </div>
    );
  }

  const handleHeaderClick = () => {
    if (isMinimized) {
      openChat(targetPeer);
    } else {
      minimizeChat();
    }
  };

  return (
    <div
      role="region"
      aria-label="Cửa sổ trò chuyện"
      className={`fixed z-40 flex flex-col overflow-hidden border border-slate-200/90 bg-white shadow-2xl transition-[height] duration-200 dark:border-slate-800 dark:bg-slate-900 ${
        isMinimized
          ? 'right-18 bottom-0 h-12 w-[280px] cursor-pointer rounded-t-xl border-b-0 hover:bg-slate-50 sm:w-[320px] dark:hover:bg-slate-800/80'
          : 'fixed inset-x-2 bottom-2 h-[490px] max-h-[85vh] rounded-t-2xl sm:inset-x-auto sm:right-18 sm:bottom-0 sm:w-[360px]'
      }`}
    >
      {/* Messenger-style Header - click to toggle minimize/maximize */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleHeaderClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleHeaderClick();
          }
        }}
        aria-label={isMinimized ? 'Mở rộng cửa sổ tin nhắn' : 'Thu nhỏ cửa sổ tin nhắn'}
        className="border-line/60 flex h-12 shrink-0 cursor-pointer items-center justify-between border-b bg-white px-3.5 select-none dark:bg-slate-900"
      >
        <div className="flex min-w-0 items-center gap-2">
          {peer ? (
            <>
              <div
                className={`relative flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${getAvatarBgClass(
                  peer.name,
                )}`}
              >
                {getAvatarInitial(peer.name)}
                {unreadTotal > 0 && isMinimized && (
                  <span className="bg-danger absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-white dark:ring-slate-900" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {peer.name}
                </h3>
              </div>
            </>
          ) : (
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Tin nhắn mới</h3>
          )}
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <SimpleTooltip content={isMinimized ? 'Mở rộng' : 'Thu nhỏ'} side="bottom">
            <button
              type="button"
              onClick={handleHeaderClick}
              aria-label={isMinimized ? 'Mở rộng cửa sổ tin nhắn' : 'Thu nhỏ cửa sổ tin nhắn'}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {isMinimized ? <ChevronUp className="size-4" /> : <Minus className="size-4" />}
            </button>
          </SimpleTooltip>
          <SimpleTooltip content="Đóng" side="bottom">
            <button
              type="button"
              onClick={closeChat}
              aria-label="Đóng cửa sổ tin nhắn"
              className="grid size-7 cursor-pointer place-items-center rounded-full font-bold text-purple-600 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/50"
            >
              <X className="size-4.5 stroke-[2.5]" />
            </button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Recipient row & Body only visible when not minimized */}
      {!isMinimized && (
        <>
          <RecipientSelector peer={peer} onSelectPeer={setPeer} onClearPeer={() => setPeer(null)} />
          {peer ? (
            <MessengerChatThread peer={peer} />
          ) : (
            <PeerPicker onSelect={(selected) => setPeer(selected)} />
          )}
        </>
      )}
    </div>
  );
}

function RecipientSelector({
  peer,
  onClearPeer,
}: {
  peer: ChatPeer | null;
  onClearPeer: () => void;
  onSelectPeer: (peer: ChatPeer) => void;
}) {
  return (
    <div className="border-line/60 flex items-center gap-2 border-b px-3.5 py-2 text-xs">
      <span className="font-semibold text-slate-500 dark:text-slate-400">Đến:</span>
      {peer ? (
        <div className="flex items-center gap-1.5 rounded-md bg-[#e7f3ff] px-2.5 py-1 text-xs font-semibold text-[#0084ff] dark:bg-blue-950/70 dark:text-blue-300">
          <span className="max-w-[200px] truncate">{peer.name}</span>
          <button
            type="button"
            onClick={onClearPeer}
            aria-label={`Bỏ chọn ${peer.name}`}
            className="flex size-3.5 cursor-pointer items-center justify-center rounded-full hover:bg-blue-200/60 dark:hover:bg-blue-900"
          >
            <X className="size-2.5 stroke-[3]" />
          </button>
        </div>
      ) : (
        <span className="text-slate-400 italic">Chọn người nhận từ danh sách dưới đây</span>
      )}
    </div>
  );
}

function PeerPicker({ onSelect }: { onSelect: (peer: ChatPeer) => void }) {
  const [search, setSearch] = useState('');
  const contacts = useChatContacts();
  const conversations = useConversations();

  const query = search.trim().toLowerCase();

  const conversationPeers = (conversations.data ?? []).map((c) => c.peer);
  const contactPeers = contacts.data ?? [];

  // Combine unique peers
  const combinedMap = new Map<string, ChatPeer>();
  for (const p of conversationPeers) {
    combinedMap.set(p.id, p);
  }
  for (const p of contactPeers) {
    if (!combinedMap.has(p.id)) {
      combinedMap.set(p.id, p);
    }
  }

  const allPeers = Array.from(combinedMap.values()).filter(
    (p) => !query || p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="border-b border-slate-100 p-3 dark:border-slate-800">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc email..."
          autoFocus
          className="w-full rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {allPeers.length === 0 ? (
          <p className="p-4 text-center text-xs text-slate-400">Không tìm thấy người phù hợp</p>
        ) : (
          allPeers.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <div
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${getAvatarBgClass(
                  item.name,
                )}`}
              >
                {getAvatarInitial(item.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {item.name}
                </p>
                <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                  {item.programNames.join(', ') || item.email}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function MessengerChatThread({ peer }: { peer: ChatPeer }) {
  const { query, send, read, userId } = useChatThread(peer.id);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const acknowledged = useRef<string | null>(null);

  const messages = [...(query.data?.pages ?? [])].reverse().flatMap((page) => page.messages);
  const latest = query.data?.pages[0]?.messages.at(-1);
  const latestId = latest?.id;
  const recipient = query.data?.pages[0]?.peer ?? peer;
  const canSend = recipient.canMessage && query.isSuccess;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [latestId, messages.length]);

  useEffect(() => {
    const unread = query.data?.pages[0]?.messages.some(
      (m) => m.recipientId === userId && !m.readAt,
    );
    if (!unread || !latest || acknowledged.current === latest.id) {
      return;
    }
    acknowledged.current = latest.id;
    read.mutate(latest.id, {
      onError: () => {
        acknowledged.current = null;
      },
    });
  }, [latest, query.data, read, userId]);

  const handleSend = (textToSend?: string) => {
    const content = (textToSend ?? draft).trim();
    if (!content || !canSend || send.isPending) {
      return;
    }
    send.mutate({
      content,
      clientMessageId: crypto.randomUUID(),
    });
    setDraft('');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-900">
      {/* Scrollable Message List */}
      <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-3.5">
        {query.hasNextPage && (
          <div className="text-center">
            <button
              type="button"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
              className="text-[11px] font-semibold text-blue-600 hover:underline"
            >
              {query.isFetchingNextPage ? 'Đang tải...' : 'Xem tin nhắn trước'}
            </button>
          </div>
        )}

        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div
              className={`mb-2 flex size-14 items-center justify-center rounded-full text-lg font-bold text-white shadow-xs ${getAvatarBgClass(
                peer.name,
              )}`}
            >
              {getAvatarInitial(peer.name)}
            </div>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{peer.name}</p>
            <p className="text-[11px] text-slate-400">Hãy bắt đầu cuộc trò chuyện!</p>
          </div>
        )}

        {messages.map((message, idx) => {
          const isOwn = message.senderId === userId;
          const isLastOwn = isOwn && idx === messages.length - 1;

          return (
            <div
              key={message.id}
              className={`flex items-end gap-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}
            >
              {!isOwn && (
                <div
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${getAvatarBgClass(
                    peer.name,
                  )}`}
                >
                  {getAvatarInitial(peer.name)}
                </div>
              )}

              <div className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[240px] px-3.5 py-2 text-xs leading-relaxed break-words whitespace-pre-wrap ${
                    isOwn
                      ? 'rounded-2xl rounded-br-xs bg-[#0084ff] text-white'
                      : 'rounded-2xl rounded-bl-xs bg-[#f0f2f5] text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                  }`}
                >
                  {message.content}
                </div>

                {isLastOwn && (
                  <span className="mt-0.5 text-[10px] text-slate-400">
                    {message.readAt ? 'Đã xem' : 'Đã gửi'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Messenger-style Input Footer (Image 1) */}
      <div className="border-t border-slate-100 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-1.5"
        >
          {/* Action Icons (Mic, Image, Sticker, GIF) */}
          <div className="flex items-center text-[#0084ff]">
            <SimpleTooltip content="Ghi âm" side="top">
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Mic className="size-4" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip content="Gửi ảnh" side="top">
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ImageIcon className="size-4" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip content="Biểu tượng cảm xúc" side="top">
              <button
                type="button"
                onClick={() => setDraft((prev) => `${prev}😊`)}
                className="flex size-7 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Smile className="size-4" />
              </button>
            </SimpleTooltip>
            <SimpleTooltip content="Tệp đính kèm" side="top">
              <button
                type="button"
                className="flex size-7 items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FileText className="size-4" />
              </button>
            </SimpleTooltip>
          </div>

          {/* Messenger Pill Input ("Aa") */}
          <div className="flex flex-1 items-center rounded-full bg-[#f0f2f5] px-3 py-1.5 focus-within:ring-1 focus-within:ring-[#0084ff] dark:bg-slate-800">
            <input
              ref={inputRef}
              type="text"
              aria-label="Tin nhắn"
              aria-busy={send.isPending}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Aa"
              disabled={!canSend}
              readOnly={send.isPending}
              className="w-full bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
            />
          </div>

          {/* Send or ThumbsUp button (Facebook style) */}
          {draft.trim() ? (
            <button
              type="submit"
              disabled={!canSend || send.isPending}
              aria-label="Gửi tin nhắn"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-[#0084ff] transition-transform hover:bg-blue-50 active:scale-95 dark:hover:bg-slate-800"
            >
              <Send className="size-4.5 fill-[#0084ff]" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend || send.isPending}
              onClick={() => handleSend('👍')}
              aria-label="Gửi biểu tượng thích"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-[#0084ff] transition-transform hover:bg-blue-50 active:scale-95 dark:hover:bg-slate-800"
            >
              <ThumbsUp className="size-4.5 fill-[#0084ff]" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
