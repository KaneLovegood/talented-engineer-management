'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { getApiErrorMessage } from '@/lib/api-error';
import { useAuthSessionStore } from '@/stores/auth.store';

import { useAiAssistantStore } from '../ai-assistant.store';
import { resolvePageContextLabel } from '../ai-quick-commands.data';
import {
  type AiChatMessage,
  type AiImageAttachmentInput,
  type AiPendingAction,
  type AiStreamStatusEvent,
  createOptimisticMessage,
} from '../types';
import {
  useAiConversations,
  useAiHistory,
  useAiStatus,
  useConfirmAiAction,
  useDeleteAiConversation,
  useSendAiMessage,
  useSubmitAiFeedback,
} from '../use-ai-assistant';
import { useChatAutoScroll } from '../use-chat-auto-scroll';
import { useSmoothStreamText } from '../use-smooth-stream';
import { AiAssistantComposer } from './ai-assistant-composer';
import { AiAssistantHeader } from './ai-assistant-header';
import { AiChatTimeline, type FailedSendPayload } from './ai-chat-timeline';
import { AiHistoryList } from './ai-history-list';

interface AiAssistantPanelProps {
  embedded?: boolean;
  isExpanded?: boolean;
  isMobile?: boolean;
  isVisible?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onClose?: () => void;
  onMinimize?: () => void;
  onToggleExpanded?: () => void;
}

