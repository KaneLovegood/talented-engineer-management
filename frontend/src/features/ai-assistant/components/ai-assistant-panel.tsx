'use client';

import { ArrowDown, RotateCcw } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { getApiErrorMessage } from '@/lib/api-error';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { resolvePageContextLabel } from '../ai-quick-commands.data';
import { type AiChatMessage, type AiStreamStatusEvent, createOptimisticMessage } from '../types';
import {
  useAiConversations,
  useAiHistory,
  useAiStatus,
  useDeleteAiConversation,
  useSendAiMessage,
  useSubmitAiFeedback,
} from '../use-ai-assistant';
import { useSmoothStreamText } from '../use-smooth-stream';
import { AiAssistantComposer } from './ai-assistant-composer';
import { AiAssistantHeader } from './ai-assistant-header';
import { AiHistoryList } from './ai-history-list';
import { AiMessageBubble } from './ai-message-bubble';
import { AiThinkingIndicator } from './ai-thinking-indicator';
import { AiWelcomePanel } from './ai-welcome-panel';

interface AiAssistantPanelProps {
  embedded?: boolean;
  isExpanded?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
  onToggleExpanded?: () => void;
}

export function AiAssistantPanel({
  embedded = false,
  isExpanded = false,
  isMobile = false,
  onClose,
  onToggleExpanded,
}: AiAssistantPanelProps) {
  const pathname = usePathname();
  const user = useAuthSessionStore((state) => state.user);
  const { config: systemConfig } = useSystemConfig();
  const assistantConfig = systemConfig?.assistantConfig;
  const assistantName = assistantConfig?.assistantName?.trim() || 'Trợ lý ảo KSTN';
  const pageContextLabel = resolvePageContextLabel(pathname);

  const {
    activeConversationId,
    autoSendPrompt,
    clearAutoSendPrompt,
    draftPrompt,
    isOpen,
    setActiveConversationId,
    setDraftPrompt,
    startNewConversation,
  } = useAiAssistantStore();

  const [viewMode, setViewMode] = useState<'chat' | 'history'>('chat');
  const [isFreshSession, setIsFreshSession] = useState(false);
  const [draft, setDraft] = useState('');
  const [optimisticUserMessage, setOptimisticUserMessage] = useState<AiChatMessage | null>(null);
  const [streamStatus, setStreamStatus] = useState<AiStreamStatusEvent | null>(null);
  const [completedStages, setCompletedStages] = useState<string[]>([]);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [failedInput, setFailedInput] = useState<{
    clientMessageId: string;
    content: string;
  } | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const lastUserMessageRef = useRef<HTMLDivElement>(null);
  const shouldScrollToUserMessage = useRef(false);
  const userScrolledUpRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { appendDelta, displayedText: streamingContent, flushAndClear } = useSmoothStreamText();

  const isActive = embedded || isOpen;
  const effectiveFreshSession = isFreshSession && !activeConversationId;
  const statusQuery = useAiStatus(pathname, embedded);
  const conversationsQuery = useAiConversations(embedded);
  const historyQuery = useAiHistory(activeConversationId, effectiveFreshSession, embedded);

  const sendMutation = useSendAiMessage({
    onDelta: (delta) => {
      setStreamStatus(null);
      appendDelta(delta);
    },
    onStatus: (nextStatus) => {
      setStreamStatus((prev) => {
        if (prev && prev.label !== nextStatus.label) {
          setCompletedStages((stages) =>
            stages.includes(prev.label) ? stages : [...stages, prev.label],
          );
        }
        return nextStatus;
      });
    },
  });
  const feedbackMutation = useSubmitAiFeedback();
  const deleteMutation = useDeleteAiConversation();

  const resolvedConversationId = activeConversationId ?? historyQuery.data?.conversationId ?? null;
  const serverMessages = effectiveFreshSession ? [] : (historyQuery.data?.messages ?? []);

  // Avoid duplicate user bubble during the instant between cache write and state cleanup
  const hasOptimisticAlreadyInServer =
    optimisticUserMessage?.clientMessageId &&
    serverMessages.some((m) => m.clientMessageId === optimisticUserMessage.clientMessageId);

  const messages =
    optimisticUserMessage && !hasOptimisticAlreadyInServer
      ? [...serverMessages, optimisticUserMessage]
      : serverMessages;

  const inputValue = draft || draftPrompt || '';
  const latestUserIndex = messages.reduce<number>(
    (latest, m, idx) => (m.role === 'user' ? idx : latest),
    -1,
  );
  const latestAssistantIndex = messages.reduce<number>(
    (latest, m, idx) => (m.role === 'assistant' ? idx : latest),
    -1,
  );
  const lastUserQuestion =
    latestUserIndex >= 0 ? (messages[latestUserIndex]?.content ?? null) : null;

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  useEffect(() => {
    if (!isActive || viewMode !== 'chat') {
      return;
    }
    const container = messagesContainerRef.current;
    if (!container) {
      return;
    }

    if (shouldScrollToUserMessage.current && lastUserMessageRef.current) {
      shouldScrollToUserMessage.current = false;
      userScrolledUpRef.current = false;
      const userMsgTop = lastUserMessageRef.current.offsetTop;
      container.scrollTo({
        behavior: 'smooth',
        top: Math.max(0, userMsgTop - 16),
      });
    } else if (streamingContent && !userScrolledUpRef.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [
    isActive,
    viewMode,
    messages.length,
    sendMutation.isPending,
    optimisticUserMessage,
    streamingContent,
  ]);

  const scrollToBottom = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) {
      return;
    }
    userScrolledUpRef.current = false;
    setShowScrollBottom(false);
    container.scrollTo({ behavior: 'smooth', top: container.scrollHeight });
  }, []);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const handleSend = useCallback(
    async (overrideText?: string, retryPayload?: { clientMessageId: string; content: string }) => {
      const text = (retryPayload?.content ?? overrideText ?? inputValue).trim();
      if (!text || sendMutation.isPending) {
        return;
      }

      const clientMessageId = retryPayload?.clientMessageId ?? crypto.randomUUID();
      const targetConversationId = effectiveFreshSession ? null : resolvedConversationId;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setErrorText(null);
      setFailedInput(null);
      setStreamStatus(null);
      setCompletedStages([]);
      flushAndClear();
      setViewMode('chat');
      if (!retryPayload) {
        setDraft('');
        setDraftPrompt(null);
      }

      shouldScrollToUserMessage.current = true;
      userScrolledUpRef.current = false;
      setShowScrollBottom(false);
      setOptimisticUserMessage(
        createOptimisticMessage('user', text, targetConversationId ?? 'pending', clientMessageId),
      );
      requestAnimationFrame(() => textareaRef.current?.focus());

      try {
        await sendMutation.mutateAsync({
          clientMessageId,
          content: text,
          conversationId: targetConversationId,
          currentPath: pathname,
          signal: controller.signal,
        });
        setIsFreshSession(false);
      } catch (error) {
        const isAborted =
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError');
        if (!isAborted) {
          setFailedInput({ clientMessageId, content: text });
          setErrorText(
            getApiErrorMessage(error, {
              fallback: 'Không thể kết nối Trợ lý ảo. Vui lòng thử lại.',
            }),
          );
        }
      } finally {
        abortControllerRef.current = null;
        flushAndClear();
        setOptimisticUserMessage(null);
        setStreamStatus(null);
        setCompletedStages([]);
        requestAnimationFrame(() => textareaRef.current?.focus());
      }
    },
    [
      effectiveFreshSession,
      flushAndClear,
      inputValue,
      pathname,
      resolvedConversationId,
      sendMutation,
      setDraftPrompt,
    ],
  );

  const handleRegenerate = useCallback(() => {
    if (lastUserQuestion) {
      void handleSend(lastUserQuestion);
    }
  }, [handleSend, lastUserQuestion]);

  const handleEditUserMessage = useCallback(
    (content: string) => {
      setDraft(content);
      setDraftPrompt(null);
      setErrorText(null);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(content.length, content.length);
        }
      });
    },
    [setDraftPrompt],
  );

  useEffect(() => {
    if (
      !isActive ||
      !user ||
      assistantConfig?.enabled === false ||
      !autoSendPrompt ||
      sendMutation.isPending
    ) {
      return;
    }
    const promptToSend = autoSendPrompt;
    clearAutoSendPrompt();
    void handleSend(promptToSend);
  }, [
    assistantConfig?.enabled,
    autoSendPrompt,
    clearAutoSendPrompt,
    handleSend,
    isActive,
    sendMutation.isPending,
    user,
  ]);

  if (!user || assistantConfig?.enabled === false) {
    return null;
  }

  const isStudent = user.roleCodes.includes('STUDENT');
  const quickPrompts = statusQuery.data?.quickPrompts ?? [];

  const resetChatState = () => {
    handleStop();
    flushAndClear();
    setOptimisticUserMessage(null);
    setFailedInput(null);
    setErrorText(null);
    setStreamStatus(null);
    setCompletedStages([]);
    setShowScrollBottom(false);
  };

  const handleStartNew = () => {
    setIsFreshSession(true);
    startNewConversation();
    setViewMode('chat');
    resetChatState();
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSelectConversation = (conversationId: string) => {
    setIsFreshSession(false);
    setActiveConversationId(conversationId);
    setViewMode('chat');
    resetChatState();
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  return (
    <div className="bg-surface flex min-h-0 flex-1 flex-col overflow-hidden">
      <AiAssistantHeader
        assistantName={assistantName}
        conversationCount={conversationsQuery.data?.length ?? 0}
        embedded={embedded}
        isExpanded={isExpanded}
        onClose={onClose}
        onStartNew={handleStartNew}
        onToggleExpanded={onToggleExpanded}
        onToggleViewMode={() => setViewMode((prev) => (prev === 'history' ? 'chat' : 'history'))}
        pageContextLabel={pageContextLabel}
        viewMode={viewMode}
      />

      {viewMode === 'history' ? (
        <AiHistoryList
          activeConversationId={resolvedConversationId}
          conversations={conversationsQuery.data ?? []}
          isDeleting={deleteMutation.isPending}
          isLoading={conversationsQuery.isLoading}
          onDelete={(id) => void deleteMutation.mutateAsync(id)}
          onSelect={handleSelectConversation}
          onStartNew={handleStartNew}
        />
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            ref={messagesContainerRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
              const scrolledUp = distanceToBottom > 96;
              userScrolledUpRef.current = scrolledUp;
              setShowScrollBottom(scrolledUp && messages.length > 0);
            }}
            className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain scroll-smooth px-4 pt-4 pb-6"
          >
            {historyQuery.isLoading && !effectiveFreshSession && messages.length === 0 && (
              <div className="space-y-3 py-4">
                <div className="bg-surface-2 ml-auto h-11 w-3/4 animate-pulse rounded-2xl" />
                <div className="bg-surface-2 h-24 w-11/12 animate-pulse rounded-2xl" />
              </div>
            )}

            {messages.length === 0 && !historyQuery.isLoading && (
              <AiWelcomePanel
                customGreeting={assistantConfig?.welcomeGreeting}
                disabled={sendMutation.isPending}
                isExpanded={isExpanded}
                isStudent={isStudent}
                onSelectPrompt={(prompt) => void handleSend(prompt)}
                pageContextLabel={pageContextLabel}
                quickPrompts={quickPrompts}
                userName={user.name}
              />
            )}

            {messages.map((msg, index) => (
              <div key={msg.id} ref={index === latestUserIndex ? lastUserMessageRef : undefined}>
                <AiMessageBubble
                  assistantName={assistantName}
                  disabled={sendMutation.isPending}
                  isLatestAssistant={index === latestAssistantIndex && !streamingContent}
                  message={msg}
                  onEditUserMessage={handleEditUserMessage}
                  onFeedback={(messageId, rating, comment) => {
                    feedbackMutation.mutate({ comment, messageId, rating });
                  }}
                  onFollowUp={(prompt) => void handleSend(prompt)}
                  onNavigate={isMobile && onClose ? onClose : undefined}
                  onRegenerate={handleRegenerate}
                />
              </div>
            ))}

            {streamingContent && (
              <AiMessageBubble
                assistantName={assistantName}
                isStreaming
                message={createOptimisticMessage(
                  'assistant',
                  streamingContent,
                  resolvedConversationId ?? 'streaming',
                )}
              />
            )}

            {sendMutation.isPending && !streamingContent && (
              <AiThinkingIndicator
                assistantName={assistantName}
                completedStages={completedStages}
                currentStatus={streamStatus}
              />
            )}

            {errorText && (
              <div
                role="alert"
                className="border-danger/30 bg-danger-soft text-danger ai-msg-enter flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs"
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

          {/* Floating Scroll-to-Bottom Pill */}
          {showScrollBottom && (
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label="Cuộn xuống tin nhắn mới nhất"
              className="border-line bg-surface text-fg hover:bg-drive-bg focus-visible:ring-surface-tint/40 ai-msg-enter absolute bottom-3 left-1/2 z-10 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold shadow-md transition-colors outline-none focus-visible:ring-2"
            >
              <ArrowDown className="text-drive-blue size-3.5" />
              <span>Mới nhất</span>
            </button>
          )}

          {/* Soft bottom edge fade above docked composer */}
          <div
            aria-hidden="true"
            className="from-surface pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-linear-to-t to-transparent"
          />
        </div>
      )}

      {viewMode === 'chat' && (
        <AiAssistantComposer
          disabled={sendMutation.isPending}
          isStudent={isStudent}
          lastUserQuestion={lastUserQuestion}
          onChange={(nextValue) => {
            setDraft(nextValue);
            if (draftPrompt) {
              setDraftPrompt(null);
            }
            setErrorText(null);
          }}
          onSelectCommand={(prompt) => void handleSend(prompt)}
          onStop={handleStop}
          onSubmit={() => void handleSend()}
          textareaRef={textareaRef}
          value={inputValue}
        />
      )}
    </div>
  );
}
