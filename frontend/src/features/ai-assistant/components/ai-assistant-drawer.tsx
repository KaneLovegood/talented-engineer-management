'use client';

import { ChevronLeft, History, Maximize2, Minimize2, Plus, RotateCcw, Send, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { getApiErrorMessage } from '@/lib/api-error';
import { cn } from '@/lib/utils';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { type AiChatMessage, createOptimisticMessage } from '../types';
import {
  isMobileViewport,
  subscribeToViewport,
  useAiConversations,
  useAiHistory,
  useAiStatus,
  useDeleteAiConversation,
  useSendAiMessage,
} from '../use-ai-assistant';
import { AiHistoryList } from './ai-history-list';
import { AiMessageBubble } from './ai-message-bubble';
import { AiWelcomePanel } from './ai-welcome-panel';
import { AssistantRobotIcon } from './assistant-robot-icon';

export function AiAssistantDrawer() {
  const pathname = usePathname();
  const user = useAuthSessionStore((state) => state.user);
  const isRailHidden = useCompanionPanelStore((state) => state.isRailHidden);
  const { config: systemConfig } = useSystemConfig();
  const assistantConfig = systemConfig?.assistantConfig;
  const assistantName = assistantConfig?.assistantName?.trim() || 'Trợ lý ảo KSTN';

  const {
    activeConversationId,
    closeAi,
    draftPrompt,
    isExpanded,
    isOpen,
    setActiveConversationId,
    setDraftPrompt,
    startNewConversation,
    toggleExpanded,
  } = useAiAssistantStore();

  const [viewMode, setViewMode] = useState<'chat' | 'history'>('chat');
  const [isFreshSession, setIsFreshSession] = useState(false);
  const [draft, setDraft] = useState('');
  const [optimisticUserMessage, setOptimisticUserMessage] = useState<AiChatMessage | null>(null);
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [failedInput, setFailedInput] = useState<{
    clientMessageId: string;
    content: string;
  } | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const panelRef = useRef<HTMLElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const lastUserMessageRef = useRef<HTMLDivElement>(null);
  const shouldScrollToUserMessage = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isMobile = useSyncExternalStore(subscribeToViewport, isMobileViewport, () => false);
  const statusQuery = useAiStatus();
  const conversationsQuery = useAiConversations();
  const historyQuery = useAiHistory(activeConversationId, isFreshSession);
  const sendMutation = useSendAiMessage((delta) => {
    setStreamingContent((prev) => (prev ?? '') + delta);
  });
  const deleteMutation = useDeleteAiConversation();

  const resolvedConversationId = activeConversationId ?? historyQuery.data?.conversationId ?? null;
  const serverMessages = isFreshSession ? [] : (historyQuery.data?.messages ?? []);
  const messages = optimisticUserMessage
    ? [...serverMessages, optimisticUserMessage]
    : serverMessages;
  const inputValue = draft || draftPrompt || '';
  const latestUserIndex = messages.reduce<number>(
    (latest, m, idx) => (m.role === 'user' ? idx : latest),
    -1,
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAi();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeAi]);

  useEffect(() => {
    if (!isOpen || !isMobile) {
      return;
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') {
        return;
      }
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
      );
      if (!focusable?.length) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panelRef.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
      previousFocus?.focus();
    };
  }, [isOpen, isMobile]);

  useEffect(() => {
    if (!isOpen || viewMode !== 'chat') {
      return;
    }
    const container = messagesContainerRef.current;
    if (!container) {
      return;
    }

    if (optimisticUserMessage || sendMutation.isPending) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      return;
    }

    if (shouldScrollToUserMessage.current && lastUserMessageRef.current) {
      shouldScrollToUserMessage.current = false;
      const userMsgTop = lastUserMessageRef.current.offsetTop;
      const isShort = container.scrollHeight - userMsgTop <= container.clientHeight;
      container.scrollTo({
        top: isShort ? container.scrollHeight : Math.max(0, userMsgTop - 12),
        behavior: 'smooth',
      });
      return;
    }

    if (messages.length > 0 && !sendMutation.isPending) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'auto' });
    }
  }, [isOpen, viewMode, messages.length, sendMutation.isPending, optimisticUserMessage]);

  if (!isOpen || !user || assistantConfig?.enabled === false) {
    return null;
  }

  const isStudent = user.roleCodes.includes('STUDENT');
  const status = statusQuery.data;
  const quickPrompts = status?.quickPrompts ?? [];

  const resetChatState = () => {
    setOptimisticUserMessage(null);
    setFailedInput(null);
    setErrorText(null);
  };

  const handleStartNew = () => {
    setIsFreshSession(true);
    startNewConversation();
    setViewMode('chat');
    resetChatState();
    textareaRef.current?.focus();
  };

  const handleSelectConversation = (conversationId: string) => {
    setIsFreshSession(false);
    setActiveConversationId(conversationId);
    setViewMode('chat');
    resetChatState();
  };

  const handleSend = async (
    overrideText?: string,
    retryPayload?: { clientMessageId: string; content: string },
  ) => {
    const text = (retryPayload?.content ?? overrideText ?? inputValue).trim();
    if (!text || sendMutation.isPending) {
      return;
    }

    const clientMessageId = retryPayload?.clientMessageId ?? crypto.randomUUID();
    const targetConversationId = isFreshSession ? null : resolvedConversationId;

    setErrorText(null);
    setFailedInput(null);
    setStreamingContent(null);
    setViewMode('chat');
    if (!retryPayload) {
      setDraft('');
      setDraftPrompt(null);
    }

    shouldScrollToUserMessage.current = true;
    setOptimisticUserMessage(
      createOptimisticMessage('user', text, targetConversationId ?? 'pending', clientMessageId),
    );

    try {
      await sendMutation.mutateAsync({
        clientMessageId,
        content: text,
        conversationId: targetConversationId,
        currentPath: pathname,
      });
      setIsFreshSession(false);
    } catch (error) {
      setFailedInput({ clientMessageId, content: text });
      setErrorText(
        getApiErrorMessage(error, { fallback: 'Không thể kết nối Trợ lý ảo. Vui lòng thử lại.' }),
      );
    } finally {
      setOptimisticUserMessage(null);
      setStreamingContent(null);
    }
  };

  return (
    <>
      {isMobile && (
        <div
          className="bg-fg/25 fixed inset-0 z-50 backdrop-blur-[1px]"
          onClick={closeAi}
          aria-hidden="true"
        />
      )}

      <aside
        ref={panelRef}
        tabIndex={-1}
        role={isMobile ? 'dialog' : 'region'}
        aria-modal={isMobile ? true : undefined}
        aria-label={assistantName}
        className={cn(
          'border-line/80 bg-surface fixed z-50 flex flex-col overflow-hidden rounded-[24px] border shadow-xl transition-[width,right] duration-200 outline-none',
          'inset-x-2.5 top-2.5 bottom-2.5',
          'lg:inset-x-auto lg:top-16 lg:bottom-3.5 lg:z-40',
          isRailHidden ? 'lg:right-4' : 'lg:right-16',
          isExpanded ? 'lg:w-[32rem]' : 'lg:w-[25rem]',
        )}
      >
        <div className="border-line/60 bg-drive-bg/70 flex h-14 shrink-0 items-center justify-between border-b px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {viewMode === 'history' ? (
              <button
                type="button"
                onClick={() => setViewMode('chat')}
                aria-label="Quay lại cuộc trò chuyện"
                className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2"
              >
                <ChevronLeft className="size-4.5" />
              </button>
            ) : (
              <div className="flex size-8 shrink-0 items-center justify-center rounded-xl">
                <AssistantRobotIcon className="size-7" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-fg truncate text-sm font-bold">
                {viewMode === 'history' ? 'Lịch sử hỏi đáp' : assistantName}
              </h2>
              <p className="text-fg-subtle truncate text-[11px]">
                {`Trợ lý ảo của hệ thống • ${isStudent ? 'Hỗ trợ Sinh viên' : 'Hỗ trợ Giảng viên'}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <SimpleTooltip side="bottom" content="Cuộc trò chuyện mới">
              <button
                type="button"
                onClick={handleStartNew}
                aria-label="Cuộc trò chuyện mới"
                className="text-fg-muted hover:bg-surface-3 hover:text-drive-blue focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
              >
                <Plus className="size-4" />
              </button>
            </SimpleTooltip>

            <SimpleTooltip side="bottom" content="Lịch sử hội thoại">
              <button
                type="button"
                onClick={() => setViewMode((prev) => (prev === 'history' ? 'chat' : 'history'))}
                aria-label="Lịch sử hội thoại"
                aria-pressed={viewMode === 'history'}
                className={cn(
                  'focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2',
                  viewMode === 'history'
                    ? 'bg-drive-blue-container text-drive-blue-on-container'
                    : 'text-fg-muted hover:bg-surface-3 hover:text-fg',
                )}
              >
                <History className="size-4" />
              </button>
            </SimpleTooltip>

            <SimpleTooltip side="bottom" content={isExpanded ? 'Thu gọn chiều rộng' : 'Mở rộng'}>
              <button
                type="button"
                onClick={toggleExpanded}
                aria-label={isExpanded ? 'Thu gọn chiều rộng' : 'Mở rộng chiều rộng'}
                className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 hidden size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:flex"
              >
                {isExpanded ? (
                  <Minimize2 className="size-3.5" />
                ) : (
                  <Maximize2 className="size-3.5" />
                )}
              </button>
            </SimpleTooltip>

            <SimpleTooltip side="bottom" content="Đóng (Esc)">
              <button
                type="button"
                onClick={closeAi}
                aria-label="Đóng Trợ lý ảo"
                className="text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:size-8"
              >
                <X className="size-4" />
              </button>
            </SimpleTooltip>
          </div>
        </div>

        {viewMode === 'history' ? (
          <AiHistoryList
            activeConversationId={resolvedConversationId}
            conversations={conversationsQuery.data ?? []}
            isDeleting={deleteMutation.isPending}
            isLoading={conversationsQuery.isLoading}
            onDelete={(id) => void deleteMutation.mutateAsync(id)}
            onSelect={handleSelectConversation}
          />
        ) : (
          <div
            ref={messagesContainerRef}
            className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain scroll-smooth p-3.5"
          >
            {historyQuery.isLoading && !isFreshSession && messages.length === 0 && (
              <div className="space-y-2.5 py-4">
                <div className="bg-surface-2 h-14 animate-pulse rounded-2xl" />
                <div className="bg-surface-2 h-24 animate-pulse rounded-2xl" />
              </div>
            )}

            {messages.length === 0 && !historyQuery.isLoading && (
              <AiWelcomePanel
                customGreeting={assistantConfig?.welcomeGreeting}
                disabled={sendMutation.isPending}
                isStudent={isStudent}
                onSelectPrompt={(prompt) => void handleSend(prompt)}
                quickPrompts={quickPrompts}
                userName={user.name}
              />
            )}

            {messages.map((msg, index) => (
              <div key={msg.id} ref={index === latestUserIndex ? lastUserMessageRef : undefined}>
                <AiMessageBubble message={msg} onNavigate={isMobile ? closeAi : undefined} />
              </div>
            ))}

            {streamingContent && (
              <AiMessageBubble
                message={createOptimisticMessage(
                  'assistant',
                  streamingContent,
                  resolvedConversationId ?? 'streaming',
                )}
              />
            )}

            {sendMutation.isPending && !streamingContent && (
              <div className="flex items-start gap-2.5">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-xl">
                  <AssistantRobotIcon className="size-6 animate-pulse" />
                </div>
                <div className="border-line/70 bg-surface-2/60 text-fg-muted flex items-center gap-2 rounded-2xl rounded-tl-xs border px-3.5 py-2.5 text-xs">
                  <span className="flex gap-1">
                    <span className="bg-accent size-1.5 animate-bounce rounded-full [animation-delay:0ms]" />
                    <span className="bg-accent size-1.5 animate-bounce rounded-full [animation-delay:150ms]" />
                    <span className="bg-accent size-1.5 animate-bounce rounded-full [animation-delay:300ms]" />
                  </span>
                  <span>Trợ lý ảo đang suy nghĩ...</span>
                </div>
              </div>
            )}

            {errorText && (
              <div
                role="alert"
                className="border-danger/30 bg-danger-soft text-danger flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
              >
                <span>{errorText}</span>
                {failedInput && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    shape="pill"
                    onClick={() => void handleSend(undefined, failedInput)}
                  >
                    <RotateCcw className="size-3" />
                    Thử lại
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {viewMode === 'chat' && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSend();
            }}
            className="border-line/70 bg-surface shrink-0 space-y-1.5 border-t p-3"
          >
            <div className="border-line bg-surface-2/60 focus-within:border-drive-blue focus-within:bg-surface focus-within:ring-drive-blue/20 flex items-end gap-2 rounded-2xl border px-3 py-2 transition-all focus-within:ring-2">
              <textarea
                ref={textareaRef}
                aria-label="Nhập câu hỏi cho Trợ lý ảo"
                value={inputValue}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (draftPrompt) {
                    setDraftPrompt(null);
                  }
                  setErrorText(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                rows={2}
                maxLength={2000}
                disabled={sendMutation.isPending}
                placeholder={
                  isStudent
                    ? 'Hỏi về đợt xét tuyển, hồ sơ, minh chứng, lớp KSTN...'
                    : 'Hỏi về chấm điểm, bổ sung hồ sơ, mở đợt, xếp lớp...'
                }
                className="text-fg placeholder:text-fg-subtle max-h-28 min-h-[2.25rem] min-w-0 flex-1 resize-none bg-transparent text-xs leading-relaxed outline-none disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="drive-primary"
                shape="pill"
                size="icon"
                aria-label="Gửi câu hỏi"
                disabled={!inputValue.trim() || sendMutation.isPending}
                className="size-9 shrink-0"
              >
                <Send className="size-4" />
              </Button>
            </div>
            <p className="text-fg-subtle px-1 text-[10px]">
              Enter để gửi · Shift+Enter xuống dòng · Trợ lý chỉ đọc dữ liệu trong phạm vi quyền của
              bạn.
            </p>
          </form>
        )}
      </aside>
    </>
  );
}
