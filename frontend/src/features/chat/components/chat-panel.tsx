'use client';

import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { AiAssistantPanel } from '@/features/ai-assistant/components/ai-assistant-panel';
import { AssistantRobotIcon } from '@/features/ai-assistant/components/assistant-robot-icon';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { getAvatarBgClass, getAvatarInitial } from '@/lib/avatar-colors';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useChatStore } from '../chat.store';
import { useConversations } from '../use-chat';
import { ChatContactsTab } from './chat-contacts-tab';
import { ChatThread } from './chat-thread';

export function ChatPanel() {
  const peer = useChatStore((state) => state.peer);
  const [tab, setTab] = useState<'inbox' | 'contacts' | 'ai'>('inbox');
  const [search, setSearch] = useState('');
  const [isAddingContact, setIsAddingContact] = useState(false);
  const user = useAuthSessionStore((state) => state.user);
  const { config: systemConfig } = useSystemConfig();
  const isAiEnabled = systemConfig?.assistantConfig?.enabled !== false;
  const activeTab = !isAiEnabled && tab === 'ai' ? 'inbox' : tab;
  const inbox = useConversations();
  const unreadTotal = (inbox.data ?? []).reduce((sum, item) => sum + item.unreadCount, 0);

  if (peer) {
    return (
      <ChatThread key={peer.id} peer={peer} onBack={() => useChatStore.setState({ peer: null })} />
    );
  }

  const matches = (name: string, email: string) =>
    `${name} ${email}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'));

  const badgeClassName =
    activeTab === 'inbox' ? 'bg-white/25 text-current' : 'bg-accent text-white';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line space-y-2.5 border-b p-3.5">
        <div
          className="bg-surface-2 flex rounded-full p-1"
          role="group"
          aria-label="Danh sách tin nhắn"
        >
          <Button
            size="sm"
            variant={activeTab === 'inbox' ? 'default' : 'ghost'}
            onClick={() => {
              setTab('inbox');
              setIsAddingContact(false);
            }}
            className="flex-1 rounded-full px-2 text-xs"
            aria-pressed={activeTab === 'inbox'}
          >
            <span>Hội thoại</span>
            {unreadTotal > 0 && (
              <span
                aria-hidden="true"
                className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold ${badgeClassName}`}
              >
                {unreadTotal > 99 ? '99+' : unreadTotal}
              </span>
            )}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'contacts' ? 'default' : 'ghost'}
            onClick={() => setTab('contacts')}
            className="flex-1 rounded-full px-2 text-xs"
            aria-pressed={activeTab === 'contacts'}
          >
            Liên hệ
          </Button>
          {isAiEnabled && (
            <Button
              size="sm"
              variant={activeTab === 'ai' ? 'default' : 'ghost'}
              onClick={() => {
                setTab('ai');
                setIsAddingContact(false);
              }}
              className="flex-1 gap-1 rounded-full px-2 text-xs"
              aria-pressed={activeTab === 'ai'}
            >
              <AssistantRobotIcon className="size-3.5 shrink-0" />
              <span>Trợ lý AI</span>
            </Button>
          )}
        </div>

        {activeTab !== 'ai' && (
          <div className="border-line bg-surface focus-within:border-primary focus-within:ring-primary/20 flex items-center gap-2 rounded-full border px-3 focus-within:ring-2">
            <Search className="text-fg-subtle size-4 shrink-0" />
            <input
              aria-label="Tìm người nhắn tin"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                activeTab === 'inbox' ? 'Tìm cuộc trò chuyện...' : 'Tìm theo tên hoặc email...'
              }
              className="text-fg h-9 min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Xóa tìm kiếm"
                className="text-fg-subtle hover:text-fg focus-visible:ring-accent flex size-6 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}

        {activeTab === 'contacts' && (
          <button
            type="button"
            onClick={() => setIsAddingContact((prev) => !prev)}
            aria-expanded={isAddingContact}
            className="border-line bg-surface text-primary hover:bg-surface-2 focus-visible:ring-surface-tint/40 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border py-1.5 text-xs font-semibold shadow-2xs transition-colors outline-none focus-visible:ring-2"
          >
            <Plus className="size-3.5" />
            <span>Thêm liên hệ cá nhân</span>
          </button>
        )}
      </div>

      {activeTab === 'ai' ? (
        <AiAssistantPanel embedded />
      ) : activeTab === 'contacts' ? (
        <ChatContactsTab
          isAdding={isAddingContact}
          onCloseAdding={() => setIsAddingContact(false)}
          onSelectPeer={(selected) => useChatStore.setState({ peer: selected })}
          search={search}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {inbox.isLoading && (
            <p role="status" className="text-fg-muted p-3 text-sm">
              Đang tải tin nhắn…
            </p>
          )}
          {inbox.isError && (
            <div role="alert" className="space-y-2 p-3 text-sm">
              <p>Không tải được danh sách.</p>
              <Button variant="outline" size="sm" onClick={() => void inbox.refetch()}>
                Thử lại
              </Button>
            </div>
          )}
          {(inbox.data ?? [])
            .filter((item) => matches(item.peer.name, item.peer.email))
            .map((item) => (
              <button
                key={item.peer.id}
                type="button"
                onClick={() => useChatStore.setState({ peer: item.peer })}
                className="hover:bg-surface-2 focus-visible:ring-accent flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left outline-none focus-visible:ring-2"
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${getAvatarBgClass(
                    item.peer.name,
                  )}`}
                >
                  {getAvatarInitial(item.peer.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-fg block truncate text-sm font-semibold">
                    {item.peer.name}
                  </span>
                  <span className="text-fg-muted block truncate text-xs">
                    {item.lastMessage.senderId === user?.id ? 'Bạn: ' : ''}
                    {item.lastMessage.content}
                  </span>
                </span>
                {item.unreadCount > 0 && (
                  <span
                    className="bg-accent rounded-full px-2 py-0.5 text-xs text-white"
                    aria-label={`${item.unreadCount} tin chưa đọc`}
                  >
                    {item.unreadCount}
                  </span>
                )}
              </button>
            ))}
          {!inbox.isLoading && !inbox.isError && (inbox.data?.length ?? 0) === 0 && (
            <div className="space-y-3 px-4 py-8 text-center text-sm">
              <p className="text-fg-muted">Chưa có hội thoại nào.</p>
              <Button variant="outline" onClick={() => setTab('contacts')}>
                Bắt đầu trò chuyện
              </Button>
            </div>
          )}
          {search.trim() &&
            inbox.data &&
            inbox.data.length > 0 &&
            !inbox.data.some((item) => matches(item.peer.name, item.peer.email)) && (
              <p className="text-fg-muted p-4 text-center text-sm">Không tìm thấy người phù hợp.</p>
            )}
        </div>
      )}
    </div>
  );
}
