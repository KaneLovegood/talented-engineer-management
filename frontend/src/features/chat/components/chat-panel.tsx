'use client';

import { MessageCircle, Search } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useChatStore } from '../chat.store';
import { useChatContacts, useConversations } from '../use-chat';
import { ChatThread } from './chat-thread';

export function ChatPanel() {
  const peer = useChatStore((state) => state.peer);
  const [tab, setTab] = useState<'inbox' | 'contacts'>('inbox');
  const [search, setSearch] = useState('');
  const user = useAuthSessionStore((state) => state.user);
  const inbox = useConversations();
  const contacts = useChatContacts();
  if (peer) {
    return (
      <ChatThread key={peer.id} peer={peer} onBack={() => useChatStore.setState({ peer: null })} />
    );
  }

  const active = tab === 'inbox' ? inbox : contacts;
  const matches = (name: string, email: string) =>
    `${name} ${email}`.toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi'));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line space-y-3 border-b p-4">
        <div
          className="bg-surface-2 flex rounded-full p-1"
          role="group"
          aria-label="Danh sách tin nhắn"
        >
          <Button
            size="sm"
            variant={tab === 'inbox' ? 'default' : 'ghost'}
            onClick={() => setTab('inbox')}
            className="flex-1 rounded-full"
            aria-pressed={tab === 'inbox'}
          >
            Hội thoại
          </Button>
          <Button
            size="sm"
            variant={tab === 'contacts' ? 'default' : 'ghost'}
            onClick={() => setTab('contacts')}
            className="flex-1 rounded-full"
            aria-pressed={tab === 'contacts'}
          >
            Liên hệ
          </Button>
        </div>
        <label className="border-line bg-surface flex items-center gap-2 rounded-full border px-3">
          <Search className="text-fg-subtle size-4 shrink-0" />
          <input
            aria-label="Tìm người nhắn tin"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm theo tên hoặc email"
            className="text-fg h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {active.isLoading && (
          <p role="status" className="text-fg-muted p-3 text-sm">
            Đang tải tin nhắn…
          </p>
        )}
        {active.isError && (
          <div role="alert" className="space-y-2 p-3 text-sm">
            <p>Không tải được danh sách.</p>
            <Button variant="outline" size="sm" onClick={() => void active.refetch()}>
              Thử lại
            </Button>
          </div>
        )}
        {tab === 'inbox' &&
          (inbox.data ?? [])
            .filter((item) => matches(item.peer.name, item.peer.email))
            .map((item) => (
              <button
                key={item.peer.id}
                type="button"
                onClick={() => useChatStore.setState({ peer: item.peer })}
                className="hover:bg-surface-2 focus-visible:ring-accent flex w-full items-center gap-3 rounded-xl p-3 text-left outline-none focus-visible:ring-2"
              >
                <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-full font-semibold">
                  {item.peer.name.charAt(0)}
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
        {tab === 'contacts' && (
          <>
            {user?.roleCodes?.includes('STUDENT') && (
              <p className="text-fg-muted px-3 py-2 text-xs">
                Giảng viên phụ trách chương trình của bạn
              </p>
            )}
            {(contacts.data ?? [])
              .filter((item) => matches(item.name, item.email))
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => useChatStore.setState({ peer: item })}
                  className="hover:bg-surface-2 focus-visible:ring-accent flex w-full items-center gap-3 rounded-xl p-3 text-left outline-none focus-visible:ring-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-fg block truncate text-sm font-semibold">
                      {item.name}
                    </span>
                    <span className="text-fg-muted block truncate text-xs">
                      {item.programNames.join(', ') || item.email}
                    </span>
                  </span>
                  <MessageCircle className="text-accent size-5 shrink-0" />
                </button>
              ))}
          </>
        )}
        {!active.isLoading && !active.isError && (active.data?.length ?? 0) === 0 && (
          <div className="space-y-3 px-4 py-8 text-center text-sm">
            <p className="text-fg-muted">
              {tab === 'inbox'
                ? 'Chưa có hội thoại nào.'
                : 'Chưa có người phụ trách được phân công cho chương trình bạn đang theo học.'}
            </p>
            {tab === 'inbox' && (
              <Button variant="outline" onClick={() => setTab('contacts')}>
                Bắt đầu trò chuyện
              </Button>
            )}
          </div>
        )}
        {search.trim() &&
          active.data &&
          !active.data.some((item) => {
            const person = 'peer' in item ? item.peer : item;
            return matches(person.name, person.email);
          }) && (
            <p className="text-fg-muted p-4 text-center text-sm">Không tìm thấy người phù hợp.</p>
          )}
      </div>
    </div>
  );
}
