'use client';

import { ArrowDown, RotateCcw } from 'lucide-react';
import type { RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { SimpleTooltip } from '@/components/ui/tooltip';

import {
  type AiChatMessage,
  type AiImageAttachmentInput,
  type AiPendingAction,
  type AiStreamStatusEvent,
  createOptimisticMessage,
} from '../types';
import { AiMessageBubble } from './ai-message-bubble';
import { AiThinkingIndicator } from './ai-thinking-indicator';
import { AiWelcomePanel } from './ai-welcome-panel';

export interface FailedSendPayload {
  attachment?: AiImageAttachmentInput;
  clientMessageId: string;
  content: string;
}

interface AiChatTimelineProps {
  assistantName: string;
  completedStages: string[];
  confirmingActionMessageId: string | null;
  containerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  customGreeting?: string;
  effectiveFreshSession: boolean;
  errorText: string | null;
  failedInput: FailedSendPayload | null;
  isBusy: boolean;
  isExpanded: boolean;
  isHistoryLoading: boolean;
  isStudent: boolean;
  latestAssistantIndex: number;
  messages: AiChatMessage[];
  onConfirmAction: (messageId: string, action: AiPendingAction) => void;
  onEditUserMessage: (content: string) => void;
  onFeedback: (messageId: string, rating: 'up' | 'down', comment?: string) => void;
  onFollowUp: (prompt: string) => void;
  onNavigate?: () => void;
  onRegenerate: () => void;
  onRetryFailed: (payload: FailedSendPayload) => void;
  onScroll: () => void;
  onScrollToBottom: () => void;
  pageContextLabel: string;
  quickPrompts: string[];
  resolvedConversationId: string | null;
  showScrollBottom: boolean;
  streamingContent: string | null;
  streamStatus: AiStreamStatusEvent | null;
  userName: string;
}

export function AiChatTimeline({
  assistantName,
  completedStages,
  confirmingActionMessageId,
  containerRef,
  contentRef,
  customGreeting,
  effectiveFreshSession,
  errorText,
  failedInput,
  isBusy,
  isExpanded,
  isHistoryLoading,
  isStudent,
  latestAssistantIndex,
  messages,
  onConfirmAction,
  onEditUserMessage,
  onFeedback,
  onFollowUp,
  onNavigate,
  onRegenerate,
  onRetryFailed,
  onScroll,
  onScrollToBottom,
  pageContextLabel,
  quickPrompts,
  resolvedConversationId,
  showScrollBottom,
  streamingContent,
  streamStatus,
  userName,
}: AiChatTimelineProps) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="from-surface pointer-events-none absolute inset-x-0 top-0 z-10 h-3.5 bg-linear-to-b to-transparent"
      />

      <div
        ref={containerRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-9"
      >
        <div ref={contentRef} className="space-y-5">
          {isHistoryLoading && !effectiveFreshSession && messages.length === 0 && (
            <div className="space-y-3 py-4">
              <div className="bg-surface-2 ml-auto h-11 w-3/4 animate-pulse rounded-2xl" />
              <div className="bg-surface-2 h-24 w-11/12 animate-pulse rounded-2xl" />
            </div>
          )}

          {messages.length === 0 && !isHistoryLoading && (
            <AiWelcomePanel
              customGreeting={customGreeting}
              disabled={isBusy}
              isExpanded={isExpanded}
              isStudent={isStudent}
              onSelectPrompt={onFollowUp}
              pageContextLabel={pageContextLabel}
              quickPrompts={quickPrompts}
              userName={userName}
            />
          )}

          {messages.map((msg, index) => (
            <AiMessageBubble
              key={msg.id}
              assistantName={assistantName}
              confirmingActionMessageId={confirmingActionMessageId}
              disabled={isBusy}
              isLatestAssistant={index === latestAssistantIndex && !streamingContent}
              message={msg}
              onConfirmAction={onConfirmAction}
              onEditUserMessage={onEditUserMessage}
              onFeedback={onFeedback}
              onFollowUp={onFollowUp}
              onNavigate={onNavigate}
              onRegenerate={onRegenerate}
            />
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

          {isBusy && !streamingContent && (
            <AiThinkingIndicator
              assistantName={assistantName}
              completedStages={completedStages}
              currentStatus={streamStatus}
            />
          )}

          {errorText && (
            <DismissibleNotice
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
                  onClick={() => onRetryFailed(failedInput)}
                >
                  <RotateCcw className="size-3" />
                  Thử lại
                </Button>
              )}
            </DismissibleNotice>
          )}
        </div>
      </div>

      {showScrollBottom && (
        <div className="ai-msg-enter absolute right-4 bottom-2.5 z-10">
          <SimpleTooltip side="left" content="Cuộn xuống mới nhất">
            <button
              type="button"
              onClick={onScrollToBottom}
              aria-label="Cuộn xuống tin nhắn mới nhất"
              className="bg-surface/95 text-fg hover:bg-surface-2 hover:text-drive-blue focus-visible:ring-surface-tint/40 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-black/10 shadow-md backdrop-blur-xs transition-colors outline-none focus-visible:ring-2 dark:border-white/12"
            >
              <ArrowDown className="size-4" />
            </button>
          </SimpleTooltip>
        </div>
      )}

      <div
        aria-hidden="true"
        className="from-surface pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-linear-to-t to-transparent"
      />
    </div>
  );
}