export function AiAssistantPanel({
  embedded = false,
  isExpanded = false,
  isMobile = false,
  isVisible = true,
  onBusyChange,
  onClose,
  onMinimize,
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
  const [attachment, setAttachment] = useState<AiImageAttachmentInput | null>(null);
  const [optimisticUserMessage, setOptimisticUserMessage] = useState<AiChatMessage | null>(null);
  const [streamStatus, setStreamStatus] = useState<AiStreamStatusEvent | null>(null);
  const [completedStages, setCompletedStages] = useState<string[]>([]);
  const [failedInput, setFailedInput] = useState<FailedSendPayload | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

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
  const confirmActionMutation = useConfirmAiAction();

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
  const lastMessageId = messages.at(-1)?.id ?? null;

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  useEffect(() => {
    onBusyChange?.(sendMutation.isPending);
    return () => onBusyChange?.(false);
  }, [onBusyChange, sendMutation.isPending]);

  const {
    containerRef: messagesContainerRef,
    contentRef: messagesContentRef,
    handleScroll,
    resetScrollState,
    scrollToBottom,
    showScrollBottom,
  } = useChatAutoScroll({
    conversationKey: resolvedConversationId,
    enabled: isActive && isVisible && viewMode === 'chat',
    isBusy: sendMutation.isPending,
    lastMessageId,
    messageCount: messages.length,
    streamingContent,
  });

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
  }, []);

  const handleSend = useCallback(
    async (
      overrideText?: string,
      retryPayload?: {
        attachment?: AiImageAttachmentInput;
        clientMessageId: string;
        content: string;
      },
    ) => {
      const activeAttachment = retryPayload ? retryPayload.attachment : attachment;
      const rawText = (retryPayload?.content ?? overrideText ?? inputValue).trim();
      const text =
        rawText ||
        (activeAttachment ? 'Hãy kiểm tra và phân tích nội dung ảnh minh chứng này giúp tôi.' : '');
      if (!text || sendMutation.isPending) {
        return;
      }

      const clientMessageId = retryPayload?.clientMessageId ?? crypto.randomUUID();
      const targetConversationId = effectiveFreshSession ? null : resolvedConversationId;
      const rawFullPath =
        typeof window !== 'undefined' && window.location.search
          ? `${pathname}${window.location.search}`
          : pathname;
      const fullCurrentPath = rawFullPath.slice(0, 235);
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
        setAttachment(null);
      }

      resetScrollState();
      setOptimisticUserMessage(
        createOptimisticMessage(
          'user',
          text,
          targetConversationId ?? 'pending',
          clientMessageId,
          activeAttachment?.name ?? (activeAttachment ? 'Ảnh minh chứng' : null),
        ),
      );
      requestAnimationFrame(() => textareaRef.current?.focus());

      try {
        await sendMutation.mutateAsync({
          attachment: activeAttachment ?? undefined,
          clientMessageId,
          content: text,
          conversationId: targetConversationId,
          currentPath: fullCurrentPath,
          signal: controller.signal,
        });
        setIsFreshSession(false);
      } catch (error) {
        const isAborted =
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError');
        if (!isAborted) {
          setFailedInput({
            attachment: activeAttachment ?? undefined,
            clientMessageId,
            content: text,
          });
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
      attachment,
      effectiveFreshSession,
      flushAndClear,
      inputValue,
      pathname,
      resetScrollState,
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
    setAttachment(null);
    setOptimisticUserMessage(null);
    setFailedInput(null);
    setErrorText(null);
    setStreamStatus(null);
    setCompletedStages([]);
    resetScrollState();
  };

  const handleConfirmAction = (messageId: string, action: AiPendingAction) => {
    confirmActionMutation.mutate({
      dueDate: action.dueDate ?? undefined,
      endTime: action.endTime ?? undefined,
      location: action.location ?? undefined,
      messageId,
      startTime: action.startTime ?? undefined,
      title: action.title,
      type: action.type,
    });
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
        onMinimize={onMinimize}
        onStartNew={handleStartNew}
        onToggleExpanded={onToggleExpanded}
        onToggleViewMode={() => {
          resetScrollState();
          setViewMode((prev) => (prev === 'history' ? 'chat' : 'history'));
        }}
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
        <AiChatTimeline
          assistantName={assistantName}
          completedStages={completedStages}
          confirmingActionMessageId={
            confirmActionMutation.isPending
              ? (confirmActionMutation.variables?.messageId ?? null)
              : null
          }
          containerRef={messagesContainerRef}
          contentRef={messagesContentRef}
          customGreeting={assistantConfig?.welcomeGreeting}
          effectiveFreshSession={effectiveFreshSession}
          errorText={errorText}
          failedInput={failedInput}
          isBusy={sendMutation.isPending}
          isExpanded={isExpanded}
          isHistoryLoading={historyQuery.isLoading}
          isStudent={isStudent}
          latestAssistantIndex={latestAssistantIndex}
          messages={messages}
          onConfirmAction={handleConfirmAction}
          onEditUserMessage={handleEditUserMessage}
          onFeedback={(messageId, rating, comment) => {
            feedbackMutation.mutate({ comment, messageId, rating });
          }}
          onFollowUp={(prompt) => void handleSend(prompt)}
          onNavigate={isMobile && onClose ? onClose : undefined}
          onRegenerate={handleRegenerate}
          onRetryFailed={(payload) => void handleSend(undefined, payload)}
          onScroll={handleScroll}
          onScrollToBottom={scrollToBottom}
          pageContextLabel={pageContextLabel}
          quickPrompts={quickPrompts}
          resolvedConversationId={resolvedConversationId}
          showScrollBottom={showScrollBottom}
          streamingContent={streamingContent}
          streamStatus={streamStatus}
          userName={user.name}
        />
      )}

      {viewMode === 'chat' && (
        <AiAssistantComposer
          attachment={attachment}
          disabled={sendMutation.isPending}
          isStudent={isStudent}
          lastUserQuestion={lastUserQuestion}
          onAttachImage={(nextImg) => {
            setAttachment(nextImg);
            setErrorText(null);
          }}
          onChange={(nextValue) => {
            setDraft(nextValue);
            if (draftPrompt) {
              setDraftPrompt(null);
            }
            setErrorText(null);
          }}
          onImageError={(msg) => setErrorText(msg)}
          onRemoveAttachment={() => setAttachment(null)}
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
