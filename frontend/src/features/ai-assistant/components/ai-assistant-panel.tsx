'use client';

import { RotateCcw } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { getApiErrorMessage } from '@/lib/api-error';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { type AiChatMessage, type AiStreamStatusEvent, createOptimisticMessage } from '../types';
import {
  useAiConversations,
  useAiHistory,
  useAiStatus,
  useDeleteAiConversation,
  useSendAiMessage,
  useSubmitAiFeedback,
} from '../use-ai-assistant';
import { AiAssistantComposer } from './ai-assistant-composer';
import { AiAssistantHeader } from './ai-assistant-header';
import { AiHistoryList } from './ai-history-list';
import { AiMessageBubble } from './ai-message-bubble';
import { AiWelcomePanel } from './ai-welcome-panel';
import { AssistantRobotIcon } from './assistant-robot-icon';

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
  const [streamingContent, setStreamingContent] = useState<string | null>(null);
  const [streamStatus, setStreamStatus] = useState<AiStreamStatusEvent | null>(null);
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
  const streamBufferRef = useRef('');
  const streamRafRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const isActive = embedded || isOpen;
  const effectiveFreshSession = isFreshSession && !activeConversationId;
  const statusQuery = useAiStatus(pathname, embedded);
  const conversationsQuery = useAiConversations(embedded);
  const historyQuery = useAiHistory(activeConversationId, effectiveFreshSession, embedded);
  const sendMutation = useSendAiMessage({
    onDelta: (delta) => {
      setStreamStatus(null);
      streamBufferRef.current += delta;
      if (streamRafRef.current === null) {
        streamRafRef.current = requestAnimationFrame(() => {
          streamRafRef.current = null;
          setStreamingContent(streamBufferRef.current);
        });
      }
    },
    onStatus: (status) => {
      setStreamStatus(status);
    },
  });
  const feedbackMutation = useSubmitAiFeedback();
  const deleteMutation = useDeleteAiConversation();

  const resolvedConversationId = activeConversationId ?? historyQuery.data?.conversationId ?? null;
  const serverMessages = effectiveFreshSession ? [] : (historyQuery.data?.messages ?? []);
  const messages = optimisticUserMessage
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

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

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
        top: Math.max(0, userMsgTop - 12),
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
      streamBufferRef.current = '';
      if (streamRafRef.current !== null) {
        cancelAnimationFrame(streamRafRef.current);
        streamRafRef.current = null;
      }
      setStreamingContent(null);
      setViewMode('chat');
      if (!retryPayload) {
        setDraft('');
        setDraftPrompt(null);
      }

      shouldScrollToUserMessage.current = true;
      userScrolledUpRef.current = false;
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
        streamBufferRef.current = '';
        if (streamRafRef.current !== null) {
          cancelAnimationFrame(streamRafRef.current);
          streamRafRef.current = null;
        }
        setOptimisticUserMessage(null);
        setStreamingContent(null);
        setStreamStatus(null);
        requestAnimationFrame(() => textareaRef.current?.focus());
      }
    },
    [
      effectiveFreshSession,
      inputValue,
      pathname,
      resolvedConversationId,
      sendMutation,
      setDraftPrompt,
    ],
  );

  const handleRegenerate = useCallback(() => {
    if (latestUserIndex < 0) {
      return;
    }
    const lastUserText = messages[latestUserIndex]?.content;
    if (lastUserText) {
      void handleSend(lastUserText);
    }
  }, [handleSend, latestUserIndex, messages]);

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
  const status = statusQuery.data;
  const quickPrompts = status?.quickPrompts ?? [];

  const resetChatState = () => {
    handleStop();
    setOptimisticUserMessage(null);
    setFailedInput(null);
    setErrorText(null);
    setStreamStatus(null);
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
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <AiAssistantHeader
        assistantName={assistantName}
        embedded={embedded}
        isExpanded={isExpanded}
        isStudent={isStudent}
        onClose={onClose}
        onStartNew={handleStartNew}
        onToggleExpanded={onToggleExpanded}
        onToggleViewMode={() => setViewMode((prev) => (prev === 'history' ? 'chat' : 'history'))}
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
        />
      ) : (
        <div
          ref={messagesContainerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            userScrolledUpRef.current = distanceToBottom > 80;
          }}
          className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain scroll-smooth p-3.5"
        >
          {historyQuery.isLoading && !effectiveFreshSession && messages.length === 0 && (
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
              <AiMessageBubble
                disabled={sendMutation.isPending}
                isLatestAssistant={index === latestAssistantIndex && !streamingContent}
                message={msg}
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
              isStreaming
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
                <span>{streamStatus?.label || 'Trợ lý ảo đang suy nghĩ...'}</span>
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
        <AiAssistantComposer
          disabled={sendMutation.isPending}
          isStudent={isStudent}
          onChange={(nextValue) => {
            setDraft(nextValue);
            if (draftPrompt) {
              setDraftPrompt(null);
            }
            setErrorText(null);
          }}
          onStop={handleStop}
          onSubmit={() => void handleSend()}
          textareaRef={textareaRef}
          value={inputValue}
        />
      )}
    </div>
  );
}
